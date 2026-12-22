#!/usr/bin/env python3
"""Read-only collision preflight for Iranian phone aliases in a SQLite file.

Prints user IDs and short digests, never raw phone numbers; does not read .env or write.
"""
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789')
FORMAT_MARKS = set(chr(code) for code in (0x061C, 0x200C, 0x200D, 0x200E, 0x200F, *range(0x202A, 0x202F), *range(0x2066, 0x206A)))


def canonical(value):
    value = value.translate(DIGITS)
    value = ''.join(char for char in value if char not in FORMAT_MARKS)
    # Match the migration's explicit ASCII formatting characters only; Python's
    # str.strip() removes a much broader Unicode whitespace set than SQL does.
    value = re.sub(r'[ ().+\-\t\r\n]', '', value)
    if value.startswith('0098') and len(value) == 14:
        return '0' + value[4:]
    if value.startswith('98') and len(value) == 12:
        return '0' + value[2:]
    if value.startswith('9') and len(value) == 10:
        return '0' + value
    return value


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 scripts/find-phone-collisions.py <sqlite-file>')
    path = Path(sys.argv[1]).expanduser().resolve()
    if not path.is_file():
        raise SystemExit(f'Not a file: {path}')
    conn = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)
    try:
        exists = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='User'").fetchone()
        if not exists:
            raise SystemExit('No User table; no data changed.')
        columns = {row[1] for row in conn.execute('PRAGMA table_info("User")')}
        if 'phone' not in columns:
            raise SystemExit('User.phone missing; no data changed.')
        groups = defaultdict(list)
        for user_id, phone in conn.execute('SELECT "id", "phone" FROM "User" WHERE "phone" IS NOT NULL'):
            groups[canonical(str(phone))].append(str(user_id))
        collisions = [(key, ids) for key, ids in groups.items() if len(ids) > 1]
        if collisions:
            print(f'Canonical phone collisions found: {len(collisions)} group(s). No rows modified.')
            for group_number, (_key, ids) in enumerate(collisions, start=1):
                print(f'- collision-group:{group_number} user-ids:{", ".join(ids)}')
            raise SystemExit(1)
        print('No canonical phone collisions found (read-only).')
    finally:
        conn.close()


if __name__ == '__main__':
    main()
