# Synthetic SQLite migration test: standard library + in-memory DB only.
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / 'prisma' / 'migrations'
BASELINE = MIGRATIONS / '20261220000000_initial_schema' / 'migration.sql'
PHONE_UNIQUE = MIGRATIONS / '20261220120000_user_phone_unique' / 'migration.sql'

assert BASELINE.is_file(), 'complete baseline migration is missing'
assert PHONE_UNIQUE.is_file(), 'phone unique-index migration is missing'


def fresh_database():
    connection = sqlite3.connect(':memory:')
    connection.execute('PRAGMA foreign_keys = ON')
    connection.executescript(BASELINE.read_text(encoding='utf-8'))
    tables = {
        row[0]
        for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        )
    }
    assert {'User', 'AuthSession', 'Question', 'Subject'} <= tables
    assert len(tables) >= 60, f'baseline looks incomplete: only {len(tables)} tables'
    return connection


def insert_user(connection, user_id, email, phone=None):
    connection.execute(
        'INSERT INTO "User" ("id", "name", "email", "phone", "updatedAt") VALUES (?, ?, ?, ?, ?)',
        (user_id, 'fixture', email, phone, '2026-01-01T00:00:00.000Z'),
    )


# Baseline creates a complete fresh schema, including the sessions table.
c = fresh_database()
insert_user(c, 'synthetic-user', 'fixture@example.invalid')
c.execute(
    'INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
    ('fixture-hash', 'synthetic-user', '2100-01-01T00:00:00.000Z'),
)
try:
    c.execute(
        'INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
        ('orphan-hash', 'missing-user', '2100-01-01T00:00:00.000Z'),
    )
    raise AssertionError('AuthSession foreign key was not enforced')
except sqlite3.IntegrityError:
    pass

# The incremental unique-phone migration leaves existing rows intact.
c.executescript(PHONE_UNIQUE.read_text(encoding='utf-8'))
assert c.execute('SELECT name FROM "User" WHERE id = ?', ('synthetic-user',)).fetchone() == ('fixture',)
insert_user(c, 'phone-user-1', 'phone1@example.invalid', '09123456789')
try:
    insert_user(c, 'phone-user-2', 'phone2@example.invalid', '09123456789')
    raise AssertionError('duplicate phone was accepted')
except sqlite3.IntegrityError:
    pass
# Nullable phone values remain allowed by SQLite's unique-index semantics.
insert_user(c, 'phone-null-1', 'null1@example.invalid')
insert_user(c, 'phone-null-2', 'null2@example.invalid')

c.execute('DELETE FROM "User" WHERE id = ?', ('synthetic-user',))
assert c.execute('SELECT COUNT(*) FROM "AuthSession"').fetchone()[0] == 0
assert c.execute('PRAGMA foreign_key_check').fetchall() == []
assert c.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
c.close()

# On an already-populated DB, the unique-index migration must stop rather than
# choose or delete one of two accounts with the same phone.
d = fresh_database()
insert_user(d, 'duplicate-1', 'dup1@example.invalid', '09111111111')
insert_user(d, 'duplicate-2', 'dup2@example.invalid', '09111111111')
try:
    d.executescript(PHONE_UNIQUE.read_text(encoding='utf-8'))
    raise AssertionError('migration did not stop on duplicate phone values')
except sqlite3.IntegrityError:
    pass
assert d.execute('SELECT COUNT(*) FROM "User"').fetchone()[0] == 2
assert d.execute('PRAGMA foreign_key_check').fetchall() == []
d.close()

print('SQLite baseline / session FK+cascade / phone unique / duplicate-stop: PASS')
