#!/bin/sh
# Encrypts every private project page with StaticCrypt.
#
#   _private/<slug>/index.html   ->   <slug>/index.html (encrypted, safe to commit)
#
# Images live next to the source, in _private/<slug>/<folder>/, and are referenced
# as /<slug>/<folder>/<file>. _tools/inline_images.py embeds them into the page
# before encrypting, so they're encrypted too and never published as files.
#
# The password is read from _private/.password (git-ignored). The salt lives in
# _tools/staticrypt.json and stays fixed, so "Remember me" keeps working across
# rebuilds. Changing the password logs out everyone who chose "Remember me".
#
# Usage: sh _tools/encrypt.sh
set -e
cd "$(dirname "$0")/.."

PASSWORD_FILE=_private/.password
if [ ! -s "$PASSWORD_FILE" ]; then
  echo "Missing $PASSWORD_FILE. Put the password on its first line." >&2
  exit 1
fi
STATICRYPT_PASSWORD=$(head -n 1 "$PASSWORD_FILE")
export STATICRYPT_PASSWORD

# Pages with images embedded are built here first (git-ignored, inside _private).
BUILD=_private/.build
rm -rf "$BUILD"
trap 'rm -rf "$BUILD"' EXIT

for src in _private/*/index.html; do
  [ -f "$src" ] || continue
  slug=$(basename "$(dirname "$src")")
  # The prompt shows the page's own title (the part before " · Melissa Cameron").
  title=$(sed -n 's:.*<title>\(.*\) · Melissa Cameron</title>.*:\1:p' "$src" | head -n 1)
  mkdir -p "$BUILD/$slug"
  python3 _tools/inline_images.py "$src" "$BUILD/$slug/index.html"
  npx --yes staticrypt@3.5.4 "$BUILD/$slug/index.html" \
    -d "$slug" \
    -c _tools/staticrypt.json \
    -t _tools/password-template.html \
    --short \
    --remember 30 \
    --template-title "$title" \
    --template-instructions "This project is password protected." \
    --template-placeholder "Password" \
    --template-button "Enter →" \
    --template-error "That password didn't work." \
    --template-remember "Remember me for 30 days"
  echo "Encrypted $src -> $slug/index.html"
done

# Don't leave readable copies lying around.
rm -rf "$BUILD"
