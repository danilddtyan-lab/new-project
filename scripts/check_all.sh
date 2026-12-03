#!/usr/bin/env bash
set -euo pipefail

# Resolve relative paths from the checkout, even when invoked from a subdirectory.
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

# Rebuild first: both the static checks and tests should see generated pages
# from the current source, rather than older files left in the checkout.
python3 scripts/build_site.py
python3 scripts/check_source.py
python3 scripts/check_static_paths.py
python3 scripts/apply_shared_header.py --check
python3 backend.py --check

# Run both suites and preserve failures instead of proceeding to the next check.
python3 -m unittest discover -s tests
node --test tests/test*.cjs
git diff --check
