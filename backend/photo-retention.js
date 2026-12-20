// SQLite owns the deadline. The queries that serve a photo enforce it even between sweeps.
export function expirePhotos(db, now = Date.now(), limit = 100) {
  const sweep = db.transaction(() => {
    const due = db.prepare(`SELECT id,image_path FROM posts
      WHERE status='published' AND photo_pinned=0 AND photo_expires<=?
      ORDER BY photo_expires LIMIT ?`).all(now,limit);
    const queue = db.prepare('INSERT OR IGNORE INTO upload_cleanup_queue(image_path) VALUES (?)');
    const retire = db.prepare(`UPDATE posts SET status='expired',image_path=''
      WHERE id=? AND status='published' AND photo_pinned=0 AND photo_expires<=?`);
    const used = db.prepare('SELECT 1 FROM posts WHERE image_path=? LIMIT 1');
    for (const row of due) {
      if (retire.run(row.id,now).changes && row.image_path && !used.get(row.image_path)) {
        queue.run(row.image_path);
      }
    }
    const removed = db.prepare(`DELETE FROM competition_photos WHERE catch_id IN (
      SELECT catch_id FROM competition_photos WHERE photo_pinned=0 AND photo_expires<=?
      ORDER BY photo_expires LIMIT ?
    )`).run(now,limit).changes;
    return {feed:due.length, contests:removed};
  });
  return sweep.immediate();
}
