import { readCatchPhoto } from './competition-photo.js';
import express from 'express';
import { requireAuth } from './auth.js';
import { db } from './db.js';
import { createRateLimiter } from './security.js';
import { competitionStore, ContestError } from './competition-store.js';
import { ALLOWED_SPECIES, MAX_KG } from './species.js';

const router = express.Router();
const store = competitionStore(db);
const writeLimit = createRateLimiter({ keyPrefix:'competition-write', windowMs:60000, max:60 });
router.use(requireAuth);
function route(operation, status = 200) {
  const write = db.transaction(operation);
  return (req,res,next) => {
    try {
      const args = [req.user.id, Number(req.params.id), req.body || {}, Number(req.params.entry), req.catchJpeg,req.user.isAdmin];
      const result = ['GET','HEAD'].includes(req.method) ? operation(...args) : write.immediate(...args);
      res.status(status).json(result ?? { ok:true });
    } catch (error) {
      if (error instanceof ContestError) return res.status(error.status).json({ error:error.message });
      next(error);
    }
  };
}
router.get('/', route(uid => ({ items:store.list(uid), maxKg:MAX_KG, species:[...ALLOWED_SPECIES] })));
router.post('/', writeLimit, route((uid,_,body) => store.create(uid,body),201));
// Kutsulinkissä avain on fragmentissa, ja palvelimelle se saapuu vain pyynnön rungossa.
router.post('/preview', writeLimit, route((uid,_,b) => store.preview(uid,b.invite)));
router.post('/join', writeLimit, route((uid,_,b) => store.join(uid,b.invite)));
router.get('/:id', route((uid,id) => store.board(uid,id)));
router.get('/:id/posts', route((uid,id) => store.eligible(uid,id)));
router.post('/:id/catches', writeLimit, readCatchPhoto(store),
  route((uid,id,b,entry,jpeg) => store.record(uid,id,b,jpeg),201));
router.get('/:id/catches/:entry/photo', (req,res,next) => {
  try {
    const image = store.getPhoto(req.user.id,Number(req.params.id),Number(req.params.entry));
    res.set('Cache-Control','private, no-store').type('jpeg').send(image);
  } catch (error) {
    if (error instanceof ContestError) return res.status(error.status).json({error:error.message});
    next(error);
  }
});
router.post('/:id/catches/:entry/photo/pin', writeLimit, route((uid,id,body,entry,_,admin) => {
  if (typeof body.pinned !== 'boolean') throw new ContestError(400,'Tarkista kiinnitys.');
  return store.managePhoto(uid,id,entry,admin,body.pinned);
}));
router.delete('/:id/catches/:entry/photo', writeLimit,
  route((uid,id,body,entry,_,admin) => store.managePhoto(uid,id,entry,admin,null)));
router.delete('/:id/catches/:entry', writeLimit, route((uid,id,_,entry) => store.remove(uid,id,entry)));
router.post('/:id/rotate', writeLimit, route((uid,id) => store.rotate(uid,id)));
router.delete('/:id/membership', writeLimit, route((uid,id) => store.leave(uid,id)));
router.delete('/:id', writeLimit, route((uid,id) => store.destroy(uid,id)));
export default router;
