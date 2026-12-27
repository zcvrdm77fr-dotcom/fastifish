import { fork } from 'node:child_process';
import sharp from 'sharp';
import { findBlockedTerm, unsuitableName } from './wordlist.js';
import { logError } from './logger.js';

export class ModerationUnavailableError extends Error {}

function classify(kind, input) {
  return new Promise((resolve, reject) => {
    const child = fork(new URL('./image-worker.js', import.meta.url), [kind], {
      execArgv: [], serialization: 'advanced', timeout: 20_000, killSignal: 'SIGKILL',
      stdio: ['ignore', 'ignore', 'inherit', 'ipc']
    });
    let result;
    child.once('message', message => { result = message; });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0 && result != null) resolve(result);
      else reject(new Error('Image classifier unavailable'));
    });
    child.send(input, error => { if (error) reject(error); });
  });
}

export const imageChecks = {
  classifyFish: views => classify('fish', views),
  classifySafety: rgb => classify('safety', rgb)
};

async function checkImage(imageBuffer) {
  const photo = sharp(imageBuffer);
  const { width, height } = await photo.metadata();
  if (Math.min(width, height) < 128) {
    return { allowed: false, reason: 'Kuva on liian pieni. Valitse tarkempi saaliskuva.' };
  }
  const rgb = image => image.resize(224, 224, { fit: 'fill' }).toColourspace('srgb').removeAlpha().raw().toBuffer();
  // Preserve the full frame, plus square views around chest and hand height.
  // Extract from the source before downsampling so small fish retain detail.
  const size = Math.floor(Math.min(width, height) * 0.68);
  const detail = center => rgb(photo.clone().extract({
    left: Math.floor((width - size) / 2),
    top: Math.min(height - size, Math.floor(height * center - size / 2)),
    width: size, height: size
  }));
  const views = [await rgb(photo.clone()), await detail(0.5), await detail(0.65)];
  const detected = await imageChecks.classifyFish(views);
  if (typeof detected !== 'boolean') throw new Error('Invalid fish classification');
  if (!detected) {
    return { allowed: false, reason: 'Kuvasta ei erottunut kalaa riittävän selvästi. Kalastaja saa näkyä kuvassa. Kokeile rajata kuva lähemmäs kalaa.' };
  }

  // Safety always sees the original center crop, regardless of which view passed.
  const crop = await photo.resize(224, 224).toColourspace('srgb').removeAlpha().raw().toBuffer();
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
  if (unsuitableName(username)) return { allowed: false, reason: 'Käyttäjänimi sisältää asiattomaksi tulkittavaa sisältöä.' };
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
