import { randomBytes } from 'node:crypto';
import { ALLOWED_SPECIES, weightError } from './species.js';
import { findBlockedTerm } from './wordlist.js';

export class ContestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function check(ok, message, status = 400) {
  if (!ok) throw new ContestError(status, message);
}
const inviteCode = () => randomBytes(16).toString('hex');
const validId = id => Number.isSafeInteger(id) && id > 0;
const unavailable = 'Kisaa ei löytynyt. Tarkista kutsulinkki.';
const closed = 'Kisa on jo päättynyt.';
const full = 'Kisassa on jo 40 kalastajaa.';
const summary = `SELECT c.id,c.name,c.species,c.metric,c.created,c.ends,u.username AS host,
  (SELECT count(*) FROM competition_members WHERE competition=c.id) AS members
  FROM competitions c JOIN users u ON u.id=c.owner`;
const scoreOrder = metric => metric === 'weight' ? 'grams' : 'mm';

function measurement(amount, factor) {
  if (amount === null || amount === undefined) return null;
  check(Number.isFinite(amount), 'Tarkista saaliin mitat.');
  const n = Math.round(amount * factor);
  check(n >= 1 && n <= 500 * factor &&
    Math.abs(n - amount * factor) < 1e-6, 'Tarkista saaliin mitat ja desimaalit.');
  return n;
}

// Kaikki muutokset suoritetaan yhdessä SQLite-kirjoitustransaktiossa reitittimessä.
export function competitionStore(db, clock = Date.now) {
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  function member(uid, id, ownerOnly = false) {
    check(validId(id), unavailable, 404);
    const c = one(`SELECT c.* FROM competitions c JOIN competition_members m
      ON c.id=m.competition WHERE c.id=? AND m.user=?`, id, uid);
    check(c, unavailable, 404);
    check(!ownerOnly || c.owner === uid, 'Vain järjestäjä voi tehdä tämän.', 403);
    return c;
  }
  function preview(uid, key) {
    check(typeof key === 'string' && /^[a-f0-9]{32}$/.test(key), unavailable, 404);
    const c = one(summary + ' WHERE c.invite=?', key);
    check(c, unavailable, 404);
    const joined = !!one('SELECT 1 FROM competition_members WHERE competition=? AND user=?', c.id, uid);
    check(joined || c.ends > clock(), closed, 410);
    return { ...c, joined };
  }
  function create(uid, { name, species = '', metric, hours, starts }) {
    name = typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '';
    check(/^[\p{L}\p{N} .,!&()'’–-]{3,48}$/u.test(name) && !findBlockedTerm(name),
      'Anna kisalle asiallinen nimi (3–48 merkkiä).');
    check(species === '' || ALLOWED_SPECIES.has(species), 'Valitse kalalaji.');
    check(['weight','length'].includes(metric), 'Valitse mittaustapa.');
    check([6,24,72,168,720].includes(hours), 'Valitse kisan kesto.');
    const now = clock();
    // created on kisajakson inklusiivinen alku myös vanhoissa kisoissa.
    const start = starts === undefined ? now : starts;
    check(Number.isSafeInteger(start) && start >= now && start + hours*3600000 <= 8640000000000000,
      'Valitse tuleva aloitusaika tai jätä aloitus tyhjäksi.');
    check(one('SELECT count(*) AS n FROM competitions WHERE owner=? AND ends>?',uid,now).n < 10,
      'Sinulla on jo 10 käynnissä olevaa tai tulevaa kisaa.', 409);
    const id = run(`INSERT INTO competitions (owner,invite,name,species,metric,created,ends)
      VALUES (?,?,?,?,?,?,?)`,uid,inviteCode(),name,species,metric,start,start+hours*3600000).lastInsertRowid;
    run('INSERT INTO competition_members VALUES (?,?)', id, uid);
    return { id };
  }
  function join(uid, key) {
    const c = preview(uid, key);
    if (!c.joined) {
      check(c.members < 40, full, 409);
      run('INSERT INTO competition_members VALUES (?,?)', c.id, uid);
    }
    return { id:c.id };
  }
  function list(uid) {
    return all(summary + ` JOIN competition_members m ON c.id=m.competition
      WHERE m.user=? ORDER BY c.ends>? DESC, c.created DESC, c.id DESC`,uid,clock());
  }
  function board(uid,id) {
    const c = member(uid,id);
    const people = all(`SELECT u.id,u.username FROM competition_members m JOIN users u
      ON m.user=u.id WHERE m.competition=? ORDER BY u.username COLLATE NOCASE`,id);
    const score = scoreOrder(c.metric);
    const now = clock();
    // A feed photo can expire without removing the score it documented.
    const catches = all(`SELECT k.id,k.user,k.species,k.mm,k.grams,k.created,
      CASE WHEN p.status='published' AND (p.photo_pinned=1 OR p.photo_expires IS NULL OR p.photo_expires>?)
        THEN p.image_path END AS image,
      f.catch_id IS NOT NULL AS hasPhoto,
      COALESCE(f.photo_pinned,p.photo_pinned,0) AS photoPinned,
      COALESCE(f.photo_expires,p.photo_expires) AS photoExpires
      FROM competition_catches k LEFT JOIN posts p ON p.id=k.post
      LEFT JOIN competition_photos f ON f.catch_id=k.id
        AND (f.photo_pinned=1 OR f.photo_expires IS NULL OR f.photo_expires>?)
      WHERE k.competition=? AND (k.post IS NULL OR p.status IN ('published','expired'))
      ORDER BY k.${score} DESC, k.id ASC`,now,now,id);
    const players = people.map(p => {
      const entries = catches.filter(item => item.user === p.id);
      return { ...p, best:entries[0] || null, count:entries.length };
    }).sort((a,b) => (b.best?.[score] || 0) - (a.best?.[score] || 0) || a.best?.id - b.best?.id || 0);
    let last = 0, rank = 0;
    for (const [i,p] of players.entries()) {
      if (!p.best) { p.rank = null; continue; }
      if (p.best[score] !== last) { last = p.best[score]; rank = i + 1; }
      p.rank = rank;
    }
    return { ...c, me:uid, now:clock(), players, catches };
  }
  function eligible(uid,id,postId) {
    const c = member(uid,id);
    check(c.created <= clock(),'Kisa ei ole vielä alkanut.',409);
    check(c.ends > clock(),closed,409);
    return all(`SELECT id,species,weight_g/1000.0 AS kg,length_cm AS cm,image_path AS image
      FROM posts WHERE user_id=? AND status='published' AND species IS NOT NULL
      AND (photo_pinned=1 OR photo_expires IS NULL OR photo_expires>?)
      AND unixepoch(created_at)*1000 >= ? AND unixepoch(created_at)*1000 < ?
      AND (?='' OR species=?) AND ${c.metric === 'length' ? 'length_cm' : 'weight_g'} > 0
      AND NOT EXISTS (SELECT 1 FROM competition_catches WHERE competition=? AND post=posts.id)
      AND (? IS NULL OR id=?) ORDER BY id DESC LIMIT 50`,
      uid,clock(),c.created,c.ends,c.species,c.species,id,postId ?? null,postId ?? null).filter(k=>!weightError(k.species,k.kg));
  }
  function getPhoto(uid,id,entry) {
    member(uid,id);
    check(validId(entry),'Kuvaa ei löytynyt.',404);
    const item = one(`SELECT f.jpeg FROM competition_photos f
      JOIN competition_catches k ON f.catch_id=k.id
      WHERE k.competition=? AND k.id=?
        AND (f.photo_pinned=1 OR f.photo_expires IS NULL OR f.photo_expires>?)`,id,entry,clock());
    check(item,'Kuvaa ei löytynyt.',404);
    return item.jpeg;
  }
  function managePhoto(uid,id,entry,isAdmin,pinned) {
    check(isAdmin,'Vain ylläpitäjä voi hallita kisakuvia.',403);
    member(uid,id);
    check(validId(entry),'Tarkista saalis.');
    const image = one(`SELECT f.photo_expires,f.photo_pinned FROM competition_photos f
      JOIN competition_catches k ON f.catch_id=k.id WHERE k.competition=? AND k.id=?`,id,entry);
    const expired = image && image.photo_expires!==null && image.photo_expires<=clock();
    check(image && (!expired || image.photo_pinned),'Kuvaa ei löytynyt.',404);
    if (pinned === null) {
      run('DELETE FROM competition_photos WHERE catch_id=?', entry);
      return {removed:true};
    }
    check(typeof pinned==='boolean','Tarkista kiinnitys.');
    check(!expired || pinned,'Viikko on kulunut. Valitse Poista kuva, jos haluat poistaa kuvan.',409);
    run('UPDATE competition_photos SET photo_pinned=? WHERE catch_id=?',Number(pinned),entry);
    return {pinned};
  }
  function guardPinned(id,uid=null,entry=null) {
    const pinned = one(`SELECT 1 FROM competition_photos f JOIN competition_catches k ON k.id=f.catch_id
      WHERE k.competition=? AND f.photo_pinned=1 AND (? IS NULL OR k.user=?) AND (? IS NULL OR k.id=?) LIMIT 1`,
      id,uid,uid,entry,entry);
    check(!pinned,'Saaliskuva on kiinnitetty. Ylläpitäjän pitää ensin vapauttaa tai poistaa kuva.',409);
  }
  function validateEntry(uid,id,body) {
    const c = member(uid,id);
    const now = clock();
    check(now >= c.created,'Kisa ei ole vielä alkanut.',409);
    check(now < c.ends, closed,409);
    check(one('SELECT count(*) AS n FROM competition_catches WHERE competition=? AND user=?',id,uid).n < 50,
      'Voit kirjata samaan kisaan enintään 50 saalista.',409);
    const post = body.post ?? null;
    if (post !== null) {
      check(validId(post), 'Tarkista julkaisu.');
      body = eligible(uid,id,post)[0];
      check(body,'Saalis ei sovi tähän kisaan tai se on jo kirjattu.',409);
    }
    const { species, cm, kg } = body;
    check(ALLOWED_SPECIES.has(species) && (!c.species || species === c.species),'Valitse kisaan sopiva laji.');
    const invalidWeight = weightError(species,kg);
    check(!invalidWeight,invalidWeight);
    const mm = measurement(cm,10), grams = measurement(kg,1000);
    check(c.metric === 'length' ? mm : grams, c.metric === 'length' ? 'Lisää pituus.' : 'Lisää paino.');
    return {species,mm,grams,post,now};
  }
  function record(uid,id,body,jpeg=null) {
    const {species,mm,grams,post,now} = validateEntry(uid,id,body);
    check(!jpeg || !post,'Saalisvirrasta tuodun kuvan tilalle ei voi vaihtaa toista kuvaa.');
    const result = run(`INSERT INTO competition_catches (competition,user,species,mm,grams,post,created)
      VALUES (?,?,?,?,?,?,?)`,id,uid,species,mm,grams,post,now);
    if (jpeg) run('INSERT INTO competition_photos (catch_id,jpeg) VALUES (?,?)',result.lastInsertRowid,jpeg);
    return { id:result.lastInsertRowid };
  }
  function remove(uid,id,entry) {
    const c = member(uid,id);
    check(validId(entry),'Tarkista saalis.');
    guardPinned(id,null,entry);
    check(run(`DELETE FROM competition_catches WHERE competition=? AND id=? AND (user=? OR ?=?)`,
      id,entry,uid,c.owner,uid).changes, 'Saalista ei voi poistaa.',403);
  }
  function leave(uid,id) {
    check(member(uid,id).owner !== uid,'Järjestäjä voi poistaa koko kisan.',409);
    guardPinned(id,uid);
    run('DELETE FROM competition_members WHERE competition=? AND user=?',id,uid);
  }
  function rotate(uid,id) {
    check(member(uid,id,true).ends > clock(),closed,409);
    run('UPDATE competitions SET invite=? WHERE id=?', inviteCode(),id);
  }
  function destroy(uid,id) {
    member(uid,id,true);
    guardPinned(id);
    run('DELETE FROM competitions WHERE id=?',id);
  }
  return { list, create, preview, join, board, eligible, validateEntry, record, getPhoto, managePhoto, remove, leave, rotate, destroy };
}
