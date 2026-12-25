#!/usr/bin/env python3
"""Read-only verifier for the exact pre-PR#14 SQLite schema.

Usage: python3 scripts/verify-prisma-baseline.py /absolute/path/to/disposable.sqlite
This never writes to the supplied database and never reads .env.
"""
import sqlite3
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / 'prisma/migrations/20261220000000_main_schema_baseline/migration.sql'
IGNORED = {'_prisma_migrations'}


def describe(conn):
    tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        if row[0] not in IGNORED
    }
    columns = {}
    foreign_keys = {}
    unique_indexes = {}
    # Include non-table schema objects so views/triggers cannot be silently
    # added or omitted when deciding whether the baseline matches.
    schema_objects = tuple(sorted(
        (row[0], row[1], row[2], row[3])
        for row in conn.execute(
            "SELECT type, name, tbl_name, sql FROM sqlite_master "
            "WHERE type IN ('view', 'trigger') AND name NOT LIKE 'sqlite_%'"
        )
    ))
    for table in sorted(tables):
        quoted = '"' + table.replace('"', '""') + '"'
        columns[table] = tuple(
            (r[1], (r[2] or '').upper(), r[3], r[4], r[5])
            for r in conn.execute(f'PRAGMA table_xinfo({quoted})')
        )
        foreign_keys[table] = tuple(sorted(
            (r[2], r[3], r[4], r[5].upper(), r[6].upper())
            for r in conn.execute(f'PRAGMA foreign_key_list({quoted})')
        ))
        indexes = []
        for idx in conn.execute(f'PRAGMA index_list({quoted})'):
            name = idx[1]
            idxq = '"' + name.replace('"', '""') + '"'
            cols = tuple(r[2] for r in conn.execute(f'PRAGMA index_info({idxq})'))
            origin = idx[3] if len(idx) > 3 else ''
            partial = idx[4] if len(idx) > 4 else 0
            definition = conn.execute(
                "SELECT sql FROM sqlite_master WHERE type='index' AND name=?", (name,)
            ).fetchone()
            indexes.append((name, bool(idx[2]), origin, bool(partial), cols, definition[0] if definition else None))
        unique_indexes[table] = tuple(sorted(indexes))
    table_sql = tuple(sorted(
        ('table-sql', name, ' '.join((sql or '').split()).lower())
        for name, sql in conn.execute(
            "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )
    ))
    return tables, columns, foreign_keys, unique_indexes, tuple(sorted(schema_objects + table_sql))


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 scripts/verify-prisma-baseline.py <sqlite-file>')
    target = Path(sys.argv[1]).expanduser().resolve()
    if not target.is_file():
        raise SystemExit(f'Not a file: {target}')
    if not BASELINE.is_file():
        raise SystemExit(f'Baseline migration missing: {BASELINE}')
    actual = None
    try:
        # Use SQLite's file URI read-only mode; query_only alone does not make
        # the underlying connection OS-level read-only.
        uri = target.as_uri() + '?mode=ro'
        actual = sqlite3.connect(uri, uri=True)
        # Avoid NamedTemporaryFile's still-open handle: Windows cannot reliably
        # reopen that handle via SQLite's default sharing mode.
        with tempfile.TemporaryDirectory(prefix='vakilay-expected-schema-') as temp_dir:
            expected_path = Path(temp_dir) / 'expected.sqlite'
            expected = sqlite3.connect(str(expected_path))
            try:
                expected.execute('PRAGMA foreign_keys=ON')
                expected.executescript(BASELINE.read_text(encoding='utf-8'))
                actual_desc = describe(actual)
                expected_desc = describe(expected)
            finally:
                expected.close()
    except sqlite3.Error as exc:
        raise SystemExit(f'Cannot verify SQLite schema read-only: {exc}') from exc
    finally:
        if actual is not None:
            actual.close()

    labels = ('table set', 'columns/types/nullability/defaults/PKs/generated columns', 'foreign keys', 'indexes', 'views/triggers')
    problems = []
    for label, got, want in zip(labels, actual_desc, expected_desc):
        if got == want:
            continue
        if label == 'table set':
            problems.append(f'{label}: missing={sorted(want-got)}, extra={sorted(got-want)}')
        elif isinstance(got, dict) and isinstance(want, dict):
            keys = set(got) | set(want)
            changed = [key for key in sorted(keys) if got.get(key) != want.get(key)]
            problems.append(f'{label} differ on: {", ".join(changed[:12])}' + (' …' if len(changed) > 12 else ''))
        else:
            problems.append(f'{label} differ')
    if problems:
        print('BASELINE MISMATCH — do NOT mark the baseline migration applied.')
        for problem in problems:
            print(f'- {problem}')
        raise SystemExit(1)
    print('BASELINE MATCH: exact pre-PR#14 schema verified (read-only).')
    print('This does not stamp migration history or apply any migration.')


if __name__ == '__main__':
    main()
