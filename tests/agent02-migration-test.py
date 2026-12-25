# SQLite migration tests use only fresh/in-memory synthetic databases.
# No .env or user-supplied database is opened by this test.
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / 'prisma' / 'migrations'
BASELINE = MIGRATIONS / '20261220000000_main_schema_baseline' / 'migration.sql'
UPGRADE = MIGRATIONS / '20261220120000_auth_sessions_and_phone_unique' / 'migration.sql'

assert BASELINE.is_file(), 'pre-PR#14 main-schema baseline migration is missing'
assert UPGRADE.is_file(), 'incremental PR#14 migration is missing'


def apply_baseline(connection):
    connection.execute('PRAGMA foreign_keys = ON')
    connection.executescript(BASELINE.read_text(encoding='utf-8'))


def assert_main_schema(connection):
    tables = {
        row[0] for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )
    }
    assert {'User', 'Question', 'Subject', 'Topic'} <= tables
    assert len(tables) >= 60, f'baseline incomplete: only {len(tables)} tables'
    user_columns = {row[1] for row in connection.execute('PRAGMA table_info("User")')}
    assert 'phone' in user_columns
    assert 'googleSub' not in user_columns, 'main baseline must not contain PR#14 columns'
    assert 'AuthSession' not in tables
    assert 'AuthRateLimit' not in tables


def insert_main_user(connection, user_id, email, phone=None):
    connection.execute(
        'INSERT INTO "User" ("id", "name", "email", "phone", "updatedAt") VALUES (?, ?, ?, ?, ?)',
        (user_id, 'synthetic fixture', email, phone, '2026-01-01T00:00:00.000Z'),
    )


def apply_upgrade(connection):
    connection.executescript(UPGRADE.read_text(encoding='utf-8'))


def assert_upgraded(connection):
    tables = {r[0] for r in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {'AuthSession', 'AuthRateLimit'} <= tables
    cols = {r[1] for r in connection.execute('PRAGMA table_info("User")')}
    assert {'googleSub', 'phone'} <= cols
    indexes = {r[1] for r in connection.execute('PRAGMA index_list("User")')}
    assert 'User_phone_key' in indexes
    assert 'User_phone_canonical_key' not in indexes  # canonical guard is temporary only
    assert connection.execute("SELECT name FROM sqlite_temp_master WHERE name='_AuthPhoneCanonicalGuard'").fetchone() is None


# Case A: fresh database from zero: baseline then additive upgrade.
fresh = sqlite3.connect(':memory:')
apply_baseline(fresh)
assert_main_schema(fresh)
apply_upgrade(fresh)
assert_upgraded(fresh)
insert_main_user(fresh, 'fresh-user', 'fresh@example.invalid')
fresh.execute(
    'INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
    ('session-hash', 'fresh-user', '2100-01-01T00:00:00.000Z'),
)
try:
    fresh.execute(
        'INSERT INTO "AuthSession" ("tokenHash", "userId", "expiresAt") VALUES (?, ?, ?)',
        ('orphan-hash', 'missing-user', '2100-01-01T00:00:00.000Z'),
    )
    raise AssertionError('AuthSession foreign key was not enforced')
except sqlite3.IntegrityError:
    pass
fresh.execute('DELETE FROM "User" WHERE id = ?', ('fresh-user',))
assert fresh.execute('SELECT COUNT(*) FROM "AuthSession"').fetchone()[0] == 0
assert fresh.execute('PRAGMA foreign_key_check').fetchall() == []
assert fresh.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
fresh.close()

# Case B: synthetic disposable database already at the exact main schema,
# populated before PR#14. Applying only the additive upgrade preserves rows.
upgrade = sqlite3.connect(':memory:')
apply_baseline(upgrade)
assert_main_schema(upgrade)
insert_main_user(upgrade, 'existing-user', 'existing@example.invalid', '09123456789')
upgrade.execute('INSERT INTO "Subject" ("id", "slug", "title", "description", "icon", "color") VALUES (?, ?, ?, ?, ?, ?)',
                ('existing-subject', 'fixture', 'Fixture', 'Synthetic', 'book', '#000'))
apply_upgrade(upgrade)
assert_upgraded(upgrade)
assert upgrade.execute('SELECT "email", "phone" FROM "User" WHERE "id"=?', ('existing-user',)).fetchone() == ('existing@example.invalid', '09123456789')
assert upgrade.execute('SELECT "title" FROM "Subject" WHERE "id"=?', ('existing-subject',)).fetchone() == ('Fixture',)
assert upgrade.execute('PRAGMA foreign_key_check').fetchall() == []
upgrade.close()

# Nullable phones remain allowed.
nulls = sqlite3.connect(':memory:')
apply_baseline(nulls)
apply_upgrade(nulls)
insert_main_user(nulls, 'null-1', 'null1@example.invalid')
insert_main_user(nulls, 'null-2', 'null2@example.invalid')
nulls.close()

# A single formatted legacy phone is canonicalized so normalized login and the
# raw unique index refer to the same value (without deleting or merging users).
alias = sqlite3.connect(':memory:')
apply_baseline(alias)
insert_main_user(alias, 'alias-user', 'alias@example.invalid', '+98 (912) 345-6789')
apply_upgrade(alias)
assert alias.execute('SELECT "phone" FROM "User" WHERE "id"=?', ('alias-user',)).fetchone()[0] == '09123456789'
alias.close()

# Equivalent Iranian phones in distinct formats: the migration must abort, and
# neither account may be deleted or merged.
for variant in ('+98 (912) 345-6789', '0098 912 345 6789', '۹۱۲۳۴۵۶۷۸۹', '+98\u200f (912) 345-6789'):
    collision = sqlite3.connect(':memory:')
    apply_baseline(collision)
    insert_main_user(collision, 'collision-1', 'c1@example.invalid', '09123456789')
    insert_main_user(collision, 'collision-2', 'c2@example.invalid', variant)
    try:
        apply_upgrade(collision)
        raise AssertionError(f'canonical duplicate-phone migration unexpectedly succeeded for {variant!r}')
    except sqlite3.IntegrityError as exc:
        assert '_AuthPhoneCanonicalGuard.canonical' in str(exc), (
            f'expected canonical-phone uniqueness failure, got unrelated IntegrityError: {exc}'
        )
    assert collision.execute('SELECT COUNT(*) FROM "User"').fetchone()[0] == 2
    assert {r[0] for r in collision.execute('SELECT "id" FROM "User"')} == {'collision-1', 'collision-2'}
    collision.close()

# The baseline-stamping verifier is read-only and rejects missing base columns/tables.
checker = ROOT / 'scripts' / 'verify-prisma-baseline.py'
with tempfile.TemporaryDirectory(prefix='vakilay-baseline-fixture-') as temp_dir:
    exact_path = Path(temp_dir) / 'exact-main-schema.sqlite'
    exact_db = sqlite3.connect(exact_path)
    apply_baseline(exact_db)
    exact_db.close()
    exact_result = subprocess.run([sys.executable, str(checker), str(exact_path)], capture_output=True, text=True)
    assert exact_result.returncode == 0, exact_result.stdout + exact_result.stderr

    wrong_path = Path(temp_dir) / 'missing-column.sqlite'
    wrong_db = sqlite3.connect(wrong_path)
    apply_baseline(wrong_db)
    wrong_db.execute('ALTER TABLE "User" RENAME COLUMN "email" TO "emailLegacy"')
    wrong_db.close()
    wrong_result = subprocess.run([sys.executable, str(checker), str(wrong_path)], capture_output=True, text=True)
    assert wrong_result.returncode != 0, 'verifier accepted a schema missing User.email'
    assert 'BASELINE MISMATCH' in wrong_result.stdout

    extra_objects_path = Path(temp_dir) / 'extra-schema-objects.sqlite'
    extra_db = sqlite3.connect(extra_objects_path)
    apply_baseline(extra_db)
    extra_db.execute('CREATE VIEW fixture_view AS SELECT id FROM "User"')
    extra_db.execute('CREATE TRIGGER fixture_trigger AFTER INSERT ON "User" BEGIN SELECT 1; END')
    extra_db.close()
    extra_result = subprocess.run([sys.executable, str(checker), str(extra_objects_path)], capture_output=True, text=True)
    assert extra_result.returncode != 0, 'verifier accepted extra view/trigger objects'
    assert 'views/triggers' in extra_result.stdout

    generated_path = Path(temp_dir) / 'generated-column.sqlite'
    generated_db = sqlite3.connect(generated_path)
    apply_baseline(generated_db)
    generated_db.execute('ALTER TABLE "User" ADD COLUMN fixture_generated TEXT GENERATED ALWAYS AS (email) VIRTUAL')
    generated_db.close()
    generated_result = subprocess.run([sys.executable, str(checker), str(generated_path)], capture_output=True, text=True)
    assert generated_result.returncode != 0, 'verifier accepted an extra generated column'
    assert 'User' in generated_result.stdout

print('SQLite migrations: fresh-from-zero PASS; exact-main-schema synthetic upgrade/data preserved PASS; normalized phone collision abort/no deletion PASS; read-only baseline verifier accept/reject PASS; FK/cascade PASS')
