#!/bin/sh
set -e

HOST="${POSTGRES_HOST:-db}"
PORT="${POSTGRES_PORT:-5432}"
DB="${POSTGRES_DB:-daily_tracker}"
USER="${POSTGRES_USER:-daily_tracker}"

echo "Waiting for Postgres at ${HOST}:${PORT} (db=${DB}, user=${USER})..."

python - <<'PY'
import os
import time
import sys

import psycopg2

host = os.environ.get('POSTGRES_HOST', 'db')
port = int(os.environ.get('POSTGRES_PORT', '5432'))
db = os.environ.get('POSTGRES_DB', 'daily_tracker')
user = os.environ.get('POSTGRES_USER', 'daily_tracker')
password = os.environ.get('POSTGRES_PASSWORD', '')

deadline = time.time() + int(os.environ.get('POSTGRES_WAIT_SECONDS', '60'))
last_err = None

while time.time() < deadline:
    try:
        conn = psycopg2.connect(
            host=host,
            port=port,
            dbname=db,
            user=user,
            password=password,
            connect_timeout=3,
        )
        conn.close()
        print('Postgres is ready.')
        sys.exit(0)
    except Exception as e:
        last_err = e
        time.sleep(1)

print(f'Postgres not ready after waiting. Last error: {last_err}', file=sys.stderr)
sys.exit(1)
PY
