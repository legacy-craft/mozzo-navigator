#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_SRC_DIR="$REPO_ROOT/mozzo-navigator"
MAIN_PY="$APP_SRC_DIR/mozzo_navigator.py"

if [ ! -f "$MAIN_PY" ]; then
  echo "Error: cannot find $MAIN_PY" >&2
  exit 1
fi

TARGET_VERSION="$(sed -n 's/^APP_VERSION = "\([^"]*\)".*/\1/p' "$MAIN_PY" | head -n1)"
TARGET_VERSION="${TARGET_VERSION:-1.1}"

AUTO_YES=0
CHECK_ONLY=0
UNINSTALL=0

for arg in "$@"; do
  case "$arg" in
    -y|--yes) AUTO_YES=1 ;;
    --check) CHECK_ONLY=1 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help)
      cat <<'EOF'
Mozzo Navigator — Linux Installer & Upgrader

Usage:
  ./install.sh            Detect any previous installation, then install or upgrade
  ./install.sh -y         Install or upgrade without confirmation prompt
  ./install.sh --check    Check if a previous version is installed and exit
  ./install.sh --uninstall Remove Mozzo Navigator (keeps ~/.local/share/mozzo-navigator)
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --help for usage)" >&2
      exit 1
      ;;
  esac
done

run_root() {
  if [ "${EUID:-$(id -u)}" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  elif command -v doas >/dev/null 2>&1; then
    doas "$@"
  else
    echo "Error: root privileges are required (install sudo/doas or run as root)." >&2
    exit 1
  fi
}

extract_py_version() {
  local py_file="$1"
  local v=""
  if [ -f "$py_file" ]; then
    v="$(sed -n 's/^APP_VERSION = "\([^"]*\)".*/\1/p' "$py_file" | head -n1 || true)"
    if [ -n "$v" ]; then
      echo "$v"
    else
      echo "1.0.x-legacy"
    fi
  fi
}

compare_versions() {
  # Prints: lt | eq | gt | legacy
  local inst="$1"
  local tgt="$2"
  if [[ "$inst" == *"legacy"* ]]; then
    echo "legacy"
    return 0
  fi
  inst="${inst#v}"
  tgt="${tgt#v}"
  if [ "$inst" = "$tgt" ]; then
    echo "eq"
    return 0
  fi
  if command -v dpkg >/dev/null 2>&1; then
    if dpkg --compare-versions "$inst" lt "$tgt"; then
      echo "lt"
    elif dpkg --compare-versions "$inst" gt "$tgt"; then
      echo "gt"
    else
      echo "eq"
    fi
    return 0
  fi
  local first
  first="$(printf '%s\n%s\n' "$inst" "$tgt" | sort -V | head -n1)"
  if [ "$first" = "$inst" ]; then
    echo "lt"
  else
    echo "gt"
  fi
}

INSTALLED_METHOD="none"
INSTALLED_VERSION=""
INSTALLED_PKG_NAME=""
FOUND_MANUAL_PATHS=()

detect_existing() {
  INSTALLED_METHOD="none"
  INSTALLED_VERSION=""
  INSTALLED_PKG_NAME=""
  FOUND_MANUAL_PATHS=()

  # 1. Check package managers first
  if command -v dpkg-query >/dev/null 2>&1; then
    local dpkg_info
    dpkg_info="$(dpkg-query -W -f='${Status}\t${Version}\n' mozzo-navigator 2>/dev/null || true)"
    if [[ "$dpkg_info" == *"install ok installed"* ]]; then
      INSTALLED_METHOD="deb"
      INSTALLED_PKG_NAME="mozzo-navigator"
      INSTALLED_VERSION="${dpkg_info#*$'\t'}"
    fi
  fi

  if [ "$INSTALLED_METHOD" = "none" ] && command -v rpm >/dev/null 2>&1; then
    local rpm_ver
    rpm_ver="$(rpm -q --qf '%{VERSION}\n' mozzo-navigator 2>/dev/null || true)"
    if [ -n "$rpm_ver" ] && [[ "$rpm_ver" != *"not installed"* ]]; then
      INSTALLED_METHOD="rpm"
      INSTALLED_PKG_NAME="mozzo-navigator"
      INSTALLED_VERSION="$rpm_ver"
    fi
  fi

  if [ "$INSTALLED_METHOD" = "none" ] && command -v pacman >/dev/null 2>&1; then
    for pkg in mozzo-navigator mozzo-navigator-git; do
      local pac_line
      pac_line="$(pacman -Q "$pkg" 2>/dev/null || true)"
      if [ -n "$pac_line" ]; then
        INSTALLED_METHOD="arch"
        INSTALLED_PKG_NAME="$pkg"
        INSTALLED_VERSION="${pac_line#* }"
        INSTALLED_VERSION="${INSTALLED_VERSION%%-*}"
        break
      fi
    done
  fi

  # 2. Check manual / stray installations
  for candidate in /usr/local/share/mozzo-navigator/mozzo_navigator.py /usr/share/mozzo-navigator/mozzo_navigator.py; do
    if [ -f "$candidate" ]; then
      if [ "$INSTALLED_METHOD" = "none" ] || [[ "$candidate" == /usr/local/* ]]; then
        FOUND_MANUAL_PATHS+=("$candidate")
        if [ -z "$INSTALLED_VERSION" ]; then
          INSTALLED_VERSION="$(extract_py_version "$candidate")"
        fi
        if [ "$INSTALLED_METHOD" = "none" ]; then
          if [[ "$candidate" == /usr/local/* ]]; then
            INSTALLED_METHOD="manual-local"
          else
            INSTALLED_METHOD="manual-usr"
          fi
        fi
      fi
    fi
  done

  if [ -f /usr/local/bin/mozzo-navigator ] && grep -q 'mozzo_navigator\.py' /usr/local/bin/mozzo-navigator 2>/dev/null; then
    FOUND_MANUAL_PATHS+=("/usr/local/bin/mozzo-navigator")
    if [ "$INSTALLED_METHOD" = "none" ]; then
      INSTALLED_METHOD="manual-local"
      INSTALLED_VERSION="1.0.x-legacy"
    fi
  fi

  if [ "$INSTALLED_METHOD" = "none" ] && [ -f /usr/bin/mozzo-navigator ]; then
    FOUND_MANUAL_PATHS+=("/usr/bin/mozzo-navigator")
    INSTALLED_METHOD="manual-usr"
    INSTALLED_VERSION="${INSTALLED_VERSION:-1.0.x-legacy}"
  fi
}

confirm_action() {
  local prompt="$1"
  if [ "$AUTO_YES" -eq 1 ]; then
    return 0
  fi
  if [ ! -t 0 ]; then
    return 0
  fi
  local reply=""
  read -r -p "$prompt [Y/n] " reply
  case "${reply:-Y}" in
    [Yy]|[Yy][Ee][Ss]|"") return 0 ;;
    *) return 1 ;;
  esac
}

cleanup_manual_paths() {
  run_root rm -rf /usr/share/mozzo-navigator/__pycache__ || true
  if [ -f /usr/local/bin/mozzo-navigator ] && grep -q 'mozzo_navigator\.py' /usr/local/bin/mozzo-navigator 2>/dev/null; then
    echo "Removing previous manual launcher /usr/local/bin/mozzo-navigator..."
    run_root rm -f /usr/local/bin/mozzo-navigator
  fi
  if [ -d /usr/local/share/mozzo-navigator ]; then
    echo "Removing previous manual files in /usr/local/share/mozzo-navigator..."
    run_root rm -rf /usr/local/share/mozzo-navigator
  fi
}

detect_existing

echo "=== Mozzo Navigator Installer (v$TARGET_VERSION) ==="
case "$INSTALLED_METHOD" in
  none)
    echo "Installed version : none (fresh installation)"
    ;;
  deb)
    echo "Installed version : v$INSTALLED_VERSION (Debian/APT package: $INSTALLED_PKG_NAME)"
    ;;
  rpm)
    echo "Installed version : v$INSTALLED_VERSION (RPM package: $INSTALLED_PKG_NAME)"
    ;;
  arch)
    echo "Installed version : v$INSTALLED_VERSION (Arch pacman package: $INSTALLED_PKG_NAME)"
    ;;
  manual-local)
    echo "Installed version : v$INSTALLED_VERSION (manual installation in /usr/local)"
    ;;
  manual-usr)
    echo "Installed version : v$INSTALLED_VERSION (manual installation in /usr)"
    ;;
esac

if [ "${#FOUND_MANUAL_PATHS[@]}" -gt 0 ] && [[ "$INSTALLED_METHOD" =~ ^(deb|rpm|arch)$ ]]; then
  echo "Shadowing files   : ${FOUND_MANUAL_PATHS[*]} (will be cleaned during upgrade)"
fi

if [ "$CHECK_ONLY" -eq 1 ]; then
  exit 0
fi

if [ "$UNINSTALL" -eq 1 ]; then
  if [ "$INSTALLED_METHOD" = "none" ]; then
    echo "Mozzo Navigator is not currently installed."
    exit 0
  fi
  confirm_action "Uninstall Mozzo Navigator (bookmarks/settings in ~/.local/share/mozzo-navigator will be kept)?" || exit 0
  case "$INSTALLED_METHOD" in
    deb) run_root apt-get remove -y mozzo-navigator || run_root dpkg -r mozzo-navigator ;;
    rpm) run_root dnf remove -y mozzo-navigator || run_root rpm -e mozzo-navigator ;;
    arch) run_root pacman -Rs --noconfirm "$INSTALLED_PKG_NAME" ;;
  esac
  cleanup_manual_paths
  run_root rm -rf /usr/share/mozzo-navigator /usr/bin/mozzo-navigator /usr/share/applications/mozzo-navigator.desktop /usr/share/icons/hicolor/scalable/apps/mozzo-navigator.svg
  if command -v update-desktop-database >/dev/null 2>&1; then
    run_root update-desktop-database -q /usr/share/applications || true
  fi
  echo "Mozzo Navigator uninstalled. User data in ~/.local/share/mozzo-navigator/ was preserved."
  exit 0
fi

if [ "$INSTALLED_METHOD" != "none" ]; then
  CMP="$(compare_versions "$INSTALLED_VERSION" "$TARGET_VERSION")"
  case "$CMP" in
    legacy|lt)
      echo "Action            : Upgrade v$INSTALLED_VERSION -> v$TARGET_VERSION"
      echo "User data         : ~/.local/share/mozzo-navigator/ (bookmarks, cookies, settings) will be preserved."
      confirm_action "Previous version detected. Upgrade to v$TARGET_VERSION now?" || exit 0
      ;;
    eq)
      echo "Action            : v$TARGET_VERSION is already installed (reinstall / refresh)"
      confirm_action "Reinstall / repair Mozzo Navigator v$TARGET_VERSION?" || exit 0
      ;;
    gt)
      echo "Action            : Installed version (v$INSTALLED_VERSION) is newer than repo (v$TARGET_VERSION)"
      confirm_action "Proceed anyway and install v$TARGET_VERSION?" || exit 0
      ;;
  esac
else
  echo "Action            : Fresh install v$TARGET_VERSION"
  confirm_action "Install Mozzo Navigator v$TARGET_VERSION?" || exit 0
fi

# Perform distro-appropriate installation/upgrade
if command -v apt-get >/dev/null 2>&1 && command -v dpkg-deb >/dev/null 2>&1; then
  cleanup_manual_paths
  chmod +x "$REPO_ROOT/packaging/debian/build-deb.sh"
  "$REPO_ROOT/packaging/debian/build-deb.sh" "$TARGET_VERSION"
  DEB_FILE="$REPO_ROOT/packaging/debian/mozzo-navigator_${TARGET_VERSION}_all.deb"
  if ! dpkg -s python3-gi gir1.2-gtk-3.0 >/dev/null 2>&1; then
    run_root apt-get update || true
  fi
  if ! run_root apt-get install -y --reinstall "$DEB_FILE"; then
    run_root dpkg -i "$DEB_FILE" || true
    run_root apt-get install -f -y
  fi
  rm -rf "$REPO_ROOT/packaging/debian/build" "$DEB_FILE"
elif command -v dnf >/dev/null 2>&1 && command -v rpmbuild >/dev/null 2>&1; then
  cleanup_manual_paths
  RPM_TOP="$(mktemp -d)"
  mkdir -p "$RPM_TOP"/{RPMS,SRPMS,BUILD,SOURCES,SPECS}
  cp -r "$APP_SRC_DIR" "$RPM_TOP/SOURCES/"
  if [ -f "$REPO_ROOT/LICENSE" ]; then
    cp "$REPO_ROOT/LICENSE" "$RPM_TOP/SOURCES/"
  fi
  rpmbuild -bb "$REPO_ROOT/packaging/fedora/mozzo-navigator.spec" \
    --define "_topdir $RPM_TOP" \
    --define "_sourcedir $RPM_TOP/SOURCES" \
    --define "_version $TARGET_VERSION"
  RPM_FILE="$(find "$RPM_TOP/RPMS" -name 'mozzo-navigator-*.rpm' | head -n1)"
  run_root dnf install -y "$RPM_FILE" || run_root rpm -Uvh --replacepkgs "$RPM_FILE"
  rm -rf "$RPM_TOP"
elif command -v pacman >/dev/null 2>&1 && command -v makepkg >/dev/null 2>&1 && [ "${EUID:-$(id -u)}" -ne 0 ]; then
  cleanup_manual_paths
  (
    cd "$REPO_ROOT/packaging/arch"
    if [ "$AUTO_YES" -eq 1 ]; then
      makepkg -p PKGBUILD.local -si --noconfirm
    else
      makepkg -p PKGBUILD.local -si
    fi
  )
else
  # Generic / Fedora (no rpmbuild) / Alpine / Root fallback install
  if [ "$INSTALLED_METHOD" = "rpm" ]; then
    run_root dnf remove -y mozzo-navigator || run_root rpm -e mozzo-navigator || true
  fi
  if command -v dnf >/dev/null 2>&1; then
    run_root dnf install -y python3 python3-gobject gtk3 webkit2gtk4.1
  elif command -v apk >/dev/null 2>&1; then
    run_root apk add python3 py3-gobject3 gtk+3.0 webkit2gtk-4.1
  elif command -v pacman >/dev/null 2>&1; then
    run_root pacman -S --needed --noconfirm python python-gobject gtk3 webkit2gtk-4.1
  elif command -v apt-get >/dev/null 2>&1; then
    run_root apt-get update
    run_root apt-get install -y python3 python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1 || \
      run_root apt-get install -y python3 python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.0
  fi

  cleanup_manual_paths
  run_root install -d /usr/share/mozzo-navigator /usr/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps
  run_root install -m 755 "$APP_SRC_DIR/mozzo_navigator.py" /usr/share/mozzo-navigator/mozzo_navigator.py
  run_root install -m 644 "$APP_SRC_DIR/navigator_90s.css" /usr/share/mozzo-navigator/navigator_90s.css
  run_root install -m 644 "$APP_SRC_DIR/filters.json" /usr/share/mozzo-navigator/filters.json
  run_root install -m 644 "$APP_SRC_DIR/mozzo-icon.svg" /usr/share/mozzo-navigator/mozzo-icon.svg

  TMP_LAUNCHER="$(mktemp)"
  cat <<'EOF' > "$TMP_LAUNCHER"
#!/bin/sh
exec python3 /usr/share/mozzo-navigator/mozzo_navigator.py "$@"
EOF
  run_root install -m 755 "$TMP_LAUNCHER" /usr/bin/mozzo-navigator
  rm -f "$TMP_LAUNCHER"

  run_root install -m 644 "$APP_SRC_DIR/mozzo-navigator.desktop" /usr/share/applications/mozzo-navigator.desktop
  run_root install -m 644 "$APP_SRC_DIR/mozzo-icon.svg" /usr/share/icons/hicolor/scalable/apps/mozzo-navigator.svg
  if command -v update-desktop-database >/dev/null 2>&1; then
    run_root update-desktop-database -q /usr/share/applications || true
  fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    run_root gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
  fi
fi

echo ""
if command -v mozzo-navigator >/dev/null 2>&1; then
  mozzo-navigator --version || true
fi
echo "Done! Mozzo Navigator v$TARGET_VERSION is ready."
