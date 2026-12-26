#!/usr/bin/env bash
# Starts the simulator on http://localhost:3000 (simulation only: no real accounts, no spend, no publishing).
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js 22.18 or newer from https://nodejs.org"; exit 1; }
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)" || { echo "Node.js 22.18 or newer is needed, found $(node --version)"; exit 1; }
[ -d node_modules/next ] || npm ci
exec node scripts/start.mjs "$@"
