#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DEFAULT_VERSION="$(sed -n 's/^APP_VERSION = "\([^"]*\)".*/\1/p' "$REPO_ROOT/mozzo-navigator/mozzo_navigator.py" | head -n1)"
VERSION="${1:-${DEFAULT_VERSION:-1.1}}"
VERSION="${VERSION#v}"

BUILD_ROOT="$SCRIPT_DIR/build/mozzo-navigator_${VERSION}_all"
OUT_DEB="$SCRIPT_DIR/mozzo-navigator_${VERSION}_all.deb"

rm -rf "$BUILD_ROOT"
mkdir -p \
  "$BUILD_ROOT/DEBIAN" \
  "$BUILD_ROOT/usr/bin" \
  "$BUILD_ROOT/usr/share/mozzo-navigator" \
  "$BUILD_ROOT/usr/share/applications" \
  "$BUILD_ROOT/usr/share/icons/hicolor/scalable/apps" \
  "$BUILD_ROOT/usr/share/doc/mozzo-navigator"

install -m 755 "$REPO_ROOT/mozzo-navigator/mozzo_navigator.py" "$BUILD_ROOT/usr/share/mozzo-navigator/mozzo_navigator.py"
install -m 644 "$REPO_ROOT/mozzo-navigator/navigator_90s.css" "$BUILD_ROOT/usr/share/mozzo-navigator/navigator_90s.css"
install -m 644 "$REPO_ROOT/mozzo-navigator/filters.json" "$BUILD_ROOT/usr/share/mozzo-navigator/filters.json"
install -m 644 "$REPO_ROOT/mozzo-navigator/mozzo-icon.svg" "$BUILD_ROOT/usr/share/mozzo-navigator/mozzo-icon.svg"

cat <<'EOF' > "$BUILD_ROOT/usr/bin/mozzo-navigator"
#!/bin/sh
exec python3 /usr/share/mozzo-navigator/mozzo_navigator.py "$@"
EOF
chmod 755 "$BUILD_ROOT/usr/bin/mozzo-navigator"

install -m 644 "$REPO_ROOT/mozzo-navigator/mozzo-navigator.desktop" "$BUILD_ROOT/usr/share/applications/mozzo-navigator.desktop"
install -m 644 "$REPO_ROOT/mozzo-navigator/mozzo-icon.svg" "$BUILD_ROOT/usr/share/icons/hicolor/scalable/apps/mozzo-navigator.svg"
install -m 644 "$REPO_ROOT/mozzo-navigator/README.md" "$BUILD_ROOT/usr/share/doc/mozzo-navigator/README.md"
if [ -f "$REPO_ROOT/LICENSE" ]; then
  install -m 644 "$REPO_ROOT/LICENSE" "$BUILD_ROOT/usr/share/doc/mozzo-navigator/copyright"
fi

INSTALLED_KB="$(du -sk "$BUILD_ROOT/usr" | awk '{print $1}')"

cat <<EOF > "$BUILD_ROOT/DEBIAN/control"
Package: mozzo-navigator
Version: ${VERSION}
Section: web
Priority: optional
Architecture: all
Installed-Size: ${INSTALLED_KB}
Depends: python3, python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 | gir1.2-webkit2-4.0
Recommends: bubblewrap, xdg-dbus-proxy
Maintainer: legacy-craft <https://github.com/legacy-craft/mozzo-navigator>
Homepage: https://github.com/legacy-craft/mozzo-navigator
Description: Lightweight GTK3 + WebKit2GTK browser for older Linux PCs
 Mozzo Navigator is a low-RAM Linux web browser written in Python 3 + GTK3 +
 WebKit2GTK. Designed for older machines (Debian, antiX, MX Linux, Arch, Fedora)
 with modern web & AI chat support, built-in adblocking, and a classic 1998
 Netscape Navigator CSS theme option.
EOF

cat <<EOF > "$BUILD_ROOT/DEBIAN/preinst"
#!/bin/sh
set -e
NEW_VERSION="${VERSION}"
EOF
cat <<'EOF' >> "$BUILD_ROOT/DEBIAN/preinst"

cleanup_legacy_install() {
  rm -rf /usr/share/mozzo-navigator/__pycache__ || true
  if [ -f /usr/local/bin/mozzo-navigator ] && grep -q 'mozzo_navigator\.py' /usr/local/bin/mozzo-navigator 2>/dev/null; then
    echo "Mozzo Navigator: removing previous manual launcher /usr/local/bin/mozzo-navigator (replaced by package)."
    rm -f /usr/local/bin/mozzo-navigator || true
  fi
  if [ -d /usr/local/share/mozzo-navigator ]; then
    echo "Mozzo Navigator: removing previous manual files in /usr/local/share/mozzo-navigator."
    rm -rf /usr/local/share/mozzo-navigator || true
  fi
}

case "${1:-}" in
  upgrade)
    if [ -n "${2:-}" ]; then
      echo "Mozzo Navigator: previous package v$2 detected — upgrading to v$NEW_VERSION (user bookmarks & settings preserved)."
    else
      echo "Mozzo Navigator: previous package detected — upgrading to v$NEW_VERSION."
    fi
    cleanup_legacy_install
    ;;
  install)
    if [ -n "${2:-}" ]; then
      echo "Mozzo Navigator: previous version v$2 configuration detected — installing v$NEW_VERSION."
    elif [ -e /usr/share/mozzo-navigator/mozzo_navigator.py ] || [ -e /usr/local/bin/mozzo-navigator ] || [ -d /usr/local/share/mozzo-navigator ]; then
      echo "Mozzo Navigator: previous manual installation detected — replacing with packaged v$NEW_VERSION (user bookmarks & settings preserved)."
    fi
    cleanup_legacy_install
    ;;
esac
EOF
chmod 755 "$BUILD_ROOT/DEBIAN/preinst"

cat <<EOF > "$BUILD_ROOT/DEBIAN/postinst"
#!/bin/sh
set -e
NEW_VERSION="${VERSION}"
EOF
cat <<'EOF' >> "$BUILD_ROOT/DEBIAN/postinst"
rm -rf /usr/share/mozzo-navigator/__pycache__ || true
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
if [ "${1:-}" = "configure" ] && [ -n "${2:-}" ]; then
  echo "Mozzo Navigator: upgraded from v$2 to v$NEW_VERSION."
else
  echo "Mozzo Navigator: installed v$NEW_VERSION."
fi
EOF
chmod 755 "$BUILD_ROOT/DEBIAN/postinst"

cat <<'EOF' > "$BUILD_ROOT/DEBIAN/prerm"
#!/bin/sh
set -e
rm -rf /usr/share/mozzo-navigator/__pycache__ || true
EOF
chmod 755 "$BUILD_ROOT/DEBIAN/prerm"

cat <<'EOF' > "$BUILD_ROOT/DEBIAN/postrm"
#!/bin/sh
set -e
rm -rf /usr/share/mozzo-navigator/__pycache__ || true
if [ "${1:-}" = "remove" ] || [ "${1:-}" = "purge" ]; then
  rmdir --ignore-fail-on-non-empty /usr/share/mozzo-navigator 2>/dev/null || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
EOF
chmod 755 "$BUILD_ROOT/DEBIAN/postrm"

dpkg-deb --build --root-owner-group "$BUILD_ROOT" "$OUT_DEB"
echo "Built: $OUT_DEB"
