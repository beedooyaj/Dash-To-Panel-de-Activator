#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"

UUID="dash-to-panel-de-activator@beedooyaj.github.com"
PACKAGE="$SCRIPT_DIR/$UUID.shell-extension.zip"

STAGING_ROOT="$(mktemp -d)"
trap 'rm -rf "$STAGING_ROOT"' EXIT

STAGING_DIR="$STAGING_ROOT/$UUID"

echo "Preparing extension package..."

# Verify UUID
if ! grep -Fq "\"uuid\": \"$UUID\"" "$SCRIPT_DIR/metadata.json"; then
    echo "Error: Incorrect UUID in metadata.json."
    exit 1
fi

# Verify required files
FILES=(
    extension.js
    prefs.js
    metadata.json
    README.md
    adwaita-view-app-grid-symbolic.svg
    GPL-3.0-or-later
    CC-BY-SA-3.0-US
    schemas/org.gnome.shell.extensions.dash-to-panel-de-activator.gschema.xml
)

for FILE in "${FILES[@]}"; do
    if [[ ! -f "$SCRIPT_DIR/$FILE" ]]; then
        echo "Error: Missing file: $FILE"
        exit 1
    fi
done

mkdir -p "$STAGING_DIR"

cp "$SCRIPT_DIR/extension.js" "$STAGING_DIR/"
cp "$SCRIPT_DIR/prefs.js" "$STAGING_DIR/"
cp "$SCRIPT_DIR/metadata.json" "$STAGING_DIR/"
cp -a "$SCRIPT_DIR/schemas" "$STAGING_DIR/"

echo "Packing GNOME extension..."

gnome-extensions pack \
    --force \
    --extra-source="$SCRIPT_DIR/README.md" \
    --extra-source="$SCRIPT_DIR/adwaita-view-app-grid-symbolic.svg" \
    --extra-source="$SCRIPT_DIR/GPL-3.0-or-later" \
    --extra-source="$SCRIPT_DIR/CC-BY-SA-3.0-US" \
    --out-dir="$STAGING_ROOT" \
    "$STAGING_DIR"

GENERATED_PACKAGE="$STAGING_ROOT/$UUID.shell-extension.zip"

if [[ ! -s "$GENERATED_PACKAGE" ]]; then
    echo "Error: GNOME package generation failed."
    exit 1
fi


# Verify archive contents
REQUIRED_ENTRIES=(
    metadata.json
    extension.js
    prefs.js
    README.md
    adwaita-view-app-grid-symbolic.svg
    GPL-3.0-or-later
    CC-BY-SA-3.0-US
    schemas/org.gnome.shell.extensions.dash-to-panel-de-activator.gschema.xml
)

for ENTRY in "${REQUIRED_ENTRIES[@]}"; do
    if ! unzip -Z1 "$GENERATED_PACKAGE" | grep -Fxq "$ENTRY"; then
        echo "Error: Missing archive entry: $ENTRY"
        exit 1
    fi
done

# Replace existing package only after successful verification
mv -f "$GENERATED_PACKAGE" "$PACKAGE"

echo "Package verified successfully."
echo "Package ready: $PACKAGE"


echo
echo "===== SESSION RELOAD NOTICE ====="
echo "FR : Après installation, si nécessaire, fermez puis rouvrez votre session GNOME avant de tester."
echo "EN : After installation, if necessary, log out and back into your GNOME session before testing."
echo "FR : Cette reconnexion est particulièrement importante lors du remplacement d'une version existante."
echo "EN : This is particularly important when replacing an existing installation."
