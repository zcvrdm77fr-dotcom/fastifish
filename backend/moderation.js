import { fork } from 'node:child_process';
import sharp from 'sharp';
import { findBlockedTerm } from './wordlist.js';
import { isFishPhoto } from './fish-check.js';
import { logError } from './logger.js';

export class ModerationUnavailableError extends Error {}

function classify(kind, rgb) {
  return new Promise((resolve, reject) => {
    const child = fork(new URL('./image-worker.js', import.meta.url), [kind], {
      execArgv: [], serialization: 'advanced', timeout: 20_000, killSignal: 'SIGKILL',
      stdio: ['ignore', 'ignore', 'inherit', 'ipc']
    });
    let scores;
    child.once('message', result => { scores = result; });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0 && scores) resolve(scores);
      else reject(new Error('Image classifier unavailable'));
    });
    child.send(rgb, error => { if (error) reject(error); });
  });
}

export const imageChecks = {
  classifyFish: rgb => classify('fish', rgb),
  classifySafety: rgb => classify('safety', rgb)
};

async function checkImage(imageBuffer) {
  const photo = sharp(imageBuffer);
  const { width, height } = await photo.metadata();
  if (Math.min(width, height) < 128) {
    return { allowed: false, reason: 'Kuva on liian pieni. Valitse tarkempi saaliskuva.' };
  }
  const rgb = await photo.resize(224, 224, { fit: 'fill' }).toColourspace('srgb').removeAlpha().raw().toBuffer();
  if (!isFishPhoto(await imageChecks.classifyFish(rgb))) {
    return { allowed: false, reason: 'Kuvasta ei erottunut kalaa riittävän selvästi. Valitse saaliskuva, jossa kala näkyy läheltä ja kokonaan.' };
  }

  // Preserve the original center crop for the separate NSFW check.
  const crop = await sharp(imageBuffer).resize(224, 224).toColourspace('srgb').removeAlpha().raw().toBuffer();
  const { Porn, Hentai, Sexy } = await imageChecks.classifySafety(crop);
  if (![Porn, Hentai, Sexy].every(p => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('Invalid safety classification');
  }
  if (Porn + Hentai > 0.5 || Sexy > 0.9) {
    return { allowed: false, reason: 'Kuva ei läpäissyt automaattista sisällöntarkistusta (mahdollisesti sopimaton kuvasisältö).' };
  }
  return { allowed: true, reason: '' };
}

export async function moderateUsername(username) {
  if (findBlockedTerm(username)) return { allowed: false, reason: 'Käyttäjänimi sisältää asiattomaksi tulkittavaa sisältöä.' };
  return { allowed: true, reason: '' };
}

// Only one model invocation at a time on the small API instance. Bound the queue
// independently of HTTP connections, which can close before classification ends.
let queue = Promise.resolve();
let pending = 0;
export async function moderatePost(imageBuffer, caption) {
  if (findBlockedTerm(caption)) return { allowed: false, reason: 'Kuvateksti sisältää asiattomaksi tulkittavaa sisältöä.' };
  if (pending >= 3) throw new ModerationUnavailableError('Image moderation busy');
  pending++;
  const task = queue.then(() => checkImage(imageBuffer));
  queue = task.catch(() => {});
  try {
    return await task;
  } catch (error) {
    logError('image_moderation_unavailable', { code: error.code || error.name });
    throw new ModerationUnavailableError('Kuvantarkistus ei onnistunut.', { cause: error });
  } finally {
    pending--;
  }
}
