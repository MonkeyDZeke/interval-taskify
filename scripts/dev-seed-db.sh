#!/usr/bin/env bash
# Manage a disposable scratch SQLite DB at .dev-data/tasks.db (repo root).
# Never touches service/data/tasks.db*.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEV_DIR="${ROOT}/.dev-data"
DEV_DB="${DEV_DIR}/tasks.db"

usage() {
  cat <<'EOF' >&2
Usage:
  ./scripts/dev-seed-db.sh --fresh
  ./scripts/dev-seed-db.sh --from <path>

  --fresh       Remove .dev-data/tasks.db* and ensure .dev-data/ exists
                so the app creates a fresh schema on startup.
  --from <path> Copy an existing SQLite file into .dev-data/tasks.db
                (clears stale -wal/-shm first). Never touches service/data/.
EOF
  exit 1
}

clear_scratch_db() {
  rm -f "${DEV_DB}" "${DEV_DB}-wal" "${DEV_DB}-shm" "${DEV_DB}-journal"
}

ensure_dev_dir() {
  mkdir -m 0755 -p "${DEV_DIR}"
}

if [[ $# -lt 1 ]]; then
  usage
fi

case "$1" in
  --fresh)
    if [[ $# -ne 1 ]]; then
      usage
    fi
    ensure_dev_dir
    clear_scratch_db
    echo "Scratch DB cleared. Fresh schema will be created at ${DEV_DB} on next start."
    ;;
  --from)
    if [[ $# -ne 2 ]]; then
      usage
    fi
    SRC="$2"
    if [[ ! -f "${SRC}" ]]; then
      echo "error: source database not found: ${SRC}" >&2
      exit 1
    fi
    ensure_dev_dir
    clear_scratch_db
    cp "${SRC}" "${DEV_DB}"
    if command -v sqlite3 >/dev/null 2>&1; then
      RESULT="$(sqlite3 "${DEV_DB}" "PRAGMA integrity_check;")"
      if [[ "${RESULT}" != "ok" ]]; then
        echo "error: integrity check failed for ${DEV_DB}: ${RESULT}" >&2
        exit 1
      fi
      echo "Copied ${SRC} → ${DEV_DB} (integrity_check: ok)"
    else
      echo "Copied ${SRC} → ${DEV_DB} (sqlite3 not installed; skipped integrity_check)"
    fi
    ;;
  -h|--help)
    usage
    ;;
  *)
    usage
    ;;
esac
