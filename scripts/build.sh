#!/usr/bin/env bash
set -euo pipefail

mkdir -p build/tessere
git archive HEAD -- . ':(exclude)scripts' ':(exclude)netlify.toml' ':(exclude).git*' | tar -x -C build

archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
curl --fail --silent --show-error --location --retry 3 \
  --output "$archive" https://tessere-alexandfinn.netlify.app/tessere-release.zip
unzip -q -o "$archive" -d build/tessere
test -s build/tessere/index.html
