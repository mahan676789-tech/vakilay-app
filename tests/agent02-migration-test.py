# Only sqlite :memory:, with synthetic row; does not access any database file.
import sqlite3
from pathlib import Path
c = sqlite3.connect(':memory:')
c.execute('PRAGMA foreign_keys = ON')
c.execute('CREATE TABLE "User" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL)')
c.execute('INSERT INTO "User" VALUES (?, ?)', ('synthetic-user', 'fixture'))
migration = Path('prisma/migrations/20261217000000_add_auth_session/migration.sql').read_text()
c.executescript(migration)
assert c.execute('SELECT name FROM "User" WHERE id = ?', ('synthetic-user',)).fetchone() == ('fixture',)
c.execute('INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)', ('fixture-hash', 'synthetic-user', '2100-01-01'))
try:
    c.execute('INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)', ('other-hash', 'missing-user', '2100-01-01'))
    raise AssertionError('FK not enforced')
except sqlite3.IntegrityError:
    pass
c.execute('DELETE FROM "User" WHERE id = ?', ('synthetic-user',))
assert c.execute('SELECT COUNT(*) FROM "AuthSession"').fetchone()[0] == 0
print('in-memory SQLite migration / user retention / FK / cascade: PASS')
