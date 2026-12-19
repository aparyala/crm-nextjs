#!/bin/bash
# Sets up a development bench with this repo's CRM, then runs it. Started by
# docker-compose.yml. The first run can take an hour.
#
# The CRM is cloned from this repo's .git (mounted read-only), so the bench runs the
# last commit on the branch you have checked out. After new commits, run
# `docker compose restart frappe`: it updates the app, migrates and rebuilds.
set -euo pipefail

SITE=crm.localhost
SOURCE=/repo/crm
BENCH=/home/frappe/frappe-bench
FRAPPE_BRANCH=version-16 # pyproject.toml: frappe >=16.0.0,<17.0.0
# The CRM commit that is fully installed. Missing if the first setup didn't finish.
INSTALLED="$BENCH/.crm-commit"

# The mounted .git belongs to another user, which git refuses by default.
git config --global --replace-all safe.directory "$SOURCE"
git config --global --add safe.directory "$SOURCE/.git"
if ! commit=$(git -C "$SOURCE" rev-parse HEAD); then
    echo "Could not read the repo's .git folder. Run this from a normal clone (not a git worktree or a ZIP download)." >&2
    exit 1
fi

# The image's MariaDB client asks for TLS by default; the mariadb service has none.
[ -e "$HOME/.my.cnf" ] || printf '[client]\nskip-ssl\n' > "$HOME/.my.cnf"

if [ -d "$BENCH" ]; then
    if [ ! -f "$INSTALLED" ]; then
        echo "The earlier setup did not finish: check its logs (docker compose logs frappe)." >&2
        echo "To start again with a new bench and an empty site: docker compose up -d --force-recreate frappe" >&2
        exit 1
    fi

    cd "$BENCH"
    if [ "$(cat "$INSTALLED")" != "$commit" ]; then
        echo "Updating CRM to ${commit:0:7}..."
        git -C apps/crm fetch "$SOURCE" HEAD
        git -C apps/crm checkout --detach FETCH_HEAD
        bench setup requirements crm
        bench --site "$SITE" migrate
        bench build --app crm
        echo "$commit" > "$INSTALLED"
    fi
    exec bench start
fi

echo "Creating new bench..."
cd "$(dirname "$BENCH")"
bench init --skip-redis-config-generation "$BENCH" --version "$FRAPPE_BRANCH"
cd "$BENCH"

# Use containers instead of localhost
bench set-mariadb-host mariadb
bench set-redis-cache-host redis://redis:6379
bench set-redis-queue-host redis://redis:6379
bench set-redis-socketio-host redis://redis:6379

# Remove redis, watch from Procfile
sed -i '/redis/d' ./Procfile
sed -i '/watch/d' ./Procfile

bench get-app "$SOURCE"

bench new-site "$SITE" \
    --force \
    --mariadb-root-password 123 \
    --admin-password admin \
    --no-mariadb-socket

bench --site "$SITE" install-app crm
bench --site "$SITE" set-config developer_mode 1
bench --site "$SITE" set-config mute_emails 1
bench --site "$SITE" set-config server_script_enabled 1
bench --site "$SITE" clear-cache
bench use "$SITE"

echo "$commit" > "$INSTALLED"
exec bench start
