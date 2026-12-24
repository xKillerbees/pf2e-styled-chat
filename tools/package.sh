#!/usr/bin/env bash
# Build dist/pf2e-styled-chat.zip, with module.json at the top level of the zip.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/pf2e-styled-chat.zip
zip -qr dist/pf2e-styled-chat.zip module.json LICENSE README.md scripts styles lang fonts assets
cp module.json dist/
unzip -l dist/pf2e-styled-chat.zip
