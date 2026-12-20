import { statfs } from 'node:fs/promises';
import multer from 'multer';
import sharp from 'sharp';
import { DATA_DIR } from './paths.js';
import { createRateLimiter } from './security.js';
import { ContestError } from './competition-store.js';
import { moderatePost, ModerationUnavailableError } from './moderation.js';

const formats = new Map([
  ['image/jpeg','jpeg'], ['image/png','png'], ['image/webp','webp'],
  ['image/heic','heif'], ['image/heif','heif']
]);
const read = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize:8*1024*1024, files:1, fields:3, parts:5,
    fieldNameSize:32, fieldSize:128, fieldArrayIndexLimit:0 }
}).single('image');
const limit = createRateLimiter({ keyPrefix:'competition-photo', windowMs:3600000, max:50 });
const pending = new Set();

async function preparePhoto(file) {
  const format = formats.get(file.mimetype);
  if (!format) throw new ContestError(400,'Valitse JPG-, PNG-, WebP- tai HEIC-kuva.');
  const input = sharp(file.buffer, { limitInputPixels:40000000, failOn:'warning' });
  let jpeg;
  try {
    const info = await input.metadata();
    if (info.format !== format || (info.pages || 1) !== 1) throw new Error('format');
    // Auto-orient before discarding EXIF (including GPS). Do not store the original.
    for (const [size,quality] of [[1280,82],[960,72],[640,63]]) {
      jpeg = await input.clone().rotate().resize(size,size,{fit:'inside',withoutEnlargement:true})
        .jpeg({quality}).toBuffer();
      if (jpeg.length <= 204800) break;
    }
  } catch {
    throw new ContestError(400,'Kuvaa ei voitu käsitellä. Kokeile toista valokuvaa.');
  }
  if (jpeg.length > 204800) throw new ContestError(400,'Valitse pienempi saaliskuva.');
  try {
    const result = await moderatePost(jpeg,'');
    if (!result.allowed) throw new ContestError(400,result.reason || 'Kuvantarkistus hylkäsi kuvan.');
  } catch (error) {
    if (error instanceof ModerationUnavailableError) {
      throw new ContestError(503,'Kuvantarkistus on varattu. Yritä myöhemmin tai kirjaa ilman kuvaa.');
    }
    throw error;
  }
  const space = await statfs(DATA_DIR);
  if (space.bavail * space.bsize < 64*1024*1024 + jpeg.length) {
    throw new ContestError(503,'Kuville ei ole nyt tilaa. Voit kirjata kalan ilman kuvaa.');
  }
  return jpeg;
}

function number(value) {
  return value == null || value === '' ? null :
    typeof value === 'string' && /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(',','.')) : NaN;
}

export function readCatchPhoto(store) {
  return (req,res,next) => {
    if (!req.is('multipart/form-data')) return next();
    limit(req,res,async () => {
      const uid = req.user.id;
      if (pending.size >= 3 || pending.has(uid)) {
        return res.status(429).json({error:'Kuvankäsittely on varattu. Odota hetki.'});
      }
      pending.add(uid);
      try {
        await new Promise((resolve,reject) => read(req,res,e => e ? reject(e) : resolve()));
        if (!req.file || req.body.post !== undefined) throw new ContestError(400,'Valitse yksi saaliskuva.');
        const {species,cm,kg} = req.body;
        req.body = {species,cm:number(cm),kg:number(kg)};
        // Reject nonmembers before decoding. Recheck all rules in the final write transaction.
        store.validateEntry(uid,Number(req.params.id),req.body);
        req.catchJpeg = await preparePhoto(req.file);
        if (!res.destroyed) next();
      } catch (error) {
        if (error instanceof ContestError) return res.status(error.status).json({error:error.message});
        next(error);
      } finally {
        pending.delete(uid);
      }
    });
  };
}
