#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python3"
elif command -v python >/dev/null 2>&1; then
  PYTHON_BIN="python"
else
  echo "Python 3.8+ is required. Please install Python and re-run install-skills.sh."
  exit 1
fi

"$PYTHON_BIN" "$SCRIPT_DIR/scripts/install_skills.py" "$@"
