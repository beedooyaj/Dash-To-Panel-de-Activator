#!/bin/bash
set -euo pipefail

UUID="dash-to-panel-de-activator@beedooyaj.github.com"

REPOSITORY="beedooyaj/Dash-To-Panel-de-Activator"
BRANCH="feature/gnome46-dock-toggle"

INSTALL_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"

BASE_URL="https://github.com/$REPOSITORY/archive/refs/heads/$BRANCH.tar.gz"

ICON_URL="https://raw.githubusercontent.com/$REPOSITORY/$BRANCH/adwaita-view-app-grid-symbolic.svg"

echo "=========================================="
echo " Dash-To-Panel (de)activator"
echo " Installation"
echo "=========================================="

# Check dependencies
for COMMAND in curl tar glib-compile-schemas; do
    if ! command -v "$COMMAND" >/dev/null 2>&1; then
        echo "Error: Required command not found: $COMMAND"
        exit 1
    fi
done

# Prepare temporary workspace
WORK_DIR="$(mktemp -d)"
BACKUP_DIR="${INSTALL_DIR}.backup.$$"

BACKUP_CREATED=0

cleanup() {
    rm -rf "$WORK_DIR"

    if [[ "$BACKUP_CREATED" -eq 1 && -d "$BACKUP_DIR" ]]; then
        echo "Previous installation preserved at:"
        echo "$BACKUP_DIR"
    fi
}

trap cleanup EXIT

SOURCE_DIR="$WORK_DIR/source"
STAGING_DIR="$WORK_DIR/$UUID"

mkdir -p "$SOURCE_DIR" "$STAGING_DIR"

# Download repository
echo
echo "Downloading extension sources..."

curl -fL --retry 3 "$BASE_URL" \
    -o "$WORK_DIR/source.tar.gz"

tar -xzf "$WORK_DIR/source.tar.gz" \
    -C "$SOURCE_DIR" \
    --strip-components=1

# Verify repository files
FILES=(
    extension.js
    prefs.js
    metadata.json
    README.md
    LICENSES/GPL-3.0-or-later
    LICENSES/CC-BY-SA-3.0-US
    schemas/org.gnome.shell.extensions.dash-to-panel-de-activator.gschema.xml
)

for FILE in "${FILES[@]}"; do
    if [[ ! -f "$SOURCE_DIR/$FILE" ]]; then
        echo "Error: Missing required file: $FILE"
        exit 1
    fi
done

# Verify UUID
if ! grep -Fq "\"uuid\": \"$UUID\"" "$SOURCE_DIR/metadata.json"; then
    echo "Error: Incorrect extension UUID."
    exit 1
fi

# Copy extension files
echo
echo "Preparing extension..."

cp "$SOURCE_DIR/extension.js" "$STAGING_DIR/"
cp "$SOURCE_DIR/prefs.js" "$STAGING_DIR/"
cp "$SOURCE_DIR/metadata.json" "$STAGING_DIR/"
cp "$SOURCE_DIR/README.md" "$STAGING_DIR/"

cp -a "$SOURCE_DIR/LICENSES" "$STAGING_DIR/"
cp -a "$SOURCE_DIR/schemas" "$STAGING_DIR/"

# Always download the icon directly from the fork
echo
echo "Downloading Adwaita icon from project repository..."

curl -fL --retry 3 "$ICON_URL" \
    -o "$STAGING_DIR/adwaita-view-app-grid-symbolic.svg"

if ! grep -q '<svg' "$STAGING_DIR/adwaita-view-app-grid-symbolic.svg"; then
    echo "Error: Downloaded icon is not a valid SVG."
    exit 1
fi

# Compile GSettings schemas
echo
echo "Compiling GSettings schemas..."

glib-compile-schemas --strict "$STAGING_DIR/schemas"

# Prepare installation directory
PARENT_DIR="$(dirname "$INSTALL_DIR")"
mkdir -p "$PARENT_DIR"

# Preserve existing installation
if [[ -e "$INSTALL_DIR" ]]; then
    echo
    echo "Preserving existing installation..."

    mv "$INSTALL_DIR" "$BACKUP_DIR"
    BACKUP_CREATED=1
fi

# Install new extension
echo
echo "Installing extension..."

if ! mv "$STAGING_DIR" "$INSTALL_DIR"; then
    echo "Error: Installation failed."

    if [[ "$BACKUP_CREATED" -eq 1 ]]; then
        mv "$BACKUP_DIR" "$INSTALL_DIR"
        BACKUP_CREATED=0
    fi

    exit 1
fi

# Installation successful
if [[ "$BACKUP_CREATED" -eq 1 ]]; then
    rm -rf "$BACKUP_DIR"
    BACKUP_CREATED=0
fi

echo
echo "=========================================="
echo " Installation successful!"
echo "=========================================="

echo
echo "Extension UUID: $UUID"
echo "Installation directory:"
echo "$INSTALL_DIR"

echo
echo "The extension is installed but not automatically enabled."
echo "You can enable it using GNOME Extensions."

echo
echo "Enjoy!"
