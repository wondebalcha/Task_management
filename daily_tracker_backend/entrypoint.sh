#!/bin/sh
set -e

if [ -n "${POSTGRES_HOST}" ]; then
  /app/wait-for-postgres.sh
fi

python manage.py migrate --noinput

exec python manage.py runserver 0.0.0.0:8000
