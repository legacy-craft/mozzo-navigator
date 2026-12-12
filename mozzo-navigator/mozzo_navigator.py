#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Mozzo Navigator — Lightweight Python + GTK3 + WebKit2GTK Linux Browser."""

from __future__ import annotations

import base64
import ctypes
import gc
import html
import json
import os
import platform
import shutil
import sys
import urllib.parse
from html.parser import HTMLParser
from pathlib import Path

APP_VERSION = "1.1"
APP_DIR = Path(__file__).resolve().parent
DATA_DIR = Path.home() / ".local" / "share" / "mozzo-navigator"
CSS_FILE = APP_DIR / "navigator_90s.css"
FILTERS_FILE = APP_DIR / "filters.json"
ICON_FILE = APP_DIR / "mozzo-icon.svg"
BOOKMARKS_FILE = DATA_DIR / "bookmarks.html"
LEGACY_BOOKMARKS_JSON = DATA_DIR / "bookmarks.json"
PERSONAL_TOOLBAR_FOLDER = "Personal Toolbar Folder"
SETTINGS_FILE = DATA_DIR / "settings.json"


def _load_settings_dict() -> dict[str, str]:
    if SETTINGS_FILE.exists():
        try:
            raw = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                return {str(k): str(v) for k, v in raw.items()}
        except Exception:
            pass
    return {}


def _save_settings_dict(updates: dict[str, str]) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(DATA_DIR, 0o700)
        except OSError:
            pass
        merged = _load_settings_dict()
        merged.update(updates)
        SETTINGS_FILE.write_text(json.dumps(merged, indent=2), encoding="utf-8")
    except OSError:
        pass


def _read_text_safe(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def _configure_legacy_runtime() -> tuple[bool, str]:
    """Detect legacy PCs / GPUs / OSes BEFORE importing WebKit2 so compositing/DMABuf disable automatically."""
    saved = _load_settings_dict()
    pref = saved.get("legacy_gpu_mode", "").strip().lower()

    if pref in ("1", "true", "yes"):
        os.environ.setdefault("WEBKIT_DISABLE_COMPOSITING_MODE", "1")
        os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")
        return True, "Manual setting (View menu)"

    if pref in ("0", "false", "no"):
        return os.environ.get("WEBKIT_DISABLE_COMPOSITING_MODE") == "1", "Hardware On-Demand (User override)"

    arch = platform.machine().lower()
    is_32bit_x86 = arch in ("i386", "i486", "i586", "i686")

    cpuinfo = _read_text_safe(Path("/proc/cpuinfo"))
    cpu_flags: set[str] = set()
    for line in cpuinfo.splitlines():
        if line.startswith("flags"):
            _, _, val = line.partition(":")
            cpu_flags = set(val.split())
            break
    is_old_x86_64 = (
        arch == "x86_64"
        and bool(cpu_flags)
        and ("ssse3" not in cpu_flags)
        and ("sse4_1" not in cpu_flags)
        and ("avx" not in cpu_flags)
    )

    mem_mb = 0
    for line in _read_text_safe(Path("/proc/meminfo")).splitlines():
        if line.startswith("MemTotal:"):
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                mem_mb = int(parts[1]) // 1024
            break
    is_low_ram = 0 < mem_mb <= 1280

    os_release = _read_text_safe(Path("/etc/os-release")).lower()
    is_antix = Path("/etc/antix-version").exists() or ("antix" in os_release)
    proc_ver = _read_text_safe(Path("/proc/version")).lower()
    is_wsl = "microsoft" in proc_ver and (
        bool(os.environ.get("WSL_DISTRO_NAME"))
        or bool(os.environ.get("WAYLAND_DISPLAY"))
        or Path("/mnt/wslg").exists()
    )
    has_render_node = any(Path("/dev/dri").glob("renderD*")) if Path("/dev/dri").exists() else False

    reasons: list[str] = []
    if not is_wsl:
        if is_32bit_x86:
            reasons.append(f"32-bit {arch}")
        if is_old_x86_64:
            reasons.append("pre-SSSE3 x86_64 CPU")
        if is_low_ram:
            reasons.append(f"{mem_mb} MB RAM")
        if is_antix and (mem_mb == 0 or mem_mb <= 2100):
            reasons.append("antiX low-RAM")
        if not has_render_node:
            reasons.append("no DRI render node")

    if reasons:
        os.environ.setdefault("WEBKIT_DISABLE_COMPOSITING_MODE", "1")
        os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")
        return True, f"Auto ({', '.join(reasons)})"

    if is_wsl:
        os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")
        return os.environ.get("WEBKIT_DISABLE_COMPOSITING_MODE") == "1", "WSLg DMA-BUF off"

    return os.environ.get("WEBKIT_DISABLE_COMPOSITING_MODE") == "1", "Hardware On-Demand"


def _can_use_webkit_sandbox() -> tuple[bool, str]:
    if os.environ.get("MOZZO_NO_SANDBOX") == "1":
        return False, "MOZZO_NO_SANDBOX=1"
    userns_clone = _read_text_safe(Path("/proc/sys/kernel/unprivileged_userns_clone")).strip()
    if userns_clone == "0":
        return False, "unprivileged_userns_clone=0"
    max_userns = _read_text_safe(Path("/proc/sys/user/max_user_namespaces")).strip()
    if max_userns == "0":
        return False, "max_user_namespaces=0"
    if shutil.which("bwrap") is None or shutil.which("xdg-dbus-proxy") is None:
        return False, "bwrap/xdg-dbus-proxy missing"
    return True, "Enabled"


if __name__ == "__main__" and any(arg in ("--version", "-V") for arg in sys.argv[1:]):
    print(f"Mozzo Navigator {APP_VERSION}")
    sys.exit(0)

LEGACY_GPU_AUTO_DISABLED, LEGACY_GPU_REASON = _configure_legacy_runtime()

try:
    import gi

    gi.require_version("Gtk", "3.0")
    gi.require_version("Gdk", "3.0")
    for _wk_ver in ("4.5", "4.4", "4.3", "4.2", "4.1", "4.0"):
        try:
            gi.require_version("WebKit2", _wk_ver)
            break
        except ValueError:
            continue
    else:
        gi.require_version("WebKit2", "4.1")
    from gi.repository import Gdk, GdkPixbuf, Gio, GLib, Gtk, Pango, WebKit2
except (ImportError, ValueError) as exc:
    sys.stderr.write(
        "Missing GTK3 / WebKit2GTK system dependencies.\n"
        f"Detail: {exc}\n\n"
        "Install once via your Linux package manager:\n"
        "  Debian/Ubuntu/antiX/MX: sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1\n"
        "  Fedora:                 sudo dnf install python3-gobject gtk3 webkit2gtk4.1\n"
        "  Arch/Manjaro:           sudo pacman -S python-gobject gtk3 webkit2gtk-4.1\n"
        "  Alpine:                 doas apk add py3-gobject3 gtk+3.0 webkit2gtk-4.1\n"
    )
    sys.exit(1)


def _verify_webkit_runtime() -> None:
    """Eagerly touch core WebKit2 GTypes and diagnose broken shared-library links (e.g. Arch partial upgrades)."""
    try:
        for cls_name in ("WebContext", "WebView", "Settings", "UserContentManager"):
            getattr(WebKit2, cls_name)
        ctx = WebKit2.WebContext.get_default()
        if ctx is None:
            raise RuntimeError("WebKit2.WebContext.get_default() returned None")
    except Exception as exc:
        dl_detail = ""
        for so_name in ("libwebkit2gtk-4.1.so.0", "libwebkit2gtk-4.0.so.0"):
            try:
                ctypes.CDLL(so_name)
                break
            except OSError as so_exc:
                dl_detail = f"{so_name}: {so_exc}"
        sys.stderr.write(
            "Failed to initialize native WebKit2GTK shared library.\n"
            f"Detail: {exc}\n"
            + (f"Shared library check: {dl_detail}\n" if dl_detail else "")
            + "\nOn Arch Linux, ensure a full system sync & WebKit2GTK runtime match:\n"
            "  sudo pacman -Syu python-gobject gtk3 webkit2gtk-4.1\n"
        )
        sys.exit(1)



UA_SAFARI_WEBKIT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.0 Safari/605.1.15"
)
UA_FIREFOX_LINUX = (
    "Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0"
)

DEFAULT_BOOKMARK_FOLDERS: list[str] = [
    PERSONAL_TOOLBAR_FOLDER,
    "Search",
    "Business and Finance",
    "Computers and Internet",
    "Directories",
    "Entertainment and Lifestyle",
    "News and Sports",
    "Shopping and Classifieds",
    "Travel and Leisure",
    "Time Capsule",
    "Time Capsule/90s Portals & Hosts",
    "Time Capsule/University Birthplaces",
    "Personal Bookmarks",
]

DEFAULT_BOOKMARKS: list[tuple[str, str, str]] = [
    # Personal Toolbar Folder (shown on the 3rd bar; alphabetical)
    ("About Mozzo", "about:mozzo", PERSONAL_TOOLBAR_FOLDER),
    ("ChatGPT", "https://chatgpt.com/", PERSONAL_TOOLBAR_FOLDER),
    ("Duck.ai", "https://duck.ai/", PERSONAL_TOOLBAR_FOLDER),
    ("DuckDuckGo Lite", "https://lite.duckduckgo.com/lite/", PERSONAL_TOOLBAR_FOLDER),
    ("Google AI", "https://www.google.com/ai", PERSONAL_TOOLBAR_FOLDER),
    ("Perplexity", "https://www.perplexity.ai/", PERSONAL_TOOLBAR_FOLDER),
    ("RAM & Traffic", "about:memory", PERSONAL_TOOLBAR_FOLDER),
    # Search
    ("DuckDuckGo Lite", "https://lite.duckduckgo.com/lite/", "Search"),
    ("Ecosia (EU)", "https://www.ecosia.org/", "Search"),
    ("FrogFind (Retro HTML)", "http://frogfind.com/", "Search"),
    ("Qwant (EU)", "https://www.qwant.com/", "Search"),
    ("Startpage (EU)", "https://www.startpage.com/", "Search"),
    ("Wiby (Classic Web)", "http://wiby.me/", "Search"),
    # Computers and Internet
    ("Archive.org Software", "https://archive.org/details/software", "Computers and Internet"),
    ("Debian", "https://www.debian.org/", "Computers and Internet"),
    ("DistroWatch", "https://distrowatch.com/", "Computers and Internet"),
    ("F-Droid (FOSS Apps)", "https://f-droid.org/", "Computers and Internet"),
    ("Kernel.org", "https://www.kernel.org/", "Computers and Internet"),
    ("Mozzo Navigator (GitHub)", "https://github.com/legacy-craft/mozzo-navigator", "Computers and Internet"),
    # Directories (Free Knowledge & Maps)
    ("Internet Archive", "https://archive.org/", "Directories"),
    ("OpenStreetMap", "https://www.openstreetmap.org/", "Directories"),
    ("Project Gutenberg", "https://www.gutenberg.org/", "Directories"),
    ("Wikipedia", "https://en.wikipedia.org/", "Directories"),
    ("Wiktionary", "https://en.wiktionary.org/", "Directories"),
    # Entertainment and Lifestyle
    ("Free Music Archive", "https://freemusicarchive.org/", "Entertainment and Lifestyle"),
    ("LibriVox (Free Audiobooks)", "https://librivox.org/", "Entertainment and Lifestyle"),
    ("Standard Ebooks", "https://standardebooks.org/", "Entertainment and Lifestyle"),
    # News and Sports
    ("68k News (Retro HTML)", "http://68k.news/", "News and Sports"),
    ("LWN.net (Linux News)", "https://lwn.net/", "News and Sports"),
    ("Wikinews", "https://en.wikinews.org/", "News and Sports"),
    # Travel and Leisure
    ("OpenTopoMap", "https://opentopomap.org/", "Travel and Leisure"),
    ("Wikivoyage (Free Guides)", "https://en.wikivoyage.org/", "Travel and Leisure"),
    # Time Capsule -> 90s Portals & Hosts
    ("AltaVista (1997)", "https://web.archive.org/web/199706id_/http://altavista.digital.com/", "Time Capsule/90s Portals & Hosts"),
    ("Excite (1996)", "https://web.archive.org/web/199610id_/http://www.excite.com/", "Time Capsule/90s Portals & Hosts"),
    ("GeoCities (1996)", "https://web.archive.org/web/199610id_/http://www.geocities.com/", "Time Capsule/90s Portals & Hosts"),
    ("Infoseek (1996)", "https://web.archive.org/web/199605id_/http://www.infoseek.com/", "Time Capsule/90s Portals & Hosts"),
    ("Lycos (1996)", "https://web.archive.org/web/199610id_/http://www.lycos.com/", "Time Capsule/90s Portals & Hosts"),
    ("Prodigy (1996)", "https://web.archive.org/web/199610id_/http://www.prodigy.com/", "Time Capsule/90s Portals & Hosts"),
    ("Tripod (1996)", "https://web.archive.org/web/199610id_/http://www.tripod.com/", "Time Capsule/90s Portals & Hosts"),
    ("Yahoo! (Jun 1997)", "https://web.archive.org/web/199706id_/http://www.yahoo.com/", "Time Capsule/90s Portals & Hosts"),
    # Time Capsule -> University Birthplaces
    ("Google! BackRub — Stanford (1997)", "https://web.archive.org/web/199712id_/http://backrub.stanford.edu/", "Time Capsule/University Birthplaces"),
    ("Google! Beta — Stanford (1998)", "https://web.archive.org/web/199811id_/http://google.stanford.edu/", "Time Capsule/University Birthplaces"),
    ("MIT AI Lab (1996)", "https://web.archive.org/web/199612id_/http://www.ai.mit.edu/", "Time Capsule/University Birthplaces"),
    ("NCSA Mosaic — UIUC (1996)", "https://web.archive.org/web/199611id_/http://www.ncsa.uiuc.edu/", "Time Capsule/University Birthplaces"),
    ("Stanford Database Group (1997)", "https://web.archive.org/web/199706id_/http://www-db.stanford.edu/", "Time Capsule/University Birthplaces"),
    ("SunSITE UNC (1997)", "https://web.archive.org/web/199706id_/http://sunsite.unc.edu/", "Time Capsule/University Birthplaces"),
    ("UC Berkeley CS (1997)", "https://web.archive.org/web/199706id_/http://www.cs.berkeley.edu/", "Time Capsule/University Birthplaces"),
    # Time Capsule (Easter Egg core milestones)
    ("CERN — First Website (HTTP)", "http://info.cern.ch/", "Time Capsule"),
    ("Debian GNU/Linux (Jun 1997)", "https://web.archive.org/web/199706id_/http://www.debian.org/", "Time Capsule"),
    ("Linux.org (1997)", "https://web.archive.org/web/199706id_/http://www.linux.org/", "Time Capsule"),
    ("NASA (Jun 1997)", "https://web.archive.org/web/199706id_/http://www.nasa.gov/", "Time Capsule"),
    ("Netscape Communicator 4 (1997)", "https://web.archive.org/web/199706id_/http://home.netscape.com/flash2/comprod/products/communicator/index.html", "Time Capsule"),
    ("Netscape Home (Jun 1998)", "https://web.archive.org/web/199806id_/http://home.netscape.com/", "Time Capsule"),
    ("Wikipedia (May 2001)", "https://web.archive.org/web/200105id_/http://www.wikipedia.com/", "Time Capsule"),
]

DEFAULT_SEARCH_ENGINE_KEY = "duckduckgo_lite"
SEARCH_ENGINES: dict[str, tuple[str, str, str]] = {
    "duckduckgo_lite": (
        "DuckDuckGo Lite",
        "https://lite.duckduckgo.com/lite/",
        "https://lite.duckduckgo.com/lite/?q={query}",
    ),
    "qwant": (
        "Qwant (EU)",
        "https://www.qwant.com/",
        "https://www.qwant.com/?q={query}",
    ),
    "ecosia": (
        "Ecosia (EU)",
        "https://www.ecosia.org/",
        "https://www.ecosia.org/search?q={query}",
    ),
    "startpage": (
        "Startpage (EU)",
        "https://www.startpage.com/",
        "https://www.startpage.com/sp/search?query={query}",
    ),
    "google": (
        "Google",
        "https://www.google.com/",
        "https://www.google.com/search?q={query}",
    ),
}

RETRO_ICON_SVGS: dict[str, bytes] = {
    "Back": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<path d="M13 5L4 13l9 8v-5h9v-6h-9V5z" fill="#707070" opacity="0.55"/>'
        b'<path d="M12 4L3 12l9 8v-5h9V9h-9V4z" fill="#2eb852" stroke="#12381c" stroke-width="1.3" stroke-linejoin="miter"/>'
        b'<path d="M11 6.2L5 12h6V6.2z" fill="#92f7aa"/>'
        b'<path d="M11.5 9.8H20v2h-8.5z" fill="#6ae088"/>'
        b'<path d="M5.2 12L11 17.6V12H5.2z" fill="#1b7834"/>'
        b"</svg>"
    ),
    "Forward": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<path d="M13 5l9 8-9 8v-5H4v-6h9V5z" fill="#707070" opacity="0.55"/>'
        b'<path d="M12 4l9 8-9 8v-5H3V9h9V4z" fill="#2eb852" stroke="#12381c" stroke-width="1.3" stroke-linejoin="miter"/>'
        b'<path d="M13 6.2L19 12h-6V6.2z" fill="#92f7aa"/>'
        b'<path d="M4 9.8h8.5v2H4z" fill="#6ae088"/>'
        b'<path d="M18.8 12L13 17.6V12h5.8z" fill="#1b7834"/>'
        b"</svg>"
    ),
    "Reload": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<path d="M5.5 3.5h8.5l4 4v13h-12.5v-17z" fill="#ffffff" stroke="#404040" stroke-width="1.2"/>'
        b'<path d="M14 3.5v4h4" fill="#d8d8d8" stroke="#404040" stroke-width="1"/>'
        b'<path d="M7.5 10h5M7.5 13h4" stroke="#90a8c8" stroke-width="1.1"/>'
        b'<path d="M18.2 14.2a4.8 4.8 0 1 1-1.6-3.9" fill="none" stroke="#1a2268" stroke-width="3.4" stroke-linecap="round"/>'
        b'<path d="M18.2 14.2a4.8 4.8 0 1 1-1.6-3.9" fill="none" stroke="#4452cc" stroke-width="2.0" stroke-linecap="round"/>'
        b'<path d="M18.8 7.5l-.4 4.3-4.2-.9 4.6-3.4z" fill="#4452cc" stroke="#1a2268" stroke-width="0.9"/>'
        b"</svg>"
    ),
    "Home": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<rect x="15.5" y="4.5" width="2.8" height="5" fill="#a84c38" stroke="#381810" stroke-width="1"/>'
        b'<rect x="5" y="12" width="14" height="8.5" fill="#d2daf6" stroke="#2c3558" stroke-width="1.2"/>'
        b'<path d="M2 12.2L12 3.2l10 9H2z" fill="#4c5e9e" stroke="#1e284d" stroke-width="1.2"/>'
        b'<path d="M12 4.4L4.4 11.4h15.2L12 4.4z" fill="#6d82c8"/>'
        b'<rect x="7" y="13.8" width="4" height="3.6" fill="#ffe066" stroke="#3c4258" stroke-width="0.9"/>'
        b'<rect x="13" y="14" width="3.5" height="6.5" fill="#80583a" stroke="#302010" stroke-width="0.9"/>'
        b'<rect x="2" y="20" width="20" height="2.4" fill="#349648" stroke="#1d5c2a" stroke-width="0.6"/>'
        b"</svg>"
    ),
    "Search": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<circle cx="8.8" cy="9.5" r="5.5" fill="#ffe14d"/>'
        b'<path d="M8.8 1.5v2.2M8.8 15.2v2.2M1.2 9.5h2.2M14.2 9.5h2.2M3.2 4l1.8 1.8M12.5 13.2l1.8 1.8M3.2 15l1.8-1.8" stroke="#d99400" stroke-width="1.4" stroke-linecap="round"/>'
        b'<circle cx="11.5" cy="11.2" r="5.1" fill="#cce9ff" stroke="#1d3c7a" stroke-width="1.8"/>'
        b'<path d="M9 9.5a2.8 2.8 0 0 1 2.8-2.3" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>'
        b'<path d="M15.4 15.2l5.4 5.4" stroke="#382410" stroke-width="3.2" stroke-linecap="round"/>'
        b'<path d="M15.4 15.2l5.4 5.4" stroke="#9e6d38" stroke-width="1.6" stroke-linecap="round"/>'
        b"</svg>"
    ),
    "Mozzo": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<rect x="2.5" y="2.8" width="19" height="14.5" rx="1" fill="#dcd8cc" stroke="#404040" stroke-width="1.2"/>'
        b'<path d="M3.5 3.8h17" stroke="#ffffff" stroke-width="0.9"/>'
        b'<rect x="4.5" y="4.8" width="15" height="10.5" fill="#093B42" stroke="#1d2830" stroke-width="0.9"/>'
        b'<path d="M12 6v6.5M12.4 6.5l4 5h-4z" fill="#ffffff" stroke="#ffffff" stroke-width="0.5"/>'
        b'<path d="M11.6 7.4L8.2 11.5h3.4z" fill="#7dd3fc"/>'
        b'<path d="M6.8 12.6h10.4l-1.4 1.6H8.2z" fill="#f8fafc"/>'
        b'<rect x="8.5" y="17.3" width="7" height="2" fill="#b4b0a4" stroke="#404040" stroke-width="1"/>'
        b'<rect x="5" y="19.3" width="14" height="2.2" fill="#9a968a" stroke="#404040" stroke-width="0.9"/>'
        b"</svg>"
    ),
    "Print": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<rect x="6" y="2.8" width="12" height="7" fill="#ffffff" stroke="#404040" stroke-width="1.2"/>'
        b'<path d="M8 5.2h8M8 7.2h5.5" stroke="#486ca8" stroke-width="1.1"/>'
        b'<rect x="2.5" y="9.5" width="19" height="8.5" rx="1" fill="#d8d4c8" stroke="#404040" stroke-width="1.2"/>'
        b'<path d="M3.5 10.5h17" stroke="#ffffff" stroke-width="0.8"/>'
        b'<rect x="4.5" y="11.5" width="15" height="2" fill="#888478"/>'
        b'<rect x="6" y="15.2" width="12" height="5.5" fill="#ffffff" stroke="#404040" stroke-width="1.1"/>'
        b'<circle cx="17.8" cy="14.2" r="1.1" fill="#24a84a"/>'
        b"</svg>"
    ),
    "Security": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="#505868" stroke-width="2.6"/>'
        b'<path d="M8 9.8V7.6a4 4 0 0 1 8 0v2.2" fill="none" stroke="#b8c2d0" stroke-width="1"/>'
        b'<rect x="5" y="10" width="14" height="10.5" rx="0.8" fill="#f0c030" stroke="#5c4004" stroke-width="1.3"/>'
        b'<rect x="6.4" y="11.2" width="3.8" height="8" fill="#ffe880"/>'
        b'<rect x="5" y="13.8" width="14" height="2.6" fill="#2858a8"/>'
        b'<circle cx="12" cy="15.1" r="1.5" fill="#d02424" stroke="#480000" stroke-width="0.7"/>'
        b"</svg>"
    ),
    "Stop": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
        b'<path d="M8.5 3h7l5.5 5.5v7L15.5 21h-7L3 15.5v-7L8.5 3z" fill="#d42c2c" stroke="#4a0c0c" stroke-width="1.4"/>'
        b'<path d="M9 4.4h6l4.6 4.6v6L15 19.6H9L4.4 15V9L9 4.4z" fill="none" stroke="#ff8888" stroke-width="1.1"/>'
        b'<rect x="8.2" y="8.2" width="7.6" height="7.6" fill="#ffffff"/>'
        b"</svg>"
    ),
    "BookmarksFolder": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
        b'<path d="M1.5 4h4.4l1.3 1.4h7.3v8.4h-13z" fill="#6f7ee6" stroke="#232c6e" stroke-width="1"/>'
        b'<path d="M10.8 1.2L13.5 3.9 8.8 8.6 6.2 6z" fill="#0d8585" stroke="#043838" stroke-width="0.95"/>'
        b'<path d="M7 6.2l4-4 .9.9-4 4z" fill="#4ad4ce"/>'
        b'<path d="M1.5 6.2h10.8l2.2 7.6H3.2z" fill="#a2afff" stroke="#232c6e" stroke-width="1"/>'
        b"</svg>"
    ),
    "LocationPage": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
        b'<rect x="3" y="2.8" width="9.5" height="11.4" fill="#808080" opacity="0.5"/>'
        b'<path d="M2 1.8h7.2l2.3 2.3V13.3H2z" fill="#fffef0" stroke="#404058" stroke-width="1"/>'
        b'<path d="M9.2 1.8v2.3h2.3" fill="#dcdcc0" stroke="#404058" stroke-width="0.8"/>'
        b'<path d="M3.8 6.2h5M3.8 8.5h4.2M3.8 10.8h5" stroke="#7c98be" stroke-width="0.9"/>'
        b'<path d="M11.8 1.4L14.5 4.1 8.2 10.4 5.4 10.9 5.9 8.1z" fill="#0d8585" stroke="#043838" stroke-width="1"/>'
        b'<path d="M6.7 8.4L12 3.1l1 1-5.3 5.3z" fill="#4ad4ce"/>'
        b"</svg>"
    ),
    "Pen": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
        b'<path d="M11.8 3.6L14.2 6 7 13.2l-2-.4-.4-2z" fill="#808080" opacity="0.65"/>'
        b'<path d="M11.2 2L14 4.8 6.6 12.2 3.2 12.8 3.8 9.4z" fill="#0d8585" stroke="#043838" stroke-width="1" stroke-linejoin="miter"/>'
        b'<path d="M4.7 9.9L11.4 3.2l1.1 1.1-6.7 6.7z" fill="#4ad4ce"/>'
        b"</svg>"
    ),
    "Channel": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
        b'<rect x="2" y="3" width="12" height="10" rx="1" fill="#88a8d8" stroke="#284068" stroke-width="1.1"/>'
        b'<path d="M2 6h12" stroke="#284068" stroke-width="1"/>'
        b'<rect x="4" y="8" width="4" height="3" fill="#ffdf60" stroke="#504010" stroke-width="0.7"/>'
        b"</svg>"
    ),
    "GrippyV": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 24">'
        b'<rect x="0" y="0" width="10" height="24" fill="#c0c0c0"/>'
        b'<path d="M2 2h6L5 6z" fill="#1d2b53"/>'
        b'<rect x="2" y="8" width="1" height="1" fill="#ffffff"/><rect x="3" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="6" y="8" width="1" height="1" fill="#ffffff"/><rect x="7" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="2" y="12" width="1" height="1" fill="#ffffff"/><rect x="3" y="13" width="1" height="1" fill="#808080"/>'
        b'<rect x="6" y="12" width="1" height="1" fill="#ffffff"/><rect x="7" y="13" width="1" height="1" fill="#808080"/>'
        b'<rect x="2" y="16" width="1" height="1" fill="#ffffff"/><rect x="3" y="17" width="1" height="1" fill="#808080"/>'
        b'<rect x="6" y="16" width="1" height="1" fill="#ffffff"/><rect x="7" y="17" width="1" height="1" fill="#808080"/>'
        b'<rect x="2" y="20" width="1" height="1" fill="#ffffff"/><rect x="3" y="21" width="1" height="1" fill="#808080"/>'
        b'<rect x="6" y="20" width="1" height="1" fill="#ffffff"/><rect x="7" y="21" width="1" height="1" fill="#808080"/>'
        b"</svg>"
    ),
    "GrippyH": (
        b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 13">'
        b'<rect x="0" y="0" width="72" height="13" fill="#c0c0c0"/>'
        b'<path d="M3 3v7l4-3.5z" fill="#1d2b53"/>'
        b'<rect x="11" y="3" width="1" height="1" fill="#ffffff"/><rect x="12" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="11" y="8" width="1" height="1" fill="#ffffff"/><rect x="12" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="17" y="3" width="1" height="1" fill="#ffffff"/><rect x="18" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="17" y="8" width="1" height="1" fill="#ffffff"/><rect x="18" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="23" y="3" width="1" height="1" fill="#ffffff"/><rect x="24" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="23" y="8" width="1" height="1" fill="#ffffff"/><rect x="24" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="29" y="3" width="1" height="1" fill="#ffffff"/><rect x="30" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="29" y="8" width="1" height="1" fill="#ffffff"/><rect x="30" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="35" y="3" width="1" height="1" fill="#ffffff"/><rect x="36" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="35" y="8" width="1" height="1" fill="#ffffff"/><rect x="36" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="41" y="3" width="1" height="1" fill="#ffffff"/><rect x="42" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="41" y="8" width="1" height="1" fill="#ffffff"/><rect x="42" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="47" y="3" width="1" height="1" fill="#ffffff"/><rect x="48" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="47" y="8" width="1" height="1" fill="#ffffff"/><rect x="48" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="53" y="3" width="1" height="1" fill="#ffffff"/><rect x="54" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="53" y="8" width="1" height="1" fill="#ffffff"/><rect x="54" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="59" y="3" width="1" height="1" fill="#ffffff"/><rect x="60" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="59" y="8" width="1" height="1" fill="#ffffff"/><rect x="60" y="9" width="1" height="1" fill="#808080"/>'
        b'<rect x="65" y="3" width="1" height="1" fill="#ffffff"/><rect x="66" y="4" width="1" height="1" fill="#808080"/>'
        b'<rect x="65" y="8" width="1" height="1" fill="#ffffff"/><rect x="66" y="9" width="1" height="1" fill="#808080"/>'
        b"</svg>"
    ),
}


def _svg_to_pixbuf(svg_bytes: bytes, width: int = 22, height: int | None = None) -> GdkPixbuf.Pixbuf | None:
    try:
        loader = GdkPixbuf.PixbufLoader.new_with_type("svg")
        loader.set_size(width, height if height is not None else width)
        loader.write(svg_bytes)
        loader.close()
        return loader.get_pixbuf()
    except Exception:
        return None


class _BookmarkHTMLParser(HTMLParser):
    """Parser for Netscape / Firefox / Chromium bookmarks.html files (preserving Personal Toolbar Folder and empty folders)."""

    _TRANSPARENT_WRAPPERS = {
        "bookmarks",
        "bookmarks menu",
        "other bookmarks",
        "mozzo navigator bookmarks",
    }
    _TOOLBAR_ALIASES = {
        "personal toolbar",
        "personal toolbar folder",
        "bookmarks toolbar",
        "bookmarks bar",
    }

    def __init__(self, native_mode: bool = False) -> None:
        super().__init__(convert_charrefs=True)
        self.native_mode = native_mode
        self.items: list[tuple[str, str, str]] = []
        self.folders: list[str] = []
        self._in_a = False
        self._href = ""
        self._text_parts: list[str] = []
        self._in_h3 = False
        self._h3_parts: list[str] = []
        self._pending_folder = ""
        self._dl_stack: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t == "dl":
            pending = self._pending_folder.strip()
            self._pending_folder = ""
            has_active_parent = any(self._dl_stack)
            low = pending.lower()
            if not pending or (not has_active_parent and low in self._TRANSPARENT_WRAPPERS):
                self._dl_stack.append("")
            else:
                if not has_active_parent and low in self._TOOLBAR_ALIASES:
                    folder_name = PERSONAL_TOOLBAR_FOLDER
                else:
                    folder_name = pending.replace("/", " - ")
                self._dl_stack.append(folder_name)
                full_folder = "/".join(part for part in self._dl_stack if part)
                if full_folder and full_folder not in self.folders:
                    self.folders.append(full_folder)
        elif t == "h3":
            self._in_h3 = True
            self._h3_parts = []
        elif t == "a":
            attr_map = {k.lower(): (v or "") for k, v in attrs}
            href = attr_map.get("href", "").strip()
            if href.startswith(("http://", "https://", "about:", "file://")):
                self._in_a = True
                self._href = href
                self._text_parts = []

    def handle_data(self, data: str) -> None:
        if self._in_a:
            self._text_parts.append(data)
        elif self._in_h3:
            self._h3_parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "h3" and self._in_h3:
            self._pending_folder = " ".join("".join(self._h3_parts).split()).strip()
            self._in_h3 = False
            self._h3_parts = []
        elif t == "dl" and self._dl_stack:
            self._dl_stack.pop()
            self._pending_folder = ""
        elif t == "a" and self._in_a:
            title = " ".join("".join(self._text_parts).split()).strip()
            if not title:
                title = self._href
            folder = "/".join(part for part in self._dl_stack if part)
            self.items.append((title, self._href, folder))
            self._in_a = False
            self._href = ""
            self._text_parts = []


MODERN_GTK_CSS = b"""
.mozzo-menubar-row {
  border-bottom: 1px solid alpha(currentColor, 0.12);
}
.mozzo-bar {
  padding: 2px 6px;
  border-bottom: 1px solid alpha(currentColor, 0.12);
}
.mozzo-dock-row {
  padding: 2px 6px;
  border-bottom: 1px solid alpha(currentColor, 0.12);
}
.mozzo-toolbtn {
  background-image: none;
  background-color: transparent;
  border: 1px solid transparent;
  box-shadow: none;
  border-radius: 5px;
  padding: 3px 6px;
}
.mozzo-toolbtn:hover {
  background-color: alpha(currentColor, 0.10);
  border-color: alpha(currentColor, 0.14);
}
.mozzo-toolbtn:active {
  background-color: alpha(currentColor, 0.18);
}
.mozzo-grippy-v {
  background-image: none;
  background-color: transparent;
  border: none;
  box-shadow: none;
  border-radius: 4px;
  min-width: 12px;
  min-height: 20px;
  padding: 0 2px;
  margin-right: 2px;
  opacity: 0.55;
  font-size: 0.85em;
}
.mozzo-grippy-v:hover {
  opacity: 1.0;
  background-color: alpha(currentColor, 0.10);
}
.mozzo-grippy-h {
  background-image: none;
  background-color: alpha(currentColor, 0.05);
  border: 1px solid alpha(currentColor, 0.16);
  box-shadow: none;
  border-radius: 4px;
  min-height: 18px;
  padding: 1px 7px;
  font-size: 0.9em;
}
.mozzo-grippy-h:hover {
  background-color: alpha(currentColor, 0.12);
}
entry.mozzo-location {
  min-height: 26px;
  padding: 2px 8px;
  border-radius: 5px;
}
.mozzo-throbber {
  background-image: none;
  background-color: transparent;
  border: 1px solid transparent;
  box-shadow: none;
  border-radius: 6px;
  padding: 1px;
}
.mozzo-throbber:hover {
  background-color: alpha(currentColor, 0.08);
  border-color: alpha(currentColor, 0.14);
}
.mozzo-statusbar {
  padding: 3px 8px;
  border-top: 1px solid alpha(currentColor, 0.12);
  font-size: 0.92em;
}
.mozzo-status-panel {
  padding: 0 4px;
}
.mozzo-drop-active {
  background-color: alpha(#3584e4, 0.14);
  outline: 1px dashed #3584e4;
}
"""


class MozzoNavigatorWindow(Gtk.ApplicationWindow):
    def __init__(
        self,
        app: Gtk.Application,
        related_view: WebKit2.WebView | None = None,
        load_initial: bool = True,
        private_mode: bool = False,
    ):
        self.private_mode = private_mode
        super().__init__(
            application=app,
            title="[Private] Mozzo Navigator" if private_mode else "Mozzo Navigator",
        )
        win_w, win_h = 1040, 700
        try:
            display = Gdk.Display.get_default()
            if display is not None and hasattr(display, "get_primary_monitor"):
                mon = display.get_primary_monitor() or display.get_monitor(0)
                if mon is not None:
                    geo = mon.get_workarea() if hasattr(mon, "get_workarea") else mon.get_geometry()
                    win_w = min(win_w, max(640, geo.width - 40))
                    win_h = min(win_h, max(440, geo.height - 60))
        except Exception:
            pass
        self.set_default_size(win_w, win_h)
        self.set_size_request(360, 260)
        if ICON_FILE.exists():
            try:
                self.set_icon_from_file(str(ICON_FILE))
            except GLib.Error:
                pass

        # Runtime state: starts in Modern GTK3 by default (or inherits active app theme)
        app_ref = self.get_application()
        self.retro_mode = bool(getattr(app_ref, "retro_mode", False))
        self.adblock_enabled = True
        self.images_enabled = True
        self.webgl_enabled = False
        self.legacy_gpu_mode = LEGACY_GPU_AUTO_DISABLED
        self.sandbox_active, self.sandbox_status = _can_use_webkit_sandbox()
        self.firefox_ua_enabled = True
        self.block_third_party_cookies = False
        self.is_loading = False
        self._loading_internal = False
        self._syncing_retro_menu = False
        self._throbber_timer_id: int = 0
        self._throbber_bw_active: bool = False
        self._throbber_img: Gtk.Image | None = None
        self._throbber_pb_color: GdkPixbuf.Pixbuf | None = None
        self._throbber_pb_bw: GdkPixbuf.Pixbuf | None = None
        self.session_history: list[tuple[str, str]] = []
        self.nav_icon_widgets: list[tuple[Gtk.Image, str, str]] = []
        self.grippy_v_widgets: list[Gtk.Button] = []
        self.grippy_h_widgets: list[tuple[Gtk.Button, str]] = []
        self.personal_icon_widgets: list[tuple[Gtk.Image, str]] = []

        self._ensure_data_dir()
        self.settings = self._load_settings()
        self.home_url = self._normalize_bookmark_url(str(self.settings.get("home_url", "about:mozzo")))
        saved_engine = str(self.settings.get("search_engine", DEFAULT_SEARCH_ENGINE_KEY)).strip()
        if saved_engine != "custom" and saved_engine not in SEARCH_ENGINES:
            saved_engine = DEFAULT_SEARCH_ENGINE_KEY
        self.search_engine = saved_engine
        self.custom_search_url = str(self.settings.get("custom_search_url", "")).strip()
        self.current_uri = self.home_url if load_initial else ""

        if app_ref is not None and not getattr(app_ref, "_base_css_loaded", False):
            base_css = Gtk.CssProvider()
            base_css.load_from_data(MODERN_GTK_CSS)
            screen = Gdk.Screen.get_default()
            if screen is not None:
                Gtk.StyleContext.add_provider_for_screen(
                    screen, base_css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
                )
            app_ref._base_css_loaded = True

        self.content_filter = None

        self.bookmark_folders: list[str] = []
        self.bookmarks = self._load_bookmarks()
        self.cookie_manager = None
        if related_view is not None:
            self.web_context = related_view.get_context()
            self.user_content = (
                related_view.get_user_content_manager()
                if hasattr(related_view, "get_user_content_manager")
                else WebKit2.UserContentManager()
            )
            self.webview = self._build_webview(related_view=related_view)
        else:
            self.web_context = self._build_web_context()
            self.web_context.connect("download-started", self._on_download_started)
            self.user_content = WebKit2.UserContentManager()
            self.webview = self._build_webview()

        self._build_ui()
        if related_view is None:
            self._compile_content_filter()
        if load_initial:
            self.open_uri(self.home_url)

    def _ensure_data_dir(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(DATA_DIR, 0o700)
        except OSError:
            pass

    def _build_web_context(self) -> WebKit2.WebContext:
        ctx = None
        if self.private_mode:
            try:
                ctx = WebKit2.WebContext.new_ephemeral()
            except Exception:
                try:
                    data_mgr = WebKit2.WebsiteDataManager(is_ephemeral=True)
                    ctx = WebKit2.WebContext.new_with_website_data_manager(data_mgr)
                except Exception:
                    ctx = WebKit2.WebContext.get_default()
        else:
            try:
                data_mgr = WebKit2.WebsiteDataManager(
                    base_data_directory=str(DATA_DIR / "data"),
                    base_cache_directory=str(DATA_DIR / "cache"),
                )
                ctx = WebKit2.WebContext.new_with_website_data_manager(data_mgr)
            except (TypeError, ValueError, GLib.Error):
                ctx = WebKit2.WebContext.get_default()

        ctx.set_process_model(WebKit2.ProcessModel.SHARED_SECONDARY_PROCESS)
        ctx.set_cache_model(WebKit2.CacheModel.DOCUMENT_VIEWER)
        ctx.set_tls_errors_policy(WebKit2.TLSErrorsPolicy.FAIL)

        if self.sandbox_active and hasattr(ctx, "set_sandbox_enabled"):
            try:
                ctx.set_sandbox_enabled(True)
            except Exception:
                self.sandbox_active = False
                self.sandbox_status = "Disabled (runtime fallback)"

        if hasattr(WebKit2, "MemoryPressureSettings"):
            try:
                mps = WebKit2.MemoryPressureSettings.new()
                mps.set_memory_limit(384)
                mps.set_conservative_threshold(0.35)
                mps.set_strict_threshold(0.60)
                mps.set_kill_threshold(0.85)
                ctx.set_memory_pressure_settings(mps)
            except Exception:
                pass

        try:
            cookies = ctx.get_cookie_manager()
        except Exception:
            cookies = None
        if cookies is None and hasattr(ctx, "get_website_data_manager"):
            try:
                cookies = ctx.get_website_data_manager().get_cookie_manager()
            except Exception:
                cookies = None
        if cookies is not None:
            self.cookie_manager = cookies
            try:
                if not self.private_mode:
                    cookies.set_persistent_storage(
                        str(DATA_DIR / "cookies.sqlite"),
                        WebKit2.CookiePersistentStorage.SQLITE,
                    )
                cookies.set_accept_policy(
                    WebKit2.CookieAcceptPolicy.NO_THIRD_PARTY
                    if self.block_third_party_cookies
                    else WebKit2.CookieAcceptPolicy.ALWAYS
                )
            except Exception:
                pass
        return ctx

    def _build_webview(self, related_view: WebKit2.WebView | None = None) -> WebKit2.WebView:
        if related_view is not None:
            try:
                wv = WebKit2.WebView.new_with_related_view(related_view)
            except Exception:
                wv = WebKit2.WebView(related_view=related_view)
        else:
            try:
                wv = WebKit2.WebView(
                    web_context=self.web_context,
                    user_content_manager=self.user_content,
                )
            except TypeError:
                wv = WebKit2.WebView.new_with_context(self.web_context)

        s = wv.get_settings()
        s.set_user_agent(UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_WEBKIT)
        if hasattr(s, "set_default_charset"):
            s.set_default_charset("UTF-8")
        s.set_enable_javascript(True)
        s.set_enable_page_cache(False)
        if hasattr(s, "set_enable_offline_web_application_cache"):
            s.set_enable_offline_web_application_cache(False)
        s.set_enable_webgl(self.webgl_enabled)
        if hasattr(WebKit2, "HardwareAccelerationPolicy") and hasattr(s, "set_hardware_acceleration_policy"):
            try:
                s.set_hardware_acceleration_policy(
                    WebKit2.HardwareAccelerationPolicy.NEVER
                    if self.legacy_gpu_mode
                    else WebKit2.HardwareAccelerationPolicy.ON_DEMAND
                )
            except Exception:
                pass
        s.set_enable_smooth_scrolling(False)
        s.set_auto_load_images(self.images_enabled)
        s.set_javascript_can_open_windows_automatically(False)
        s.set_enable_hyperlink_auditing(False)
        if hasattr(s, "set_enable_media_stream"):
            s.set_enable_media_stream(False)
        if hasattr(s, "set_enable_webrtc"):
            s.set_enable_webrtc(False)
        if hasattr(s, "set_enable_dns_prefetching"):
            s.set_enable_dns_prefetching(False)

        wv.connect("load-changed", self._on_load_changed)
        wv.connect("notify::uri", self._on_uri_changed)
        wv.connect("notify::title", self._on_title_changed)
        wv.connect("permission-request", self._on_permission_request)
        wv.connect("load-failed-with-tls-errors", self._on_tls_error)
        wv.connect("load-failed", self._on_load_failed)
        wv.connect("decide-policy", self._on_decide_policy)
        wv.connect("create", self._on_create_webview)
        wv.connect("ready-to-show", lambda *_: self.present())
        wv.connect("close", lambda *_: self.close())
        return wv

    def _compile_content_filter(self) -> None:
        if not FILTERS_FILE.exists():
            return
        try:
            store = WebKit2.UserContentFilterStore(str(DATA_DIR / "filters"))
            raw = GLib.Bytes.new(FILTERS_FILE.read_bytes())
            store.save(
                "mozzo-adblock",
                raw,
                None,
                self._on_filter_saved,
                None,
            )
        except Exception:
            pass

    def _on_filter_saved(self, store, result, _user_data) -> None:
        try:
            self.content_filter = store.save_finish(result)
            if self.adblock_enabled and self.content_filter is not None:
                self.user_content.add_filter(self.content_filter)
        except Exception:
            pass

    def _build_ui(self) -> None:
        root = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=0)
        self.add(root)

        # Menu Bar (File, Edit, View, Go, Communicator | Help)
        menu_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=0)
        menu_row.get_style_context().add_class("mozzo-menubar-row")
        left_menubar = self._build_menubar()
        right_menubar = self._build_help_menubar()
        menu_row.pack_start(left_menubar, True, True, 0)
        menu_row.pack_end(right_menubar, False, False, 0)
        root.pack_start(menu_row, False, False, 0)

        # Bar 1: Navigation Toolbar
        self.nav_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.nav_bar.get_style_context().add_class("mozzo-bar")
        self.nav_bar.pack_start(self._make_v_grippy("nav", "Navigation Toolbar"), False, False, 0)

        nav_btns = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=2)
        self.btn_back = self._make_tool_btn("Back", "go-previous-symbolic", "Back", lambda *_: self.webview.go_back())
        self.btn_fwd = self._make_tool_btn("Forward", "go-next-symbolic", "Forward", lambda *_: self.webview.go_forward())
        self.btn_reload = self._make_tool_btn("Reload", "view-refresh-symbolic", "Reload", self._on_reload)
        self.btn_home = self._make_tool_btn("Home", "go-home-symbolic", "Home", lambda *_: self.open_uri(self.home_url))
        self.btn_home.set_tooltip_text(f"Home ({self.home_url})")
        self.btn_search = self._make_tool_btn("Search", "system-search-symbolic", "Search", lambda *_: self.open_uri(self._search_home_url()))
        self.btn_search.set_tooltip_text(f"Search ({self._search_engine_label()})")
        self.btn_mozzo = self._make_tool_btn("Mozzo", "utilities-system-monitor-symbolic", "Mozzo", lambda *_: self.open_uri("about:memory"))
        self.btn_print = self._make_tool_btn("Print", "document-print-symbolic", "Print", self._on_print)
        self.btn_sec = self._make_tool_btn("Security", "security-high-symbolic", "Security", self._on_page_info)
        self.btn_stop = self._make_tool_btn("Stop", "process-stop-symbolic", "Stop", lambda *_: self.webview.stop_loading())
        for b in (
            self.btn_back,
            self.btn_fwd,
            self.btn_reload,
            self.btn_home,
            self.btn_search,
            self.btn_mozzo,
            self.btn_print,
            self.btn_sec,
            self.btn_stop,
        ):
            nav_btns.pack_start(b, False, False, 0)

        self.nav_bar.pack_start(nav_btns, True, True, 0)

        throbber_btn = Gtk.Button()
        throbber_btn.set_relief(Gtk.ReliefStyle.NONE)
        throbber_btn.set_tooltip_text("About Mozzo Navigator")
        throbber_btn.get_style_context().add_class("mozzo-throbber")
        throbber_btn.connect("clicked", lambda *_: self.open_uri("about:mozzo"))
        if ICON_FILE.exists():
            try:
                pb = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(ICON_FILE), 34, 34, True)
                if pb.get_width() >= 34 and pb.get_height() >= 34:
                    pb = pb.new_subpixbuf(3, 3, 28, 28)
                self._throbber_pb_color = pb
                try:
                    pb_bw = pb.copy()
                    pb.saturate_and_pixelate(pb_bw, 0.0, False)
                    self._throbber_pb_bw = pb_bw
                except Exception:
                    self._throbber_pb_bw = None
                self._throbber_img = Gtk.Image.new_from_pixbuf(pb)
                throbber_btn.add(self._throbber_img)
            except GLib.Error:
                throbber_btn.set_label("M")
        else:
            throbber_btn.set_label("M")
        self.connect("destroy", self._on_window_destroy)
        self.nav_bar.pack_end(throbber_btn, False, False, 2)
        root.pack_start(self.nav_bar, False, False, 0)

        # Bar 2: Location Toolbar
        self.location_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.location_bar.get_style_context().add_class("mozzo-bar")
        self.location_bar.pack_start(self._make_v_grippy("location", "Location Toolbar"), False, False, 0)

        bm_btn = Gtk.MenuButton()
        bm_btn.set_relief(Gtk.ReliefStyle.NONE)
        bm_btn.get_style_context().add_class("mozzo-toolbtn")
        bm_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.bm_icon_img = Gtk.Image()
        bm_box.pack_start(self.bm_icon_img, False, False, 0)
        bm_box.pack_start(Gtk.Label(label="Bookmarks"), False, False, 0)
        bm_btn.add(bm_box)
        self.bm_menu = Gtk.Menu()
        bm_btn.set_popup(self.bm_menu)
        self.location_bar.pack_start(bm_btn, False, False, 0)

        loc_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.loc_drag_box = Gtk.EventBox()
        self.loc_drag_box.set_visible_window(False)
        self.loc_drag_box.set_above_child(True)
        self.loc_drag_box.set_tooltip_text("Drag this to create a link to this page")
        self.loc_icon_img = Gtk.Image()
        self.loc_drag_box.add(self.loc_icon_img)
        dnd_targets = [
            Gtk.TargetEntry.new("text/plain", 0, 0),
            Gtk.TargetEntry.new("text/uri-list", 0, 1),
        ]
        self.loc_drag_box.drag_source_set(
            Gdk.ModifierType.BUTTON1_MASK,
            dnd_targets,
            Gdk.DragAction.COPY,
        )
        self.loc_drag_box.connect("drag-begin", self._on_loc_drag_begin)
        self.loc_drag_box.connect("drag-data-get", self._on_loc_drag_data_get)
        loc_box.pack_start(self.loc_drag_box, False, False, 0)
        loc_box.pack_start(Gtk.Label(label="Location:"), False, False, 0)
        self.location_bar.pack_start(loc_box, False, False, 2)

        self.url_entry = Gtk.Entry()
        self.url_entry.set_width_chars(10)
        self.url_entry.get_style_context().add_class("mozzo-location")
        self.url_entry.connect("activate", self._on_url_activate)
        self.url_entry.connect("button-press-event", self._on_url_button_press)
        self.location_bar.pack_start(self.url_entry, True, True, 0)
        root.pack_start(self.location_bar, False, False, 0)

        # Bar 3: Personal Toolbar (renders items from 'Personal Toolbar Folder' + accepts Drag & Drop)
        self.personal_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.personal_bar.get_style_context().add_class("mozzo-bar")
        self.personal_bar.drag_dest_set(Gtk.DestDefaults.ALL, dnd_targets, Gdk.DragAction.COPY)
        self.personal_bar.connect("drag-motion", self._on_personal_drag_motion)
        self.personal_bar.connect("drag-leave", self._on_personal_drag_leave)
        self.personal_bar.connect("drag-data-received", self._on_personal_drag_received)
        self.personal_bar_grippy = self._make_v_grippy("personal", "Personal Toolbar")
        self.personal_bar.pack_start(self.personal_bar_grippy, False, False, 0)
        self._rebuild_bookmarks_ui()
        root.pack_start(self.personal_bar, False, False, 0)

        # Single Shared Dock Row for Collapsed Bars (side-by-side ▶ chips)
        self.dock_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.dock_row.get_style_context().add_class("mozzo-dock-row")
        self.dock_chips = {
            "nav": self._make_h_chip("nav", "Nav"),
            "location": self._make_h_chip("location", "Location"),
            "personal": self._make_h_chip("personal", "Bookmarks"),
        }
        for chip in self.dock_chips.values():
            self.dock_row.pack_start(chip, False, False, 0)
        root.pack_start(self.dock_row, False, False, 0)

        # Inline Find Bar (hidden by default)
        self.find_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        self.find_bar.set_border_width(4)
        self.find_bar.pack_start(Gtk.Label(label="Find:"), False, False, 2)
        self.find_entry = Gtk.Entry()
        self.find_entry.connect("changed", self._on_find_changed)
        self.find_entry.connect("activate", lambda *_: self.webview.get_find_controller().search_next())
        self.find_bar.pack_start(self.find_entry, False, False, 0)
        close_find = Gtk.Button(label="×")
        close_find.connect("clicked", lambda *_: self._toggle_find_bar(False))
        self.find_bar.pack_end(close_find, False, False, 0)
        root.pack_start(self.find_bar, False, False, 0)

        # WebView Scrolled / Main Content
        self.webview.set_hexpand(True)
        self.webview.set_vexpand(True)
        self.webview.set_size_request(320, 200)
        root.pack_start(self.webview, True, True, 0)

        # Classic Bottom Status Bar
        status_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        status_row.get_style_context().add_class("mozzo-statusbar")

        status_msg_panel = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        status_msg_panel.get_style_context().add_class("mozzo-status-panel")
        self.status_label = Gtk.Label(label="Document: Done.")
        self.status_label.set_xalign(0.0)
        self.status_label.set_ellipsize(Pango.EllipsizeMode.END)
        self.status_label.set_single_line_mode(True)
        self.status_label.set_width_chars(10)
        status_msg_panel.pack_start(self.status_label, True, True, 0)
        status_row.pack_start(status_msg_panel, True, True, 0)

        status_badge_panel = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        status_badge_panel.get_style_context().add_class("mozzo-status-panel")
        self.mode_badge = Gtk.Label(label="GTK3 · Adblock ON · LowRAM")
        self.mode_badge.set_ellipsize(Pango.EllipsizeMode.END)
        self.mode_badge.set_single_line_mode(True)
        status_badge_panel.pack_start(self.mode_badge, False, False, 0)
        status_row.pack_end(status_badge_panel, False, False, 0)
        root.pack_end(status_row, False, False, 0)

        self.show_all()
        self._apply_theme_icons()
        self._refresh_status_badge()
        self.dock_row.hide()
        for chip in self.dock_chips.values():
            chip.hide()
        self.find_bar.hide()

        # Classic Netscape Navigator keyboard shortcuts
        accel = Gtk.AccelGroup()
        self.add_accel_group(accel)
        # File
        self._bind_accel(accel, "<Control><Shift>n", lambda *_: MozzoNavigatorWindow(self.get_application(), private_mode=True))
        self._bind_accel(accel, "<Control>n", lambda *_: MozzoNavigatorWindow(self.get_application(), private_mode=False))
        self._bind_accel(accel, "<Control>o", lambda *_: self._focus_location())
        self._bind_accel(accel, "<Control>l", lambda *_: self._focus_location())
        self._bind_accel(accel, "<Control>s", self._on_save_as)
        self._bind_accel(accel, "<Control>p", self._on_print)
        self._bind_accel(accel, "<Control>w", lambda *_: self.close())
        self._bind_accel(accel, "<Control>q", lambda *_: self.get_application().quit())
        # Edit
        self._bind_accel(accel, "<Control>f", lambda *_: self._toggle_find_bar(True))
        self._bind_accel(accel, "<Control>g", lambda *_: self._find_next())
        self._bind_accel(accel, "F3", lambda *_: self._find_next())
        # View
        self._bind_accel(accel, "<Control>r", self._on_reload)
        self._bind_accel(accel, "<Alt>r", self._on_reload)
        self._bind_accel(accel, "F5", self._on_reload)
        self._bind_accel(accel, "<Control><Shift>r", self._on_reload_bypass_cache)
        self._bind_accel(accel, "<Alt>i", lambda *_: self.mi_show_images.set_active(not self.images_enabled))
        self._bind_accel(accel, "<Control>u", lambda *_: self._on_page_source())
        self._bind_accel(accel, "<Control>i", lambda *_: self._on_page_info())
        self._bind_accel(accel, "<Control><Shift>i", lambda *_: self._on_page_info())
        self._bind_accel(accel, "<Control>plus", lambda *_: self._zoom_delta(0.1))
        self._bind_accel(accel, "<Control>equal", lambda *_: self._zoom_delta(0.1))
        self._bind_accel(accel, "<Control>KP_Add", lambda *_: self._zoom_delta(0.1))
        self._bind_accel(accel, "<Alt>plus", lambda *_: self._zoom_delta(0.1))
        self._bind_accel(accel, "<Alt>equal", lambda *_: self._zoom_delta(0.1))
        self._bind_accel(accel, "<Control>minus", lambda *_: self._zoom_delta(-0.1))
        self._bind_accel(accel, "<Control>KP_Subtract", lambda *_: self._zoom_delta(-0.1))
        self._bind_accel(accel, "<Alt>minus", lambda *_: self._zoom_delta(-0.1))
        self._bind_accel(accel, "<Control>0", lambda *_: self.webview.set_zoom_level(1.0))
        self._bind_accel(accel, "<Control>KP_0", lambda *_: self.webview.set_zoom_level(1.0))
        # Go
        self._bind_accel(accel, "<Alt>Left", lambda *_: self.webview.go_back())
        self._bind_accel(accel, "<Alt>Right", lambda *_: self.webview.go_forward())
        self._bind_accel(accel, "<Alt>Home", lambda *_: self.open_uri(self.home_url))
        # Bookmarks / Communicator
        self._bind_accel(accel, "<Control>d", self._on_add_bookmark_dialog)
        self._bind_accel(accel, "<Control>b", self._on_manage_bookmarks_dialog)
        # Escape (handled conditionally so web dialogs still receive Esc when idle)
        key_esc, mod_esc = Gtk.accelerator_parse("Escape")
        if key_esc:
            accel.connect(key_esc, mod_esc, Gtk.AccelFlags.VISIBLE, self._on_escape)

    def _bind_accel(self, accel: Gtk.AccelGroup, key_str: str, cb) -> None:
        key, mod = Gtk.accelerator_parse(key_str)
        if key:
            def _wrapped(*args) -> bool:
                cb(*args)
                return True
            accel.connect(key, mod, Gtk.AccelFlags.VISIBLE, _wrapped)

    def _make_tool_btn(self, label: str, icon_name: str, retro_key: str, cb) -> Gtk.Button:
        btn = Gtk.Button()
        btn.set_relief(Gtk.ReliefStyle.NONE)
        btn.get_style_context().add_class("mozzo-toolbtn")
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=1)
        img = Gtk.Image.new_from_icon_name(icon_name, Gtk.IconSize.SMALL_TOOLBAR)
        self.nav_icon_widgets.append((img, retro_key, icon_name))
        box.pack_start(img, False, False, 0)
        lbl = Gtk.Label(label=label)
        box.pack_start(lbl, False, False, 0)
        btn.add(box)
        btn.connect("clicked", cb)
        return btn

    def _apply_theme_icons(self) -> None:
        for img, retro_key, sym_name in self.nav_icon_widgets:
            if self.retro_mode and retro_key in RETRO_ICON_SVGS:
                pb = _svg_to_pixbuf(RETRO_ICON_SVGS[retro_key], 22, 22)
                if pb is not None:
                    img.set_from_pixbuf(pb)
                    continue
            img.set_from_icon_name(sym_name, Gtk.IconSize.SMALL_TOOLBAR)

        if self.retro_mode:
            bm_pb = _svg_to_pixbuf(RETRO_ICON_SVGS["BookmarksFolder"], 16, 16)
            if bm_pb is not None:
                self.bm_icon_img.set_from_pixbuf(bm_pb)
            else:
                self.bm_icon_img.set_from_icon_name("user-bookmarks-symbolic", Gtk.IconSize.MENU)
            loc_pb = _svg_to_pixbuf(RETRO_ICON_SVGS["LocationPage"], 14, 14)
            if loc_pb is not None:
                self.loc_icon_img.set_from_pixbuf(loc_pb)
            else:
                self.loc_icon_img.set_from_icon_name("bookmark-new-symbolic", Gtk.IconSize.MENU)
            self.loc_icon_img.show()
        else:
            self.bm_icon_img.set_from_icon_name("user-bookmarks-symbolic", Gtk.IconSize.MENU)
            self.loc_icon_img.set_from_icon_name("bookmark-new-symbolic", Gtk.IconSize.MENU)
            self.loc_icon_img.show()

        self._apply_grippy_styles()
        self._apply_personal_icons()

    def _apply_grippy_styles(self) -> None:
        v_pb = _svg_to_pixbuf(RETRO_ICON_SVGS["GrippyV"], 10, 24) if self.retro_mode else None
        for btn in self.grippy_v_widgets:
            for ch in list(btn.get_children()):
                btn.remove(ch)
            if v_pb is not None:
                img = Gtk.Image.new_from_pixbuf(v_pb)
                img.show()
                btn.add(img)
            else:
                lbl = Gtk.Label(label="▾")
                lbl.show()
                btn.add(lbl)

        h_pb = _svg_to_pixbuf(RETRO_ICON_SVGS["GrippyH"], 72, 13) if self.retro_mode else None
        for btn, short_label in self.grippy_h_widgets:
            for ch in list(btn.get_children()):
                btn.remove(ch)
            if h_pb is not None:
                img = Gtk.Image.new_from_pixbuf(h_pb)
                img.show()
                btn.add(img)
            else:
                lbl = Gtk.Label(label=f"▸ {short_label}")
                lbl.show()
                btn.add(lbl)

    def _apply_personal_icons(self) -> None:
        for img, key in self.personal_icon_widgets:
            if self.retro_mode and key in RETRO_ICON_SVGS:
                pb = _svg_to_pixbuf(RETRO_ICON_SVGS[key], 14, 14)
                if pb is not None:
                    if hasattr(img, "set_pixel_size"):
                        img.set_pixel_size(-1)
                    img.set_from_pixbuf(pb)
                    img.show()
                    continue
            if hasattr(img, "set_pixel_size"):
                img.set_pixel_size(13)
            if key == "BookmarksFolder":
                img.set_from_icon_name("folder-symbolic", Gtk.IconSize.MENU)
            else:
                img.set_from_icon_name("user-bookmarks-symbolic", Gtk.IconSize.MENU)
            img.show()

    def _make_v_grippy(self, key: str, tooltip: str) -> Gtk.Button:
        btn = Gtk.Button()
        btn.set_relief(Gtk.ReliefStyle.NONE)
        btn.set_tooltip_text(f"Collapse {tooltip}")
        btn.get_style_context().add_class("mozzo-grippy-v")
        btn.connect("clicked", lambda *_: self._set_bar_visible(key, False))
        self.grippy_v_widgets.append(btn)
        return btn

    def _make_h_chip(self, key: str, short_label: str) -> Gtk.Button:
        btn = Gtk.Button()
        btn.set_relief(Gtk.ReliefStyle.NONE)
        btn.set_tooltip_text(f"Expand {short_label}")
        btn.get_style_context().add_class("mozzo-grippy-h")
        btn.connect("clicked", lambda *_: self._set_bar_visible(key, True))
        self.grippy_h_widgets.append((btn, short_label))
        return btn

    def _set_bar_visible(self, key: str, visible: bool) -> None:
        bars = {"nav": self.nav_bar, "location": self.location_bar, "personal": self.personal_bar}
        menu_checks = {
            "nav": self.mi_show_nav,
            "location": self.mi_show_loc,
            "personal": self.mi_show_pers,
        }
        bar = bars[key]
        chip = self.dock_chips[key]
        if visible:
            bar.show()
            chip.hide()
        else:
            bar.hide()
            chip.show()

        if menu_checks[key].get_active() != visible:
            menu_checks[key].set_active(visible)

        any_hidden = any(not b.get_visible() for b in bars.values())
        if any_hidden:
            self.dock_row.show()
        else:
            self.dock_row.hide()

    def _build_menubar(self) -> Gtk.MenuBar:
        mb = Gtk.MenuBar()

        # File
        file_m = Gtk.Menu()
        self._add_mi(file_m, "New Navigator Window (Ctrl+N)", lambda *_: MozzoNavigatorWindow(self.get_application(), private_mode=False))
        self._add_mi(file_m, "New Private Window (Ctrl+Shift+N)", lambda *_: MozzoNavigatorWindow(self.get_application(), private_mode=True))
        self._add_mi(file_m, "Open Page... (Ctrl+O / Ctrl+L)", lambda *_: self._focus_location())
        self._add_mi(file_m, "Save As... (Ctrl+S)", self._on_save_as)
        self._add_mi(file_m, "Print... (Ctrl+P)", self._on_print)
        file_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(file_m, "Restore All Toolbars", lambda *_: [self._set_bar_visible(k, True) for k in ("nav", "location", "personal")])
        self._add_mi(file_m, "Close (Ctrl+W)", lambda *_: self.close())
        self._add_mi(file_m, "Quit (Ctrl+Q)", lambda *_: self.get_application().quit())
        mb.append(self._wrap_menu("File", file_m))

        # Edit
        edit_m = Gtk.Menu()
        self._add_mi(edit_m, "Copy Selection (Ctrl+C)", lambda *_: self.webview.execute_editing_command(WebKit2.EDITING_COMMAND_COPY))
        self._add_mi(edit_m, "Copy Location", self._on_copy_url)
        self._add_mi(edit_m, "Find in Page... (Ctrl+F)", lambda *_: self._toggle_find_bar(True))
        self._add_mi(edit_m, "Find Again (Ctrl+G)", lambda *_: self._find_next())
        edit_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(edit_m, "Set Custom Home Page...", self._on_set_home_dialog)
        self._add_mi(edit_m, "Set Search Engine...", self._on_set_search_engine_dialog)
        self._add_mi(edit_m, "Clear Cache (Free RAM)", self._on_clear_cache)
        self._add_mi(edit_m, "Clear Cookies & Site Data...", self._on_clear_site_data)
        self._add_mi(edit_m, "Memory & Traffic Info", lambda *_: self.open_uri("about:memory"))
        mb.append(self._wrap_menu("Edit", edit_m))

        # View
        view_m = Gtk.Menu()
        self.mi_show_nav = self._add_check(view_m, "Navigation Toolbar", True, lambda w: self._set_bar_visible("nav", w.get_active()))
        self.mi_show_loc = self._add_check(view_m, "Location Toolbar", True, lambda w: self._set_bar_visible("location", w.get_active()))
        self.mi_show_pers = self._add_check(view_m, "Personal Toolbar", True, lambda w: self._set_bar_visible("personal", w.get_active()))
        view_m.append(Gtk.SeparatorMenuItem())
        self.mi_retro = self._add_check(view_m, "Classic 90s Navigator CSS", self.retro_mode, self._on_toggle_retro)
        self._add_mi(view_m, "Increase Font (Ctrl++)", lambda *_: self._zoom_delta(0.1))
        self._add_mi(view_m, "Decrease Font (Ctrl+-)", lambda *_: self._zoom_delta(-0.1))
        self._add_mi(view_m, "Normal Font Size (Ctrl+0)", lambda *_: self.webview.set_zoom_level(1.0))
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(view_m, "Reload (Ctrl+R / Alt+R)", self._on_reload)
        self.mi_show_images = self._add_check(view_m, "Show Images (Alt+I)", True, self._on_toggle_images)
        self._add_mi(view_m, "Stop Loading (Esc)", lambda *_: self.webview.stop_loading())
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(view_m, "Page Source (Ctrl+U)", self._on_page_source)
        self._add_mi(view_m, "Page Info & Security (Ctrl+I)", self._on_page_info)
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_check(view_m, "Built-in Adblock Filter", True, self._on_toggle_adblock)
        self._add_check(view_m, "Block Third-Party Cookies", False, self._on_toggle_third_party_cookies)
        self._add_check(view_m, "Enable WebGL (Higher RAM)", False, self._on_toggle_webgl)
        self._add_check(view_m, "Legacy GPU Mode (No Compositing)", self.legacy_gpu_mode, self._on_toggle_legacy_gpu)
        self._add_check(view_m, "User-Agent: Firefox 136 Linux", True, self._on_toggle_ua)
        mb.append(self._wrap_menu("View", view_m))

        # Go (dynamic in-RAM session history)
        self.go_menu = Gtk.Menu()
        self._rebuild_go_menu()
        mb.append(self._wrap_menu("Go", self.go_menu))

        # Communicator
        self.comm_menu = Gtk.Menu()
        mb.append(self._wrap_menu("Communicator", self.comm_menu))

        return mb

    def _rebuild_go_menu(self) -> None:
        for child in list(self.go_menu.get_children()):
            self.go_menu.remove(child)
        self._add_mi(self.go_menu, "Back (Alt+Left)", lambda *_: self.webview.go_back())
        self._add_mi(self.go_menu, "Forward (Alt+Right)", lambda *_: self.webview.go_forward())
        self._add_mi(self.go_menu, "Home (Alt+Home)", lambda *_: self.open_uri(self.home_url))
        self.go_menu.append(Gtk.SeparatorMenuItem())
        self._add_mi(self.go_menu, "Memory & Traffic (about:memory)", lambda *_: self.open_uri("about:memory"))
        if self.session_history:
            self.go_menu.append(Gtk.SeparatorMenuItem())
            hdr = Gtk.MenuItem(label="Session History (RAM only)")
            hdr.set_sensitive(False)
            self.go_menu.append(hdr)
            for title, uri in self.session_history:
                display = title or uri
                if len(display) > 46:
                    display = f"{display[:43]}..."
                self._add_mi(self.go_menu, display, lambda _w, u=uri: self.open_uri(u))
            self.go_menu.append(Gtk.SeparatorMenuItem())
            self._add_mi(self.go_menu, "Clear Session History", self._on_clear_session_history)
        self.go_menu.show_all()

    def _on_clear_session_history(self, *_) -> None:
        self.session_history.clear()
        self._rebuild_go_menu()
        self.status_label.set_text("Session history cleared.")

    def _build_help_menubar(self) -> Gtk.MenuBar:
        mb = Gtk.MenuBar()
        help_m = Gtk.Menu()
        self._add_mi(help_m, "About Mozzo Navigator", lambda *_: self.open_uri("about:mozzo"))
        self._add_mi(help_m, "Memory & Low-RAM Status", lambda *_: self.open_uri("about:memory"))
        mb.append(self._wrap_menu("Help", help_m))
        return mb

    @staticmethod
    def _wrap_menu(label: str, submenu: Gtk.Menu) -> Gtk.MenuItem:
        top = Gtk.MenuItem(label=label)
        top.set_submenu(submenu)
        return top

    @staticmethod
    def _add_mi(menu: Gtk.Menu, label: str, cb) -> Gtk.MenuItem:
        item = Gtk.MenuItem(label=label)
        item.connect("activate", cb)
        menu.append(item)
        return item

    @staticmethod
    def _add_check(menu: Gtk.Menu, label: str, active: bool, cb) -> Gtk.CheckMenuItem:
        item = Gtk.CheckMenuItem(label=label)
        item.set_active(active)
        item.connect("toggled", cb)
        menu.append(item)
        return item

    def _on_toggle_retro(self, widget: Gtk.CheckMenuItem) -> None:
        if self._syncing_retro_menu:
            return
        active = widget.get_active()
        app_ref = self.get_application()
        if app_ref is not None and hasattr(app_ref, "set_retro_mode"):
            app_ref.set_retro_mode(active)
            return
        self._apply_retro_state(active)

    def _apply_retro_state(self, active: bool) -> None:
        self.retro_mode = active
        if hasattr(self, "mi_retro") and self.mi_retro.get_active() != active:
            self._syncing_retro_menu = True
            self.mi_retro.set_active(active)
            self._syncing_retro_menu = False
        self._apply_theme_icons()
        self._refresh_status_badge()
        if self.current_uri == "about:mozzo":
            self._load_about_mozzo()

    def _on_toggle_images(self, widget: Gtk.CheckMenuItem) -> None:
        self.images_enabled = widget.get_active()
        self.webview.get_settings().set_auto_load_images(self.images_enabled)
        self._refresh_status_badge()

    def _on_toggle_adblock(self, widget: Gtk.CheckMenuItem) -> None:
        self.adblock_enabled = widget.get_active()
        if self.content_filter is not None:
            if self.adblock_enabled:
                self.user_content.add_filter(self.content_filter)
            else:
                self.user_content.remove_filter(self.content_filter)
        self._refresh_status_badge()

    def _on_toggle_webgl(self, widget: Gtk.CheckMenuItem) -> None:
        self.webgl_enabled = widget.get_active()
        self.webview.get_settings().set_enable_webgl(self.webgl_enabled)
        self._refresh_status_badge()

    def _on_toggle_legacy_gpu(self, widget: Gtk.CheckMenuItem) -> None:
        self.legacy_gpu_mode = widget.get_active()
        _save_settings_dict({"legacy_gpu_mode": "1" if self.legacy_gpu_mode else "0"})
        s = self.webview.get_settings()
        if hasattr(WebKit2, "HardwareAccelerationPolicy") and hasattr(s, "set_hardware_acceleration_policy"):
            try:
                s.set_hardware_acceleration_policy(
                    WebKit2.HardwareAccelerationPolicy.NEVER
                    if self.legacy_gpu_mode
                    else WebKit2.HardwareAccelerationPolicy.ON_DEMAND
                )
            except Exception:
                pass
        self.status_label.set_text(
            "Legacy GPU mode ON (compositing off; saved for next launch)."
            if self.legacy_gpu_mode
            else "Legacy GPU mode OFF (restart Mozzo to re-enable hardware compositing)."
        )
        self._refresh_status_badge()

    def _on_toggle_third_party_cookies(self, widget: Gtk.CheckMenuItem) -> None:
        self.block_third_party_cookies = widget.get_active()
        cm = self.cookie_manager
        if cm is None:
            try:
                cm = self.web_context.get_cookie_manager()
            except Exception:
                cm = None
        if cm is not None:
            try:
                cm.set_accept_policy(
                    WebKit2.CookieAcceptPolicy.NO_THIRD_PARTY
                    if self.block_third_party_cookies
                    else WebKit2.CookieAcceptPolicy.ALWAYS
                )
            except Exception:
                pass
        self.status_label.set_text(
            "Third-party cookies blocked."
            if self.block_third_party_cookies
            else "Cross-site SSO cookies allowed (Adblock active)."
        )

    def _on_toggle_ua(self, widget: Gtk.CheckMenuItem) -> None:
        self.firefox_ua_enabled = widget.get_active()
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_WEBKIT
        self.webview.get_settings().set_user_agent(ua)
        self.status_label.set_text(
            "User-Agent: Firefox 136 Linux" if self.firefox_ua_enabled else "User-Agent: Safari 18 WebKit"
        )

    def _zoom_delta(self, delta: float) -> None:
        z = max(0.7, min(2.0, self.webview.get_zoom_level() + delta))
        self.webview.set_zoom_level(z)

    def _refresh_status_badge(self) -> None:
        theme = "90s CSS" if self.retro_mode else "GTK3"
        adb = "Adblock ON" if self.adblock_enabled else "Adblock OFF"
        img = "Img ON" if self.images_enabled else "NoImg"
        mode = "Private" if self.private_mode else ("LegacyGPU" if self.legacy_gpu_mode else "LowRAM")
        self.mode_badge.set_text(f"{theme} · {adb} · {img} · {mode}")

    def _focus_location(self) -> None:
        self._set_bar_visible("location", True)
        self.url_entry.grab_focus()
        self.url_entry.select_region(0, -1)

    def _on_url_button_press(self, entry: Gtk.Entry, event) -> bool:
        dbl = getattr(Gdk.EventType, "_2BUTTON_PRESS", 5)
        dbl_alias = getattr(Gdk.EventType, "DOUBLE_BUTTON_PRESS", 5)
        tpl = getattr(Gdk.EventType, "_3BUTTON_PRESS", 6)
        tpl_alias = getattr(Gdk.EventType, "TRIPLE_BUTTON_PRESS", 6)
        if event.button == 1 and event.type in (dbl, dbl_alias, tpl, tpl_alias):
            entry.grab_focus()
            entry.select_region(0, -1)
            GLib.idle_add(entry.select_region, 0, -1)
            return True
        return False

    def _toggle_find_bar(self, show: bool) -> None:
        if show:
            self.find_bar.show()
            self.find_entry.grab_focus()
        else:
            self.find_bar.hide()
            self.webview.get_find_controller().search_finish()

    def _on_find_changed(self, entry: Gtk.Entry) -> None:
        q = entry.get_text()
        fc = self.webview.get_find_controller()
        if q:
            fc.search(q, WebKit2.FindOptions.CASE_INSENSITIVE | WebKit2.FindOptions.WRAP_AROUND, 128)
        else:
            fc.search_finish()

    def _find_next(self) -> None:
        if not self.find_bar.get_visible() or not self.find_entry.get_text():
            self._toggle_find_bar(True)
        else:
            self.webview.get_find_controller().search_next()

    def _on_escape(self, *_args) -> bool:
        if self.find_bar.get_visible():
            self._toggle_find_bar(False)
            self.webview.grab_focus()
            return True
        if self.is_loading:
            self.webview.stop_loading()
            return True
        return False

    def _on_url_activate(self, entry: Gtk.Entry) -> None:
        self.open_uri(entry.get_text())

    def open_uri(self, raw: str) -> None:
        text = raw.strip()
        self.webview.grab_focus()
        if not text or text == "about:mozzo":
            self._load_about_mozzo()
            return
        if text == "about:memory":
            self._load_about_memory()
            return
        if "://" not in text:
            if "." in text and " " not in text:
                text = f"https://{text}"
            else:
                text = self._build_search_url(text)
        self.current_uri = text
        self.url_entry.set_text(text)
        self.webview.load_uri(text)

    def _on_reload(self, *_) -> None:
        if self.current_uri == "about:mozzo":
            self._load_about_mozzo()
        elif self.current_uri == "about:memory":
            self._load_about_memory()
        else:
            self.webview.reload()

    def _on_reload_bypass_cache(self, *_) -> None:
        if self.current_uri in ("about:mozzo", "about:memory"):
            self._on_reload()
        else:
            self.webview.reload_bypass_cache()

    def _load_settings(self) -> dict[str, str]:
        return _load_settings_dict()

    def _save_settings(self) -> None:
        _save_settings_dict(self.settings)

    def _on_set_home_dialog(self, *_) -> None:
        dlg = Gtk.Dialog(title="Set Custom Home Page", transient_for=self, flags=0)
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_default_size(460, 150)
        box = dlg.get_content_area()
        box.set_spacing(8)
        box.set_border_width(12)

        box.pack_start(Gtk.Label(label="Home page URL (loaded on startup and when clicking Home):", xalign=0), False, False, 0)
        entry = Gtk.Entry()
        entry.set_text(self.home_url)
        entry.set_hexpand(True)
        box.pack_start(entry, False, False, 0)

        quick_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        use_curr_btn = Gtk.Button(label="Use Current Page")
        use_curr_btn.connect("clicked", lambda *_: entry.set_text(self.current_uri or "about:mozzo"))
        reset_btn = Gtk.Button(label="Reset to about:mozzo")
        reset_btn.connect("clicked", lambda *_: entry.set_text("about:mozzo"))
        quick_row.pack_start(use_curr_btn, False, False, 0)
        quick_row.pack_start(reset_btn, False, False, 0)
        box.pack_start(quick_row, False, False, 0)

        dlg.show_all()
        resp = dlg.run()
        raw_home = entry.get_text().strip()
        dlg.destroy()

        if resp == Gtk.ResponseType.OK:
            self.home_url = self._normalize_bookmark_url(raw_home)
            self.settings["home_url"] = self.home_url
            self._save_settings()
            self.btn_home.set_tooltip_text(f"Home ({self.home_url})")
            self.status_label.set_text(f"Home page set to: {self.home_url}")

    def _search_engine_label(self) -> str:
        if self.search_engine in SEARCH_ENGINES:
            return SEARCH_ENGINES[self.search_engine][0]
        return "Custom"

    def _search_home_url(self) -> str:
        if self.search_engine in SEARCH_ENGINES:
            return SEARCH_ENGINES[self.search_engine][1]
        tpl = self.custom_search_url
        if tpl:
            parsed = urllib.parse.urlsplit(tpl)
            if parsed.scheme and parsed.netloc:
                return f"{parsed.scheme}://{parsed.netloc}/"
        return SEARCH_ENGINES[DEFAULT_SEARCH_ENGINE_KEY][1]

    def _build_search_url(self, query: str) -> str:
        encoded = GLib.uri_escape_string(query, None, True)
        if self.search_engine in SEARCH_ENGINES:
            tpl = SEARCH_ENGINES[self.search_engine][2]
        else:
            tpl = self.custom_search_url or SEARCH_ENGINES[DEFAULT_SEARCH_ENGINE_KEY][2]
        if "{query}" in tpl:
            return tpl.replace("{query}", encoded)
        sep = "&" if "?" in tpl else "?"
        return f"{tpl}{sep}q={encoded}"

    def _apply_search_engine_state(self, engine_key: str, custom_url: str) -> None:
        self.search_engine = engine_key
        self.custom_search_url = custom_url
        self.settings["search_engine"] = engine_key
        self.settings["custom_search_url"] = custom_url
        self.btn_search.set_tooltip_text(f"Search ({self._search_engine_label()})")

    def _on_set_search_engine_dialog(self, *_) -> None:
        dlg = Gtk.Dialog(title="Set Default Search Engine", transient_for=self, flags=0)
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_default_size(480, 190)
        box = dlg.get_content_area()
        box.set_spacing(8)
        box.set_border_width(12)

        box.pack_start(
            Gtk.Label(label="Choose default search engine for Location Bar queries and Search button:", xalign=0),
            False,
            False,
            0,
        )

        combo = Gtk.ComboBoxText()
        keys = list(SEARCH_ENGINES.keys()) + ["custom"]
        for key in keys:
            if key == "custom":
                combo.append("custom", "Custom Search URL ({query})")
            else:
                combo.append(key, SEARCH_ENGINES[key][0])
        active_key = self.search_engine if self.search_engine in keys else DEFAULT_SEARCH_ENGINE_KEY
        combo.set_active_id(active_key)
        box.pack_start(combo, False, False, 0)

        box.pack_start(Gtk.Label(label="Query URL template (use {query} for search terms):", xalign=0), False, False, 0)
        entry = Gtk.Entry()
        entry.set_hexpand(True)
        if active_key == "custom" and self.custom_search_url:
            entry.set_text(self.custom_search_url)
        else:
            entry.set_text(SEARCH_ENGINES.get(active_key, SEARCH_ENGINES[DEFAULT_SEARCH_ENGINE_KEY])[2])
        entry.set_sensitive(active_key == "custom")
        box.pack_start(entry, False, False, 0)

        def _on_combo_changed(_w) -> None:
            sel = combo.get_active_id() or DEFAULT_SEARCH_ENGINE_KEY
            if sel == "custom":
                entry.set_sensitive(True)
                if self.custom_search_url:
                    entry.set_text(self.custom_search_url)
                entry.grab_focus()
            else:
                entry.set_sensitive(False)
                entry.set_text(SEARCH_ENGINES[sel][2])

        combo.connect("changed", _on_combo_changed)
        dlg.show_all()
        resp = dlg.run()
        sel_key = combo.get_active_id() or DEFAULT_SEARCH_ENGINE_KEY
        raw_tpl = entry.get_text().strip()
        dlg.destroy()

        if resp == Gtk.ResponseType.OK:
            if sel_key == "custom":
                if not raw_tpl:
                    sel_key = DEFAULT_SEARCH_ENGINE_KEY
                    custom_tpl = ""
                else:
                    if "://" not in raw_tpl:
                        raw_tpl = f"https://{raw_tpl}"
                    if "{query}" not in raw_tpl:
                        sep = "&" if "?" in raw_tpl else "?"
                        raw_tpl = f"{raw_tpl}{sep}q={{query}}"
                    custom_tpl = raw_tpl
            else:
                custom_tpl = self.custom_search_url

            _save_settings_dict({"search_engine": sel_key, "custom_search_url": custom_tpl})
            app_ref = self.get_application()
            if app_ref is not None:
                for win in app_ref.get_windows():
                    if isinstance(win, MozzoNavigatorWindow):
                        win._apply_search_engine_state(sel_key, custom_tpl)
            else:
                self._apply_search_engine_state(sel_key, custom_tpl)
            self.status_label.set_text(f"Default search engine set to: {self._search_engine_label()}")

    @staticmethod
    def _normalize_folder(raw: str) -> str:
        parts = [p.strip() for p in raw.split("/") if p.strip()]
        return "/".join(parts)

    def _existing_folders(self) -> list[str]:
        seen: list[str] = []
        for f in self.bookmark_folders:
            if f and f not in seen:
                seen.append(f)
        for _lbl, _uri, folder in self.bookmarks:
            if folder and folder not in seen:
                seen.append(folder)
        return seen

    def _build_bookmarks_html(self) -> str:
        tree: dict[str, object] = {"links": [], "subs": {}}

        def ensure_path(path_str: str) -> dict[str, object]:
            node = tree
            for part in [p.strip() for p in path_str.split("/") if p.strip()]:
                subs = node["subs"]  # type: ignore[index]
                assert isinstance(subs, dict)
                if part not in subs:
                    subs[part] = {"links": [], "subs": {}}
                node = subs[part]
            return node

        for folder in self.bookmark_folders:
            if folder:
                ensure_path(folder)
        for lbl, uri, folder in self.bookmarks:
            node = ensure_path(folder) if folder else tree
            links = node["links"]  # type: ignore[index]
            assert isinstance(links, list)
            links.append((lbl, uri))

        lines = [
            "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
            "<!-- This is an automatically generated file.",
            "     It will be read and overwritten.",
            "     DO NOT EDIT! -->",
            '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
            "<TITLE>Bookmarks for Mozzo Navigator</TITLE>",
            "<H1>Bookmarks for Mozzo Navigator</H1>",
            "<DL><p>",
        ]

        def emit_node(node_obj: dict[str, object], indent: str) -> None:
            for lbl, uri in node_obj["links"]:  # type: ignore[index]
                esc_uri = html.escape(uri, quote=True)
                esc_lbl = html.escape(lbl)
                lines.append(f'{indent}<DT><A HREF="{esc_uri}">{esc_lbl}</A>')
            for sub_name, sub_node in node_obj["subs"].items():  # type: ignore[index]
                lines.append(f"{indent}<DT><H3>{html.escape(sub_name)}</H3>")
                lines.append(f"{indent}<DL><p>")
                emit_node(sub_node, indent + "    ")
                lines.append(f"{indent}</DL><p>")

        emit_node(tree, "    ")
        lines.extend(["</DL><p>", ""])
        return "\n".join(lines)

    def _load_bookmarks(self) -> list[tuple[str, str, str]]:
        if BOOKMARKS_FILE.exists():
            try:
                raw_html = BOOKMARKS_FILE.read_text(encoding="utf-8", errors="replace")
                parser = _BookmarkHTMLParser(native_mode=True)
                parser.feed(raw_html)
                parser.close()
                if parser.items or parser.folders:
                    self.bookmark_folders = [
                        self._normalize_folder(f) for f in parser.folders if self._normalize_folder(f)
                    ]
                    return [
                        (lbl, self._normalize_bookmark_url(uri), self._normalize_folder(folder))
                        for lbl, uri, folder in parser.items
                    ]
            except Exception:
                pass

        if LEGACY_BOOKMARKS_JSON.exists():
            try:
                raw = json.loads(LEGACY_BOOKMARKS_JSON.read_text(encoding="utf-8"))
                items: list[tuple[str, str, str]] = []
                folders: list[str] = [PERSONAL_TOOLBAR_FOLDER]
                for entry in raw:
                    if isinstance(entry, dict) and entry.get("label") and entry.get("url"):
                        raw_f = self._normalize_folder(str(entry.get("folder", "")))
                        folder = raw_f or PERSONAL_TOOLBAR_FOLDER
                        items.append((str(entry["label"]), str(entry["url"]), folder))
                        if folder not in folders:
                            folders.append(folder)
                    elif isinstance(entry, (list, tuple)) and len(entry) >= 2:
                        raw_f = self._normalize_folder(str(entry[2])) if len(entry) >= 3 else ""
                        folder = raw_f or PERSONAL_TOOLBAR_FOLDER
                        items.append((str(entry[0]), str(entry[1]), folder))
                        if folder not in folders:
                            folders.append(folder)
                if items:
                    self.bookmark_folders = folders
                    self.bookmarks = items
                    self._save_bookmarks()
                    return items
            except Exception:
                pass

        self.bookmark_folders = list(DEFAULT_BOOKMARK_FOLDERS)
        defaults = list(DEFAULT_BOOKMARKS)
        try:
            if not BOOKMARKS_FILE.exists():
                self.bookmarks = defaults
                self._save_bookmarks()
        except Exception:
            pass
        return defaults

    def _save_bookmarks(self) -> None:
        try:
            self._ensure_data_dir()
            BOOKMARKS_FILE.write_text(self._build_bookmarks_html(), encoding="utf-8")
        except OSError:
            pass

    @staticmethod
    def _normalize_bookmark_url(raw: str) -> str:
        text = raw.strip()
        if not text:
            return "about:mozzo"
        if text.startswith(("http://", "https://", "about:", "file://")):
            return text
        if "://" not in text:
            return f"https://{text}"
        return text

    def _on_loc_drag_begin(self, _widget, context) -> None:
        pb = self.loc_icon_img.get_pixbuf() if self.loc_icon_img.get_storage_type() == Gtk.ImageType.PIXBUF else None
        if pb is not None:
            Gtk.drag_set_icon_pixbuf(context, pb, 0, 0)

    def _on_loc_drag_data_get(self, _widget, _context, data, info: int, _time: int) -> None:
        uri = (self.current_uri or self.url_entry.get_text() or "about:mozzo").strip()
        title = (self.webview.get_title() or "").strip() or uri
        if len(title) > 36:
            title = title[:33] + "..."
        if info == 1:
            data.set_uris([uri])
        else:
            data.set_text(f"{title}\n{uri}", -1)

    def _on_personal_drag_motion(self, widget, _context, _x: int, _y: int, _time: int) -> bool:
        widget.get_style_context().add_class("mozzo-drop-active")
        return True

    def _on_personal_drag_leave(self, widget, _context, _time: int) -> None:
        widget.get_style_context().remove_class("mozzo-drop-active")

    def _on_personal_drag_received(self, widget, _context, _x: int, _y: int, data, info: int, _time: int) -> None:
        widget.get_style_context().remove_class("mozzo-drop-active")
        uri = ""
        title = ""
        if info == 1:
            uris = data.get_uris()
            if uris:
                uri = uris[0].strip()
        if not uri:
            raw_txt = (data.get_text() or "").strip()
            if "\n" in raw_txt:
                parts = [p.strip() for p in raw_txt.splitlines() if p.strip()]
                if len(parts) >= 2:
                    title, uri = parts[0], parts[1]
                elif parts:
                    uri = parts[0]
            else:
                uri = raw_txt
        if not uri:
            return
        norm_uri = self._normalize_bookmark_url(uri)
        if not title:
            title = (self.webview.get_title() or "").strip() if norm_uri == self.current_uri else ""
        if not title:
            parsed = urllib.parse.urlsplit(norm_uri)
            title = parsed.netloc or norm_uri
        if len(title) > 28:
            title = title[:25] + "..."
        if PERSONAL_TOOLBAR_FOLDER not in self.bookmark_folders:
            self.bookmark_folders.insert(0, PERSONAL_TOOLBAR_FOLDER)
        if any(u == norm_uri and f == PERSONAL_TOOLBAR_FOLDER for _l, u, f in self.bookmarks):
            self.status_label.set_text(f"Already on Personal Toolbar: {title}")
            return
        self.bookmarks.append((title, norm_uri, PERSONAL_TOOLBAR_FOLDER))
        self._save_bookmarks()
        self._rebuild_bookmarks_ui()
        self.status_label.set_text(f"Added to Personal Toolbar: {title}")

    def _populate_bookmark_menu(
        self,
        menu: Gtk.Menu,
        items: list[tuple[str, str, str]],
        strip_prefix: str = "",
        folders: list[str] | None = None,
    ) -> None:
        submenus: dict[tuple[str, ...], Gtk.Menu] = {}
        root_items: list[tuple[str, str]] = []
        folder_items: list[tuple[str, str, tuple[str, ...]]] = []
        folder_only_paths: list[tuple[str, ...]] = []

        def ensure_submenu(parts: tuple[str, ...]) -> Gtk.Menu:
            target = menu
            prefix: tuple[str, ...] = ()
            for part in parts:
                prefix = (*prefix, part)
                if prefix not in submenus:
                    sub = Gtk.Menu()
                    item = Gtk.MenuItem(label=part)
                    item.set_submenu(sub)
                    target.append(item)
                    submenus[prefix] = sub
                target = submenus[prefix]
            return target

        if folders:
            for folder in folders:
                rel = folder
                if strip_prefix:
                    if rel == strip_prefix:
                        rel = ""
                    elif rel.startswith(f"{strip_prefix}/"):
                        rel = rel[len(strip_prefix) + 1:]
                    else:
                        continue
                parts = tuple(p.strip() for p in rel.split("/") if p.strip())
                if parts and parts not in folder_only_paths:
                    folder_only_paths.append(parts)

        for lbl, uri, folder in items:
            rel = folder
            if strip_prefix:
                if rel == strip_prefix:
                    rel = ""
                elif rel.startswith(f"{strip_prefix}/"):
                    rel = rel[len(strip_prefix) + 1:]
                else:
                    continue
            parts = tuple(p.strip() for p in rel.split("/") if p.strip())
            if not parts:
                root_items.append((lbl, uri))
            else:
                folder_items.append((lbl, uri, parts))

        for lbl, uri in root_items:
            self._add_mi(menu, lbl, lambda _w, u=uri: self.open_uri(u))

        if root_items and (folder_items or folder_only_paths):
            menu.append(Gtk.SeparatorMenuItem())

        # Ensure Personal Toolbar Folder sits cleanly above category folders if present at root
        ordered_paths: list[tuple[str, ...]] = []
        if not strip_prefix and (PERSONAL_TOOLBAR_FOLDER,) in folder_only_paths:
            ordered_paths.append((PERSONAL_TOOLBAR_FOLDER,))
        for p in folder_only_paths:
            if p not in ordered_paths:
                ordered_paths.append(p)
        for _lbl, _uri, p in folder_items:
            if p not in ordered_paths:
                ordered_paths.append(p)

        for p in ordered_paths:
            ensure_submenu(p)
            if not strip_prefix and p == (PERSONAL_TOOLBAR_FOLDER,) and len(ordered_paths) > 1:
                menu.append(Gtk.SeparatorMenuItem())

        for lbl, uri, parts in folder_items:
            target = ensure_submenu(parts)
            self._add_mi(target, lbl, lambda _w, u=uri: self.open_uri(u))

        # Mark empty folders explicitly so they remain discoverable in GTK menus
        for sub in submenus.values():
            if not sub.get_children():
                empty_mi = Gtk.MenuItem(label="(Empty)")
                empty_mi.set_sensitive(False)
                sub.append(empty_mi)

    def _rebuild_bookmarks_ui(self) -> None:
        # 1. Personal toolbar buttons: ONLY items inside 'Personal Toolbar Folder' + its direct subfolders
        for child in list(self.personal_bar.get_children()):
            if child is not self.personal_bar_grippy:
                self.personal_bar.remove(child)

        links_sw = Gtk.ScrolledWindow()
        links_sw.set_policy(Gtk.PolicyType.AUTOMATIC, Gtk.PolicyType.NEVER)
        links_sw.set_shadow_type(Gtk.ShadowType.NONE)
        if hasattr(links_sw, "set_propagate_natural_height"):
            links_sw.set_propagate_natural_height(True)
        if hasattr(links_sw, "set_propagate_natural_width"):
            links_sw.set_propagate_natural_width(False)

        self.personal_icon_widgets = []
        links_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=2)
        seen_subfolders: list[str] = []

        for f in self.bookmark_folders:
            if f.startswith(f"{PERSONAL_TOOLBAR_FOLDER}/"):
                sub = f[len(PERSONAL_TOOLBAR_FOLDER) + 1:].split("/", 1)[0]
                if sub and sub not in seen_subfolders:
                    seen_subfolders.append(sub)

        for idx, (label, uri, folder) in enumerate(self.bookmarks):
            if folder == PERSONAL_TOOLBAR_FOLDER:
                short_lbl = label if len(label) <= 22 else f"{label[:19]}..."
                btn = Gtk.Button()
                btn.set_relief(Gtk.ReliefStyle.NONE)
                btn.set_tooltip_text(f"{uri} (Right-click to remove)")
                btn.get_style_context().add_class("mozzo-toolbtn")
                btn_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
                icon_key = "Pen"
                icon_img = Gtk.Image()
                self.personal_icon_widgets.append((icon_img, icon_key))
                btn_box.pack_start(icon_img, False, False, 0)
                btn_box.pack_start(Gtk.Label(label=short_lbl), False, False, 0)
                btn.add(btn_box)
                btn.connect("clicked", lambda _w, u=uri: self.open_uri(u))
                btn.connect("button-press-event", self._on_shortcut_button_press, idx, label, uri)
                links_box.pack_start(btn, False, False, 0)
            elif folder.startswith(f"{PERSONAL_TOOLBAR_FOLDER}/"):
                sub = folder[len(PERSONAL_TOOLBAR_FOLDER) + 1:].split("/", 1)[0]
                if sub and sub not in seen_subfolders:
                    seen_subfolders.append(sub)

        for sub_name in seen_subfolders:
            short_f = sub_name if len(sub_name) <= 20 else f"{sub_name[:17]}..."
            full_prefix = f"{PERSONAL_TOOLBAR_FOLDER}/{sub_name}"
            fbtn = Gtk.MenuButton()
            fbtn.set_relief(Gtk.ReliefStyle.NONE)
            fbtn.set_tooltip_text(f"Folder: {sub_name}")
            fbtn.get_style_context().add_class("mozzo-toolbtn")
            fbox = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
            f_img = Gtk.Image()
            self.personal_icon_widgets.append((f_img, "BookmarksFolder"))
            fbox.pack_start(f_img, False, False, 0)
            fbox.pack_start(Gtk.Label(label=short_f), False, False, 0)
            fbtn.add(fbox)
            fmenu = Gtk.Menu()
            self._populate_bookmark_menu(fmenu, self.bookmarks, strip_prefix=full_prefix, folders=self.bookmark_folders)
            fmenu.show_all()
            fbtn.set_popup(fmenu)
            links_box.pack_start(fbtn, False, False, 0)

        links_sw.add(links_box)
        self.personal_bar.pack_start(links_sw, True, True, 0)

        manage_btn = Gtk.Button(label="Edit...")
        manage_btn.set_relief(Gtk.ReliefStyle.NONE)
        manage_btn.set_tooltip_text("Manage Bookmarks & Folders (Add / Edit / Delete / Import / Export)")
        manage_btn.get_style_context().add_class("mozzo-toolbtn")
        manage_btn.connect("clicked", self._on_manage_bookmarks_dialog)
        self.personal_bar.pack_end(manage_btn, False, False, 0)

        add_btn = Gtk.Button(label="+")
        add_btn.set_relief(Gtk.ReliefStyle.NONE)
        add_btn.set_tooltip_text("Add Current Page to Bookmarks (Ctrl+D)")
        add_btn.get_style_context().add_class("mozzo-toolbtn")
        add_btn.connect("clicked", self._on_add_bookmark_dialog)
        self.personal_bar.pack_end(add_btn, False, False, 0)
        self.personal_bar.show_all()
        self._apply_personal_icons()

        # 2. Bookmarks dropdown menu (Netscape style: Add / Edit / folders including Personal Toolbar Folder & Time Capsule)
        for child in list(self.bm_menu.get_children()):
            self.bm_menu.remove(child)
        self._add_mi(self.bm_menu, "Add Bookmark... (Ctrl+D)", self._on_add_bookmark_dialog)
        self._add_mi(self.bm_menu, "Edit Bookmarks... (Ctrl+B)", self._on_manage_bookmarks_dialog)
        self.bm_menu.append(Gtk.SeparatorMenuItem())
        self._populate_bookmark_menu(self.bm_menu, self.bookmarks, folders=self.bookmark_folders)
        self.bm_menu.append(Gtk.SeparatorMenuItem())
        self._add_mi(self.bm_menu, "Import Bookmarks (HTML)...", self._on_import_bookmarks)
        self._add_mi(self.bm_menu, "Export Bookmarks (HTML)...", self._on_export_bookmarks)
        self._add_mi(self.bm_menu, "Open bookmarks.html Page", lambda *_: self.open_uri(BOOKMARKS_FILE.as_uri()))
        self.bm_menu.show_all()

        # 3. Communicator menu
        for child in list(self.comm_menu.get_children()):
            self.comm_menu.remove(child)
        self._add_mi(self.comm_menu, "Add Bookmark... (Ctrl+D)", self._on_add_bookmark_dialog)
        self._add_mi(self.comm_menu, "Manage Bookmarks & Folders... (Ctrl+B)", self._on_manage_bookmarks_dialog)
        self._add_mi(self.comm_menu, "Import Bookmarks (Firefox/Chrome HTML)...", self._on_import_bookmarks)
        self._add_mi(self.comm_menu, "Export Bookmarks (Firefox/Chrome HTML)...", self._on_export_bookmarks)
        self.comm_menu.append(Gtk.SeparatorMenuItem())
        self._populate_bookmark_menu(self.comm_menu, self.bookmarks, folders=self.bookmark_folders)
        self.comm_menu.append(Gtk.SeparatorMenuItem())
        self._add_mi(self.comm_menu, "Security & Cert Info (Ctrl+Shift+I)", self._on_page_info)
        self.comm_menu.show_all()

    def _on_shortcut_button_press(self, _widget, event, idx: int, label: str, uri: str) -> bool:
        if event.button != 3:
            return False
        menu = Gtk.Menu()
        self._add_mi(menu, f"Open {label}", lambda *_: self.open_uri(uri))
        self._add_mi(menu, f"Remove \"{label}\"", lambda *_: self._remove_bookmark_at(idx))
        menu.append(Gtk.SeparatorMenuItem())
        self._add_mi(menu, "Manage Shortcuts & Folders...", self._on_manage_bookmarks_dialog)
        menu.show_all()
        menu.popup_at_pointer(event)
        return True

    def _remove_bookmark_at(self, idx: int) -> None:
        if 0 <= idx < len(self.bookmarks):
            removed_label, _uri, _folder = self.bookmarks.pop(idx)
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
            self.status_label.set_text(f"Shortcut removed: {removed_label}")

    @staticmethod
    def _combo_entry_text(combo: Gtk.ComboBoxText) -> str:
        child = combo.get_child()
        if isinstance(child, Gtk.Entry):
            return child.get_text()
        return combo.get_active_text() or ""

    def _make_folder_combo(self, initial: str = "") -> Gtk.ComboBoxText:
        combo = Gtk.ComboBoxText.new_with_entry()
        combo.append_text("")
        for f in self._existing_folders():
            combo.append_text(f)
        entry = combo.get_child()
        if isinstance(entry, Gtk.Entry):
            entry.set_placeholder_text("Personal Toolbar Folder, folder name, or blank for menu root")
            entry.set_text(initial)
        return combo

    def _on_add_bookmark_dialog(self, *_) -> None:
        dlg = Gtk.Dialog(title="Add Bookmark", transient_for=self, flags=0)
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, "Add", Gtk.ResponseType.OK)
        dlg.set_default_size(430, 175)
        box = dlg.get_content_area()
        box.set_spacing(8)
        box.set_border_width(12)

        grid = Gtk.Grid(column_spacing=8, row_spacing=8)
        grid.attach(Gtk.Label(label="Name:", xalign=0), 0, 0, 1, 1)
        name_entry = Gtk.Entry()
        default_title = (self.webview.get_title() or "").strip() or self.current_uri
        if len(default_title) > 28:
            default_title = default_title[:25] + "..."
        name_entry.set_text(default_title)
        name_entry.set_hexpand(True)
        grid.attach(name_entry, 1, 0, 1, 1)

        grid.attach(Gtk.Label(label="URL:", xalign=0), 0, 1, 1, 1)
        url_entry = Gtk.Entry()
        url_entry.set_text(self.current_uri)
        url_entry.set_hexpand(True)
        grid.attach(url_entry, 1, 1, 1, 1)

        grid.attach(Gtk.Label(label="Folder:", xalign=0), 0, 2, 1, 1)
        folder_combo = self._make_folder_combo(PERSONAL_TOOLBAR_FOLDER)
        folder_combo.set_hexpand(True)
        grid.attach(folder_combo, 1, 2, 1, 1)

        box.add(grid)
        dlg.show_all()
        resp = dlg.run()
        label = name_entry.get_text().strip()
        uri = self._normalize_bookmark_url(url_entry.get_text())
        folder = self._normalize_folder(self._combo_entry_text(folder_combo))
        dlg.destroy()

        if resp == Gtk.ResponseType.OK and label and uri:
            if folder and folder not in self.bookmark_folders:
                self.bookmark_folders.append(folder)
            self.bookmarks.append((label, uri, folder))
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
            target_msg = f"{label} ({folder})" if folder else label
            self.status_label.set_text(f"Bookmark added: {target_msg}")

    def _edit_bookmark_dialog(self, parent: Gtk.Window, idx: int) -> bool:
        if not (0 <= idx < len(self.bookmarks)):
            return False
        cur_lbl, cur_uri, cur_folder = self.bookmarks[idx]
        dlg = Gtk.Dialog(title="Edit Shortcut", transient_for=parent, flags=0)
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_default_size(430, 175)
        box = dlg.get_content_area()
        box.set_spacing(8)
        box.set_border_width(12)

        grid = Gtk.Grid(column_spacing=8, row_spacing=8)
        grid.attach(Gtk.Label(label="Name:", xalign=0), 0, 0, 1, 1)
        name_entry = Gtk.Entry()
        name_entry.set_text(cur_lbl)
        name_entry.set_hexpand(True)
        grid.attach(name_entry, 1, 0, 1, 1)

        grid.attach(Gtk.Label(label="URL:", xalign=0), 0, 1, 1, 1)
        url_entry = Gtk.Entry()
        url_entry.set_text(cur_uri)
        url_entry.set_hexpand(True)
        grid.attach(url_entry, 1, 1, 1, 1)

        grid.attach(Gtk.Label(label="Folder:", xalign=0), 0, 2, 1, 1)
        folder_combo = self._make_folder_combo(cur_folder)
        folder_combo.set_hexpand(True)
        grid.attach(folder_combo, 1, 2, 1, 1)

        box.add(grid)
        dlg.show_all()
        resp = dlg.run()
        new_lbl = name_entry.get_text().strip()
        new_uri = self._normalize_bookmark_url(url_entry.get_text())
        new_folder = self._normalize_folder(self._combo_entry_text(folder_combo))
        dlg.destroy()

        if resp == Gtk.ResponseType.OK and new_lbl and new_uri:
            if new_folder and new_folder not in self.bookmark_folders:
                self.bookmark_folders.append(new_folder)
            self.bookmarks[idx] = (new_lbl, new_uri, new_folder)
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
            return True
        return False

    def _on_manage_bookmarks_dialog(self, *_) -> None:
        dlg = Gtk.Dialog(title="Manage Shortcuts & Folders", transient_for=self, flags=0)
        dlg.add_buttons("Reset Defaults", Gtk.ResponseType.APPLY, "Close", Gtk.ResponseType.CLOSE)
        dlg.set_default_size(560, 390)

        area = dlg.get_content_area()
        area.set_spacing(8)
        area.set_border_width(10)

        sw = Gtk.ScrolledWindow()
        sw.set_vexpand(True)
        listbox = Gtk.ListBox()
        listbox.set_selection_mode(Gtk.SelectionMode.NONE)
        sw.add(listbox)
        area.add(sw)

        def refresh_folder_choices() -> None:
            cur_text = self._combo_entry_text(new_folder)
            new_folder.remove_all()
            new_folder.append_text("")
            for f in self._existing_folders():
                new_folder.append_text(f)
            entry = new_folder.get_child()
            if isinstance(entry, Gtk.Entry):
                entry.set_text(cur_text)

        def populate_rows() -> None:
            for child in list(listbox.get_children()):
                listbox.remove(child)
            for idx, (lbl, uri, folder) in enumerate(self.bookmarks):
                row_box = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
                row_box.set_border_width(4)
                txt = Gtk.Label(xalign=0)
                folder_tag = f"<i>[{GLib.markup_escape_text(folder)}]</i>  " if folder else ""
                txt.set_markup(
                    f"{folder_tag}<b>{GLib.markup_escape_text(lbl)}</b>  <small>{GLib.markup_escape_text(uri)}</small>"
                )
                txt.set_ellipsize(3)  # Pango.EllipsizeMode.END
                row_box.pack_start(txt, True, True, 0)
                del_btn = Gtk.Button(label="Delete")
                del_btn.connect("clicked", lambda _w, i=idx: on_delete(i))
                edit_btn = Gtk.Button(label="Edit")
                edit_btn.connect("clicked", lambda _w, i=idx: on_edit(i))
                row_box.pack_end(del_btn, False, False, 0)
                row_box.pack_end(edit_btn, False, False, 0)
                listbox.add(row_box)
            listbox.show_all()
            refresh_folder_choices()

        def on_edit(idx: int) -> None:
            if self._edit_bookmark_dialog(dlg, idx):
                populate_rows()

        def on_delete(idx: int) -> None:
            self._remove_bookmark_at(idx)
            populate_rows()

        add_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        new_folder = Gtk.ComboBoxText.new_with_entry()
        f_entry = new_folder.get_child()
        if isinstance(f_entry, Gtk.Entry):
            f_entry.set_placeholder_text("Folder (opt.)")
            f_entry.set_width_chars(12)
        new_name = Gtk.Entry()
        new_name.set_placeholder_text("Shortcut name")
        new_url = Gtk.Entry()
        new_url.set_placeholder_text("https://...")
        new_url.set_hexpand(True)
        add_btn = Gtk.Button(label="Add")

        def on_add(*_) -> None:
            lbl = new_name.get_text().strip()
            raw_u = new_url.get_text().strip()
            if not lbl or not raw_u:
                return
            uri = self._normalize_bookmark_url(raw_u)
            folder = self._normalize_folder(self._combo_entry_text(new_folder))
            if folder and folder not in self.bookmark_folders:
                self.bookmark_folders.append(folder)
            self.bookmarks.append((lbl, uri, folder))
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
            new_name.set_text("")
            new_url.set_text("")
            populate_rows()

        add_btn.connect("clicked", on_add)
        add_row.pack_start(new_folder, False, False, 0)
        add_row.pack_start(new_name, False, False, 0)
        add_row.pack_start(new_url, True, True, 0)
        add_row.pack_start(add_btn, False, False, 0)
        area.add(add_row)

        def on_sort_alpha(*_) -> None:
            self.bookmarks.sort(key=lambda item: (item[2].lower(), item[0].lower()))
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
            populate_rows()
            self.status_label.set_text("Shortcuts sorted alphabetically (A-Z).")

        io_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        sort_btn = Gtk.Button(label="Sort A-Z")
        sort_btn.connect("clicked", on_sort_alpha)
        import_btn = Gtk.Button(label="Import HTML (Firefox / Chromium)...")
        import_btn.connect("clicked", lambda *_: (self._on_import_bookmarks(parent=dlg), populate_rows()))
        export_btn = Gtk.Button(label="Export HTML...")
        export_btn.connect("clicked", lambda *_: self._on_export_bookmarks(parent=dlg))
        io_row.pack_start(sort_btn, False, False, 0)
        io_row.pack_start(import_btn, False, False, 0)
        io_row.pack_start(export_btn, False, False, 0)
        area.add(io_row)

        populate_rows()
        dlg.show_all()
        while True:
            resp = dlg.run()
            if resp == Gtk.ResponseType.APPLY:
                self.bookmark_folders = list(DEFAULT_BOOKMARK_FOLDERS)
                self.bookmarks = list(DEFAULT_BOOKMARKS)
                self._save_bookmarks()
                self._rebuild_bookmarks_ui()
                populate_rows()
            else:
                break
        dlg.destroy()

    def _on_import_bookmarks(self, *_args, parent: Gtk.Window | None = None) -> None:
        dlg = Gtk.FileChooserDialog(
            title="Import Bookmarks (Firefox / Chromium HTML)",
            transient_for=parent or self,
            action=Gtk.FileChooserAction.OPEN,
        )
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_OPEN, Gtk.ResponseType.OK)
        flt = Gtk.FileFilter()
        flt.set_name("Bookmarks HTML (*.html, *.htm)")
        flt.add_pattern("*.html")
        flt.add_pattern("*.htm")
        dlg.add_filter(flt)
        resp = dlg.run()
        filename = dlg.get_filename()
        dlg.destroy()
        if resp != Gtk.ResponseType.OK or not filename:
            return
        try:
            raw_html = Path(filename).read_text(encoding="utf-8", errors="replace")
            parser = _BookmarkHTMLParser()
            parser.feed(raw_html)
            parser.close()
        except OSError as exc:
            self.status_label.set_text(f"Import failed: {exc}")
            return

        existing_keys = {(uri, folder) for _lbl, uri, folder in self.bookmarks}
        folders_added = 0
        for raw_f in parser.folders:
            nf = self._normalize_folder(raw_f)
            if nf and nf not in self.bookmark_folders:
                self.bookmark_folders.append(nf)
                folders_added += 1
        added = 0
        for lbl, uri, folder in parser.items:
            norm = self._normalize_bookmark_url(uri)
            norm_folder = self._normalize_folder(folder)
            if norm_folder and norm_folder not in self.bookmark_folders:
                self.bookmark_folders.append(norm_folder)
                folders_added += 1
            if (norm, norm_folder) not in existing_keys:
                self.bookmarks.append((lbl, norm, norm_folder))
                existing_keys.add((norm, norm_folder))
                added += 1
        if added > 0 or folders_added > 0:
            self._save_bookmarks()
            self._rebuild_bookmarks_ui()
        self.status_label.set_text(
            f"Imported {added} bookmarks from {Path(filename).name}."
            if added > 0
            else f"No new bookmarks found in {Path(filename).name}."
        )

    def _on_export_bookmarks(self, *_args, parent: Gtk.Window | None = None) -> None:
        dlg = Gtk.FileChooserDialog(
            title="Export Bookmarks (Netscape / Firefox / Chromium HTML)",
            transient_for=parent or self,
            action=Gtk.FileChooserAction.SAVE,
        )
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_do_overwrite_confirmation(True)
        dlg.set_current_name("bookmarks.html")
        resp = dlg.run()
        filename = dlg.get_filename()
        dlg.destroy()
        if resp != Gtk.ResponseType.OK or not filename:
            return

        try:
            Path(filename).write_text(self._build_bookmarks_html(), encoding="utf-8")
            self.status_label.set_text(f"Exported {len(self.bookmarks)} bookmarks to {Path(filename).name}.")
        except OSError as exc:
            self.status_label.set_text(f"Export failed: {exc}")

    def _load_about_mozzo(self) -> None:
        self._loading_internal = True
        self.current_uri = "about:mozzo"
        if self.url_entry.get_text() != "about:mozzo":
            self.url_entry.set_text("about:mozzo")
        bg = "#c0c0c0" if self.retro_mode else "#ffffff"
        fg = "#000000" if self.retro_mode else "#0f172a"
        font = "'Times New Roman', Georgia, serif" if self.retro_mode else "system-ui, sans-serif"
        icon_border = "0" if not self.retro_mode else "1px solid #404040"
        icon_radius = "12px" if not self.retro_mode else "0"
        icon_tag = '<div style="width:84px;height:84px;background:#093B42;color:#fff;font-size:48px;display:flex;align-items:center;justify-content:center;">M</div>'
        if ICON_FILE.exists():
            try:
                b64 = base64.b64encode(ICON_FILE.read_bytes()).decode("ascii")
                icon_tag = (
                    f'<img src="data:image/svg+xml;base64,{b64}" width="84" height="84" '
                    f'style="background:#093B42;border:{icon_border};border-radius:{icon_radius};display:block;" />'
                )
            except OSError:
                pass
        if self.retro_mode:
            html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Mozzo Navigator</title></head>
<body style="background:#c0c0c0;color:#000000;font-family:'Times New Roman',Georgia,serif;max-width:780px;margin:22px auto;padding:0 20px;line-height:1.45;">
  <div style="text-align:center;font-size:19px;font-weight:bold;margin-bottom:20px;">Mozzo Navigator v{APP_VERSION} (Linux GTK3)</div>
  <div style="display:flex;gap:24px;align-items:flex-start;margin-bottom:18px;">
    <div style="flex-shrink:0;text-align:center;">
      <div style="width:86px;height:86px;background:#093B42;border:1px solid #000000;display:flex;align-items:center;justify-content:center;overflow:hidden;">
        {icon_tag}
      </div>
      <div style="letter-spacing:0.25em;font-size:14px;margin-top:8px;">MOZZO</div>
    </div>
    <div style="font-size:13px;">
      <p style="margin:0 0 10px;">Copyright &copy; 2026 Mozzo Navigator Project, All Rights Reserved.</p>
      <p style="margin:0 0 10px;">Lightweight Linux browser built in Python + GTK3 + WebKit2GTK for older PCs with limited RAM and full modern JavaScript / AI chat support.</p>
      <p style="margin:0;">Click any left grippy handle (&#x25BE;) to collapse toolbars into the slim dock row, or switch back to Modern GTK3 via <em>View &rarr; Classic 90s Navigator CSS</em>.</p>
    </div>
  </div>
  <hr style="border:0;border-top:1px solid #808080;border-bottom:1px solid #ffffff;margin:14px 0 18px;" />
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 24px;font-size:12px;">
    <div style="display:flex;gap:10px;align-items:flex-start;">
      <span style="padding:3px 6px;background:#ffffff;border:1px solid #000000;font-family:monospace;font-weight:bold;">WebKit2</span>
      <span>Shared WebKit2GTK secondary process &amp; persistent SQLite CookieManager for modern webmail and AI chats.</span>
    </div>
    <div style="display:flex;gap:10px;align-items:flex-start;">
      <span style="padding:3px 6px;background:#ffffff;border:1px solid #000000;font-family:monospace;font-weight:bold;">LowRAM</span>
      <span>Designed for 1 GB+ RAM machines with document-viewer cache and automatic memory-pressure release.</span>
    </div>
    <div style="display:flex;gap:10px;align-items:flex-start;">
      <span style="padding:3px 6px;background:#ffffff;border:1px solid #000000;font-family:monospace;font-weight:bold;">AdBlock</span>
      <span>Native UserContentFilterStore (filters.json) {"ACTIVE" if self.adblock_enabled else "PAUSED"} · Alt+I toggles heavy images.</span>
    </div>
    <div style="display:flex;gap:10px;align-items:flex-start;">
      <span style="padding:3px 6px;background:#ffffff;border:1px solid #000000;font-family:monospace;font-weight:bold;">Links</span>
      <span><a href="https://chatgpt.com/">ChatGPT</a> · <a href="https://duck.ai/">Duck.ai</a> · <a href="https://lite.duckduckgo.com/lite/">DuckDuckGo Lite</a> · <a href="https://www.google.com/ai">Google AI</a> · <a href="https://www.perplexity.ai/">Perplexity</a> · <a href="about:memory">Memory</a></span>
    </div>
  </div>
</body></html>"""
        else:
            html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Mozzo Navigator</title></head>
<body style="background:{bg};color:{fg};font-family:{font};max-width:720px;margin:28px auto;padding:0 18px;line-height:1.5;">
  <div style="display:flex;gap:20px;align-items:center;padding-bottom:14px;">
    {icon_tag}
    <div>
      <h1 style="margin:0;font-size:22px;">Mozzo Navigator v{APP_VERSION} (Linux GTK3)</h1>
      <p style="margin:4px 0 0;font-size:13px;">Lightweight WebKit2GTK browser for older Linux PCs &amp; modern AI chats.</p>
    </div>
  </div>
  <hr style="border:0;border-top:1px solid #808080;border-bottom:1px solid #ffffff;margin:6px 0 14px;" />
  <p style="font-size:13px;">Copyright &copy; 2026 Mozzo Navigator Project &mdash; Python + GTK3 + WebKit2GTK.</p>
  <ul style="font-size:13px;padding-left:18px;">
    <li><strong>Low-RAM Engine:</strong> Shared WebKit2 process, minimal document-viewer cache, WebGL off by default.</li>
    <li><strong>90s Theme:</strong> Toggle <em>View &rarr; Classic 90s Navigator CSS</em> anytime.</li>
    <li><strong>Toolbar Grippies:</strong> Click ▾ on any bar to collapse it into the slim ▸ dock row.</li>
  </ul>
  <p style="font-size:13px;">Quick links: <a href="https://chatgpt.com/">ChatGPT</a> · <a href="https://duck.ai/">Duck.ai</a> · <a href="https://lite.duckduckgo.com/lite/">DuckDuckGo Lite</a> · <a href="https://www.google.com/ai">Google AI</a> · <a href="https://www.perplexity.ai/">Perplexity</a> · <a href="about:memory">Memory &amp; Security</a> · <a href="https://github.com/legacy-craft/mozzo-navigator">GitHub</a></p>
</body></html>"""
        self.webview.load_html(html, "about:blank")

    def _load_about_memory(self) -> None:
        self._loading_internal = True
        self.current_uri = "about:memory"
        if self.url_entry.get_text() != "about:memory":
            self.url_entry.set_text("about:memory")
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_WEBKIT
        cookie_mode = "No-Third-Party" if self.block_third_party_cookies else "SSO-Compatible (Adblock Active)"
        html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Mozzo Memory &amp; Security</title></head>
<body style="background:#ffffff;color:#0f172a;font-family:system-ui,sans-serif;max-width:700px;margin:24px auto;padding:0 16px;">
  <h2>Memory, Traffic &amp; Security Status (v{APP_VERSION})</h2>
  <table border="1" cellspacing="0" cellpadding="8" style="border-collapse:collapse;width:100%;font-size:13px;border-color:#cbd5e1;">
    <tr><td><strong>Process Model</strong></td><td>{"Ephemeral Private (RAM only, 0 disk writes)" if self.private_mode else "SHARED_SECONDARY_PROCESS (1 WebKit process)"}</td></tr>
    <tr><td><strong>Cache Model</strong></td><td>DOCUMENT_VIEWER (page cache disabled)</td></tr>
    <tr><td><strong>Adblock Filter</strong></td><td>{"Active (filters.json)" if self.adblock_enabled else "Paused"}</td></tr>
    <tr><td><strong>Images / WebGL</strong></td><td>Images {"ON" if self.images_enabled else "Blocked"} · WebGL {"ON" if self.webgl_enabled else "OFF"}</td></tr>
    <tr><td><strong>Compositing</strong></td><td>{GLib.markup_escape_text("Disabled (SW)" if self.legacy_gpu_mode else "On-Demand")}{f" · {GLib.markup_escape_text(LEGACY_GPU_REASON)}" if LEGACY_GPU_REASON else ""}</td></tr>
    <tr><td><strong>TLS &amp; Sandbox</strong></td><td>TLSErrorsPolicy.FAIL · Sandbox: {GLib.markup_escape_text(self.sandbox_status)} · Cookies: {cookie_mode}</td></tr>
    <tr><td><strong>HTTP User-Agent</strong></td><td style="font-family:monospace;font-size:12px;">{GLib.markup_escape_text(ua)}</td></tr>
  </table>
</body></html>"""
        self.webview.load_html(html, "about:blank")

    def _on_create_webview(self, wv: WebKit2.WebView, _navigation_action) -> WebKit2.WebView:
        popup = MozzoNavigatorWindow(
            self.get_application(),
            related_view=wv,
            load_initial=False,
            private_mode=self.private_mode,
        )
        return popup.webview

    def _on_decide_policy(self, _wv, decision, decision_type) -> bool:
        if decision_type == WebKit2.PolicyDecisionType.NAVIGATION_ACTION and not self._loading_internal:
            nav_action = decision.get_navigation_action()
            uri = nav_action.get_request().get_uri()
            if uri == "about:memory" and self.current_uri != "about:memory":
                decision.ignore()
                GLib.idle_add(self._load_about_memory)
                return True
            if uri == "about:mozzo" and self.current_uri != "about:mozzo":
                decision.ignore()
                GLib.idle_add(self._load_about_mozzo)
                return True
        elif decision_type == WebKit2.PolicyDecisionType.RESPONSE:
            if hasattr(decision, "is_mime_type_supported") and not decision.is_mime_type_supported():
                decision.download()
                return True
        return False

    def _active_window(self) -> "MozzoNavigatorWindow":
        app = self.get_application()
        if app is not None:
            win = app.get_active_window()
            if isinstance(win, MozzoNavigatorWindow):
                return win
        return self

    def _on_download_started(self, _ctx: WebKit2.WebContext, download: WebKit2.Download) -> None:
        download.connect("decide-destination", self._on_download_decide_destination)
        download.connect("notify::estimated-progress", self._on_download_progress)
        download.connect("finished", self._on_download_finished)
        download.connect("failed", self._on_download_failed)

    def _on_download_decide_destination(self, download: WebKit2.Download, suggested_filename: str) -> bool:
        win = self._active_window()
        dl_dir = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOWNLOAD)
        if not dl_dir:
            dl_dir = str(Path.home() / "Downloads")
        if not Path(dl_dir).is_dir():
            dl_dir = str(Path.home())

        safe_name = (suggested_filename or "").strip()
        if not safe_name:
            try:
                req_uri = download.get_request().get_uri() or ""
                tail = Path(urllib.parse.urlparse(req_uri).path).name
                safe_name = urllib.parse.unquote(tail) or "download"
            except Exception:
                safe_name = "download"

        dlg = Gtk.FileChooserDialog(
            title="Save File",
            transient_for=win,
            action=Gtk.FileChooserAction.SAVE,
        )
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_do_overwrite_confirmation(True)
        dlg.set_current_folder(dl_dir)
        dlg.set_current_name(safe_name)
        resp = dlg.run()
        filename = dlg.get_filename()
        dlg.destroy()

        if resp == Gtk.ResponseType.OK and filename:
            dest_uri = Path(filename).resolve().as_uri()
            download.set_destination(dest_uri)
            win.status_label.set_text(f"Downloading {Path(filename).name}...")
            return True

        download.cancel()
        win.status_label.set_text("Download cancelled.")
        return True

    def _on_download_progress(self, download: WebKit2.Download, _pspec) -> None:
        win = self._active_window()
        pct = int(download.get_estimated_progress() * 100)
        dest = download.get_destination() or ""
        name = Path(urllib.parse.unquote(dest)).name or "file"
        win.status_label.set_text(f"Downloading {name}: {pct}%")

    def _on_download_finished(self, download: WebKit2.Download) -> None:
        win = self._active_window()
        dest = download.get_destination() or ""
        name = Path(urllib.parse.unquote(dest)).name or "file"
        win.status_label.set_text(f"Download complete: {name}")

    def _on_download_failed(self, _download: WebKit2.Download, error) -> None:
        win = self._active_window()
        msg = getattr(error, "message", str(error))
        if "cancelled" not in msg.lower():
            win.status_label.set_text(f"Download failed: {msg}")

    def _on_window_destroy(self, *_args) -> None:
        self._stop_throbber()

    def _start_throbber(self) -> None:
        if self._throbber_img is None or self._throbber_pb_bw is None:
            return
        if self._throbber_timer_id == 0:
            self._throbber_bw_active = True
            self._throbber_img.set_from_pixbuf(self._throbber_pb_bw)
            self._throbber_timer_id = GLib.timeout_add(320, self._tick_throbber)

    def _tick_throbber(self) -> bool:
        if not self.is_loading or self._throbber_img is None or self._throbber_pb_color is None:
            self._throbber_timer_id = 0
            self._throbber_bw_active = False
            if self._throbber_img is not None and self._throbber_pb_color is not None:
                self._throbber_img.set_from_pixbuf(self._throbber_pb_color)
            return False
        self._throbber_bw_active = not self._throbber_bw_active
        pb = self._throbber_pb_bw if (self._throbber_bw_active and self._throbber_pb_bw is not None) else self._throbber_pb_color
        self._throbber_img.set_from_pixbuf(pb)
        return True

    def _stop_throbber(self) -> None:
        if self._throbber_timer_id:
            try:
                GLib.source_remove(self._throbber_timer_id)
            except Exception:
                pass
            self._throbber_timer_id = 0
        self._throbber_bw_active = False
        if self._throbber_img is not None and self._throbber_pb_color is not None:
            self._throbber_img.set_from_pixbuf(self._throbber_pb_color)

    def _on_load_failed(self, _wv, _event, _failing_uri: str, _error) -> bool:
        self._loading_internal = False
        self.is_loading = False
        self._stop_throbber()
        self.btn_stop.set_sensitive(False)
        return False

    def _on_load_changed(self, _wv, event) -> None:
        self.btn_back.set_sensitive(self.webview.can_go_back())
        self.btn_fwd.set_sensitive(self.webview.can_go_forward())
        if event == WebKit2.LoadEvent.STARTED:
            self.is_loading = True
            self._start_throbber()
            self.btn_stop.set_sensitive(True)
            self.status_label.set_text(f"Transferring data from {self.current_uri}...")
        elif event == WebKit2.LoadEvent.FINISHED:
            self._loading_internal = False
            self.is_loading = False
            self._stop_throbber()
            self.btn_stop.set_sensitive(False)
            self.status_label.set_text(
                "Private: Done (not saved to disk)." if self.private_mode else "Document: Done."
            )
            uri = self.webview.get_uri() or self.current_uri
            if uri and uri.startswith(("http://", "https://")):
                title = (self.webview.get_title() or "").strip() or uri
                self.session_history = [(t, u) for t, u in self.session_history if u != uri]
                self.session_history.insert(0, (title, uri))
                self.session_history = self.session_history[:15]
                self._rebuild_go_menu()

    def _on_uri_changed(self, wv, _pspec) -> None:
        uri = wv.get_uri()
        if uri and not uri.startswith("about:blank"):
            self.current_uri = uri
            if not self.url_entry.has_focus():
                self.url_entry.set_text(uri)

    def _on_title_changed(self, wv, _pspec) -> None:
        title = (wv.get_title() or "").strip()
        if len(title) > 90:
            title = f"{title[:87]}..."
        prefix = "[Private] " if self.private_mode else ""
        self.set_title(f"{prefix}{title} — Mozzo Navigator" if title else f"{prefix}Mozzo Navigator")

    def _on_permission_request(self, _wv, request) -> bool:
        request.deny()
        self.status_label.set_text("Blocked sensitive site permission request.")
        return True

    def _on_tls_error(self, _wv, failing_uri: str, _cert, errors) -> bool:
        dlg = Gtk.MessageDialog(
            transient_for=self,
            flags=0,
            message_type=Gtk.MessageType.ERROR,
            buttons=Gtk.ButtonsType.OK,
            text="Untrusted HTTPS Certificate Blocked",
        )
        dlg.format_secondary_text(f"Mozzo blocked {failing_uri} due to TLS error flags: {errors}.")
        dlg.run()
        dlg.destroy()
        return True

    def _on_copy_url(self, *_) -> None:
        cb = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)
        cb.set_text(self.url_entry.get_text(), -1)
        self.status_label.set_text("Copied URL to clipboard.")

    def _on_clear_cache(self, *_) -> None:
        self.web_context.get_website_data_manager().clear(
            WebKit2.WebsiteDataTypes.DISK_CACHE | WebKit2.WebsiteDataTypes.MEMORY_CACHE,
            0,
            None,
            None,
            None,
        )
        gc.collect()
        self.status_label.set_text("Cache cleared and gc.collect() completed.")

    def _on_clear_site_data(self, *_) -> None:
        dlg = Gtk.MessageDialog(
            transient_for=self,
            flags=0,
            message_type=Gtk.MessageType.QUESTION,
            buttons=Gtk.ButtonsType.YES_NO,
            text="Clear Cookies & Site Data?",
        )
        dlg.format_secondary_text(
            "This will remove cookies, local storage, and cache in this profile (signed-in sessions will be logged out)."
        )
        resp = dlg.run()
        dlg.destroy()
        if resp != Gtk.ResponseType.YES:
            return
        types = getattr(
            WebKit2.WebsiteDataTypes,
            "ALL",
            WebKit2.WebsiteDataTypes.COOKIES
            | WebKit2.WebsiteDataTypes.LOCAL_STORAGE
            | WebKit2.WebsiteDataTypes.SESSION_STORAGE
            | WebKit2.WebsiteDataTypes.INDEXEDDB_DATABASES
            | WebKit2.WebsiteDataTypes.DISK_CACHE
            | WebKit2.WebsiteDataTypes.MEMORY_CACHE,
        )
        try:
            self.web_context.get_website_data_manager().clear(types, 0, None, None, None)
        except Exception:
            pass
        gc.collect()
        self.status_label.set_text("Cleared cookies, site storage, and cache.")

    def _on_print(self, *_) -> None:
        op = WebKit2.PrintOperation.new(self.webview)
        op.run_dialog(self)

    def _on_save_as(self, *_) -> None:
        res = self.webview.get_main_resource()
        if res is None:
            return
        res.get_data(None, self._save_resource_dialog, None)

    def _save_resource_dialog(self, res, result, _user_data) -> None:
        try:
            raw = res.get_data_finish(result)
        except Exception as exc:
            self.status_label.set_text(f"Save failed: {exc}")
            return

        dlg = Gtk.FileChooserDialog(
            title="Save Page As",
            transient_for=self,
            action=Gtk.FileChooserAction.SAVE,
        )
        dlg.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.OK)
        dlg.set_do_overwrite_confirmation(True)
        dlg.set_current_name("page.html")
        resp = dlg.run()
        filename = dlg.get_filename()
        dlg.destroy()
        if resp == Gtk.ResponseType.OK and filename:
            try:
                Path(filename).write_bytes(raw)
                self.status_label.set_text(f"Saved: {filename}")
            except OSError as exc:
                self.status_label.set_text(f"Save error: {exc}")

    def _on_page_info(self, *_) -> None:
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_WEBKIT
        cookie_mode = "3rd-party cookies blocked" if self.block_third_party_cookies else "SSO cookies allowed"
        dlg = Gtk.MessageDialog(
            transient_for=self,
            flags=0,
            message_type=Gtk.MessageType.INFO,
            buttons=Gtk.ButtonsType.OK,
            text="Page Info & Security",
        )
        dlg.format_secondary_text(
            f"Location: {self.current_uri}\n"
            f"TLS Policy: STRICT FAIL\n"
            f"Sandbox: {self.sandbox_status} · {cookie_mode}\n"
            f"Compositing: {'Disabled (SW)' if self.legacy_gpu_mode else 'On-Demand'}"
            f"{f' ({LEGACY_GPU_REASON})' if LEGACY_GPU_REASON else ''}\n"
            f"Adblock: {'ON' if self.adblock_enabled else 'OFF'}\n"
            f"User-Agent: {ua}"
        )
        dlg.run()
        dlg.destroy()

    def _on_page_source(self, *_) -> None:
        res = self.webview.get_main_resource()
        if res is None:
            return
        res.get_data(None, self._show_source_dialog, None)

    def _show_source_dialog(self, res, result, _user_data) -> None:
        try:
            raw = res.get_data_finish(result)
            text = raw.decode("utf-8", errors="replace")
        except Exception as exc:
            text = f"Unable to read page source: {exc}"

        win = Gtk.Window(title=f"Page Source — {self.current_uri}")
        win.set_transient_for(self)
        win.set_default_size(720, 480)
        sw = Gtk.ScrolledWindow()
        tv = Gtk.TextView()
        tv.set_editable(False)
        tv.set_monospace(True)
        tv.get_buffer().set_text(text)
        sw.add(tv)
        win.add(sw)
        win.show_all()

def _has_dbus_session() -> bool:
    if not os.environ.get("DBUS_SESSION_BUS_ADDRESS"):
        return False
    try:
        Gio.bus_get_sync(Gio.BusType.SESSION, None)
        return True
    except Exception:
        return False


class MozzoApplication(Gtk.Application):
    def __init__(self):
        flags = Gio.ApplicationFlags.HANDLES_OPEN
        if not _has_dbus_session():
            flags |= Gio.ApplicationFlags.NON_UNIQUE
        super().__init__(
            application_id="org.mozzo.Navigator",
            flags=flags,
        )
        saved = _load_settings_dict()
        self.retro_mode = saved.get("retro_mode", "").lower() in ("1", "true", "yes")
        self.retro_css_provider = None
        self._base_css_loaded = False
        self._gc_started = False

    def _ensure_gc_timer(self) -> None:
        if not self._gc_started:
            self._gc_started = True
            GLib.timeout_add_seconds(120, self._periodic_gc)

    @staticmethod
    def _periodic_gc() -> bool:
        gc.collect()
        return True

    def set_retro_mode(self, active: bool, persist: bool = True) -> None:
        self.retro_mode = active
        if persist:
            _save_settings_dict({"retro_mode": "1" if active else "0"})
        screen = Gdk.Screen.get_default()
        if screen is not None:
            if self.retro_css_provider is None:
                self.retro_css_provider = Gtk.CssProvider()
            if active and CSS_FILE.exists():
                self.retro_css_provider.load_from_path(str(CSS_FILE))
                Gtk.StyleContext.add_provider_for_screen(
                    screen, self.retro_css_provider, Gtk.STYLE_PROVIDER_PRIORITY_USER
                )
            else:
                Gtk.StyleContext.remove_provider_for_screen(screen, self.retro_css_provider)
        for win in self.get_windows():
            if isinstance(win, MozzoNavigatorWindow):
                win._apply_retro_state(active)

    def do_activate(self) -> None:
        self._ensure_gc_timer()
        if self.retro_mode and self.retro_css_provider is None:
            self.set_retro_mode(True, persist=False)
        win = self.props.active_window
        if not win:
            win = MozzoNavigatorWindow(self)
        win.present()

    def do_open(self, files, _n_files: int, _hint: str) -> None:
        self._ensure_gc_timer()
        if self.retro_mode and self.retro_css_provider is None:
            self.set_retro_mode(True, persist=False)
        win = self.props.active_window
        if not win:
            win = MozzoNavigatorWindow(self)
        if files:
            uri = files[0].get_uri()
            raw_path = files[0].get_path() or ""
            if uri and not uri.endswith(("/%25u", "/%25U", "/%u", "/%U")) and raw_path not in ("%u", "%U", ""):
                win.open_uri(uri)
        win.present()


if __name__ == "__main__":
    _verify_webkit_runtime()
    app = MozzoApplication()
    sys.exit(app.run(sys.argv))
