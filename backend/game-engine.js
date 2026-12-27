import { randomInt, randomUUID } from 'node:crypto';
import { start as create, act as apply } from '../peli/engine.js';
export { dates, challenge, update, visible, pick } from '../peli/engine.js';
export { fail } from '../peli/economy.js';
export const start = (now, pack) => create(now, randomUUID(), pack);
export const act = (r, action, now) => apply(r, action, now, randomInt);
