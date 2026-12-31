"""Check an offline FastFishing snapshot and its uploads before starting the API."""
import argparse
from contextlib import closing
from itertools import zip_longest
import shutil
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3

TABLES = ('users', 'sessions', 'posts', 'likes', 'comments', 'competitions',
          'competition_members', 'competition_catches', 'competition_photos',
          'schema_migrations', 'upload_cleanup_queue', 'rate_limits')
PHOTO = re.compile(r'[a-f0-9]{32}\.jpg')


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def inspect_copy(root):
    db = root / 'fastfishing.db'
    images = root / 'uploads'
    require(db.is_file() and not db.is_symlink() and db.stat().st_size, 'Missing snapshot')
    require(images.is_dir() and not images.is_symlink(), 'Missing uploads directory')
    for ext in ('-wal', '-journal'):
        aux = root / (db.name + ext)
        require(not aux.exists() or aux.stat().st_size == 0, 'Use a SQLite backup, not live files')
    db_hash = digest(db)
    con = sqlite3.connect(db.resolve().as_uri() + '?mode=ro&immutable=1', uri=True)
    try:
        con.execute('PRAGMA trusted_schema = OFF')
        require(con.execute('PRAGMA integrity_check').fetchall() == [('ok',)], 'Damaged database')
        require(not con.execute('PRAGMA foreign_key_check').fetchone(), 'Invalid references')
        versions = [v for v, in con.execute('SELECT version FROM schema_migrations ORDER BY version')]
        require(versions in (list(range(1, 10)), list(range(1, 11)), list(range(1, 12)), list(range(1, 13))), 'Unexpected schema. Review the application version.')
        names = TABLES + (('account_recovery',) if 10 in versions else ())
        if 11 in versions:
            names += ('game_player', 'game_round', 'game_best', 'game_report')
        if 12 in versions:
            names += ('game_inventory',)
        rows = {name: con.execute('SELECT COUNT(*) FROM ' + name).fetchone()[0] for name in names}
        required = {p for p, in con.execute("SELECT image_path FROM posts WHERE status='published'")}
        require(all(p and PHOTO.fullmatch(p) for p in required), 'Invalid photo path')
        require(not con.execute('SELECT 1 FROM competition_photos WHERE length(jpeg)<1 LIMIT 1').fetchone(),
                'Empty competition photo')
    finally:
        con.close()
    photos = hashlib.sha256()
    count = 0
    for f in sorted(images.iterdir()):
        require(f.is_file() and not f.is_symlink() and PHOTO.fullmatch(f.name) and f.stat().st_size,
                'Unexpected upload file')
        required.discard(f.name)
        photos.update((f.name + ':' + digest(f) + '\n').encode())
        count += 1
    require(not required, 'Missing published photos')
    require(digest(db) == db_hash, 'Snapshot changed during verification')
    return {'version': 1, 'db_sha256': db_hash, 'rows': rows, 'uploads': count,
            'uploads_sha256': photos.hexdigest()}


def snapshot(source, target):
    """Run after stopping all writers. SQLite backup incorporates committed WAL frames."""
    db = source / 'fastfishing.db'
    images = source / 'uploads'
    require(db.is_file() and not db.is_symlink() and db.stat().st_size, 'Missing database')
    require(images.is_dir() and not images.is_symlink(), 'Missing uploads directory')
    require(source.resolve() not in target.resolve().parents, 'Use a separate backup directory')
    target.mkdir(mode=0o700, exist_ok=False)
    with closing(sqlite3.connect(db.resolve().as_uri() + '?mode=ro', uri=True)) as src, \
            closing(sqlite3.connect(target / db.name)) as dst:
        src.backup(dst)
    shutil.copytree(images, target / 'uploads', symlinks=True)
    inspect_copy(target)


def compare_upgrade(before, after):
    """Compare offline copies before starting HTTP, retention or cleanup jobs."""
    old, new = inspect_copy(before), inspect_copy(after)
    version = old['rows']['schema_migrations']
    require(new['rows']['schema_migrations'] == 12, 'Expected schema 12')
    require(old['uploads_sha256'] == new['uploads_sha256'], 'Uploads changed')
    for name in new['rows'].keys() - old['rows'].keys():
        require(new['rows'][name] == 0, 'Unexpected new data: ' + name)

    def connect(root):
        uri = (root / 'fastfishing.db').resolve().as_uri() + '?mode=ro&immutable=1'
        return closing(sqlite3.connect(uri, uri=True))

    with connect(before) as src, connect(after) as dst:
        # Fixed names from inspect_copy. Stream one row at a time, never log user data.
        for table in [*old['rows'], 'sqlite_sequence']:
            query = 'SELECT rowid, * FROM ' + table
            if table == 'schema_migrations':
                query += ' WHERE version <= ' + str(version)
            query += ' ORDER BY rowid'
            for a, b in zip_longest(src.execute(query), dst.execute(query)):
                require(a == b, 'Existing data changed: ' + table)


if __name__ == '__main__':
    os.umask(0o077)
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument('action', choices=('record', 'check', 'snapshot', 'upgrade'))
    arg.add_argument('root', type=Path)
    arg.add_argument('destination', type=Path, help='manifest, new snapshot directory or upgraded copy')
    args = arg.parse_args()
    if args.action == 'snapshot':
        snapshot(args.root, args.destination)
        print('OK snapshot')
        raise SystemExit(0)
    if args.action == 'upgrade':
        compare_upgrade(args.root, args.destination)
        print('OK upgrade, existing rows and uploads unchanged')
        raise SystemExit(0)
    state = inspect_copy(args.root)
    if args.action == 'record':
        with args.destination.open('x') as out:
            json.dump(state, out, sort_keys=True)
    else:
        require(json.loads(args.destination.read_text()) == state, 'Transfer mismatch')
    print('OK', args.action, 'SQLite, row counts, competition photos and uploads')
