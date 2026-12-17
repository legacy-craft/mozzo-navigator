# Mozzo Navigator

![License](https://img.shields.io/badge/License-GPLv3-blue.svg)
![Platform](https://img.shields.io/badge/Platform-Linux%20i386-0078D6.svg)
![Development](https://img.shields.io/badge/Development-AI--Assisted-lightgrey.svg)

Dissatisfied with existing browsers on older PCs — modern browsers consume far too much RAM, while legacy browsers like SeaMonkey can no longer open modern websites or AI chats — I created **Mozzo Navigator** with AI assistance.

**Mozzo Navigator** is a lightweight Linux web browser written in **Python 3 + GTK3 + WebKit2GTK**, engineered for low memory usage on older hardware while preserving full modern web compatibility. It starts in a clean **Modern GTK3** theme by default and includes an optional **Classic 90s Netscape Navigator 4.06** CSS theme toggleable anytime from the menu (`View → Classic 90s Navigator CSS`).

## Screenshots

| Modern Look (GTK3 — Default Startup) | Classic 90s Style (Toggleable from View Menu) |
| :---: | :---: |
| ![Mozzo Navigator — Modern GTK3](a.png) | ![Mozzo Navigator — Classic 90s Style](b.png) |

### Real Hardware Test — 2005 AMD Athlon 64 (1 GB RAM · antiX Linux)

Running **Mozzo Navigator** on a **2005 AMD Athlon 64** with **998 MB RAM** on **antiX Linux (minimal-fluxbox)** — **7% CPU**, **267 MB total system RAM** (OS + Fluxbox + Mozzo combined), and **0 B swap** (using Legacy GPU / No-Compositing mode):

![Mozzo Navigator on 2005 Athlon 64 antiX Linux — 7% CPU, 267 MB RAM](antix-athlon64.png)

## Key Features

- **Lightweight Modern Engine (`WebKit2GTK`):** Runs modern websites, webmail (Gmail, Office 365, Telegram Web), and lightweight no-signup AI chats (ChatGPT, Duck.ai, Google AI, Perplexity) with persistent local cookies/sessions stored in `~/.local/share/mozzo-navigator/`.
- **Optimized for Low-RAM PCs:** Single shared web process (`SHARED_SECONDARY_PROCESS`), minimal `DOCUMENT_VIEWER` cache, `MemoryPressureSettings` + periodic `gc.collect()`, and WebGL/smooth-scrolling disabled by default (re-enableable from `View`).
- **Bandwidth & Traffic Saver:** Native ad/tracker blocking (`UserContentFilterStore` + `filters.json`) and instant `Show Images` toggle (`Alt+I`) in `View`.
- **On-Demand 90s Ergonomics:**
  - Clean **Modern GTK3** appearance on startup; instant toggle to `navigator_90s.css` from **View** (saved automatically across restarts).
  - Full classic menu bar (`File`, `Edit`, `View`, `Go`, `Communicator`, `Help`).
  - **Collapsible toolbar grippies** on all three horizontal bars: open bars have a vertical grippy handle on the left, while collapsed bars dock side-by-side as slim chips in one compact row to maximize viewport height on small screens.
- **Security & HTTP Identity:** WebKit sandbox enabled, strict HTTPS certificate validation (`TLSErrorsPolicy.FAIL`), WebRTC disabled, and sensitive hardware permissions denied by default. Third-party cookies can be toggled via `View → Block Third-Party Cookies` (allowed by default for Gmail/Office 365 SSO compatibility while trackers remain blocked by `filters.json`). Uses a standard **Firefox 136 Linux** User-Agent (switchable to **Safari 18 WebKit** in `View`).
- **Zero-Idle-Overhead Essentials:** Ephemeral **Private Window** (`File → New Private Window`, `Ctrl+Shift+N`), native file downloads (`~/Downloads`), **Custom Home Page** (`Edit → Set Custom Home Page...`), **Configurable Search Engine** (`Edit → Set Search Engine...` — DuckDuckGo Lite, Qwant EU, Ecosia EU, Startpage EU, Google, or custom URL), native **Netscape `bookmarks.html`** (`Personal Toolbar Folder` pinned to the bar, classic Netscape category folders with FOSS resources & a `Time Capsule` Wayback folder, **Location icon Drag & Drop** onto the Personal Toolbar, and Firefox/Chromium HTML Import & Export), **RAM-only Session History** (last 15 pages in `Go`), and **Clear Cookies & Site Data...** in `Edit`.
- **Multilingual UI & Web `Accept-Language`:** Automatically follows your Linux system locale (`English`, `Français`, `Italiano`, `Español`, `Deutsch`, `Svenska`; English fallback for other locales) and lets you switch live anytime from `View → Language` (saved across restarts).

## Minimum System Requirements

- **Minimum RAM:** `1 GB` (with swap or ZRAM enabled; ~90–140 MB idle or on light HTML pages, ~220–350 MB on heavy JS AI chats).
- **Recommended RAM on older PCs:** `2 GB`.
- **CPU:** Any `32-bit x86 (i386/i686)`, `64-bit x86_64`, or `ARM` processor with SSE2 / NEON support (on distros providing 32-bit `WebKit2GTK`, such as Debian, antiX, MX Linux, or Alpine).
- **Disk Space:** ~80 MB for system libraries (`WebKit2GTK` + `GTK3`).

---

## Dependencies

Mozzo Navigator requires **no external `pip` packages**: it uses only the Python 3 standard library and system **PyGObject (`GTK3`)** + **WebKit2GTK** bindings (`4.1` with automatic fallback to `4.0`).

- `python3`
- `python3-gi` / `python-gobject` (GObject Introspection bindings)
- `gtk3` (`gir1.2-gtk-3.0`)
- `webkit2gtk-4.1` (`gir1.2-webkit2-4.1` or `4.0` on older distros)

---

## Installation on Linux

### Quick Install or Upgrade (All Distros)

Run `./install.sh` from the repository root. It automatically detects if a previous version is already installed (`.deb`, `.rpm`, `pacman`, or manual install), upgrades it cleanly while preserving your bookmarks and settings in `~/.local/share/mozzo-navigator/`, and cleans up stale files:

```bash
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator
bash install.sh
```

Useful flags:
- `bash install.sh --check` — check if a previous version is installed without changing anything
- `bash install.sh -y` — install or upgrade without prompts
- `bash install.sh --uninstall` — uninstall while keeping `~/.local/share/mozzo-navigator/`

### Arch Linux / Manjaro / EndeavourOS
```bash
sudo pacman -Syu --needed git python python-gobject gtk3 webkit2gtk-4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```

#### Install as a `pacman` package (Arch / AUR)
You can build and install a native `.pkg.tar.zst` package managed by `pacman` (with desktop menu launcher and `mozzo-navigator` command):

- **From local repository (even offline after cloning):**
  ```bash
  cd mozzo-navigator/packaging/arch
  makepkg -p PKGBUILD.local -si
  ```
- **From GitHub / AUR-ready (`mozzo-navigator-git`):**
  ```bash
  cd mozzo-navigator/packaging/arch
  makepkg -si
  ```

### Debian / Ubuntu / antiX / MX Linux

Install the `.deb` package (`Architecture: all`, compatible with **64-bit, 32-bit x86, and ARM** PCs, and both Debian 12/antiX 23 `webkit2-4.1` and Debian 11/antiX 21 `webkit2-4.0`) from **GitHub Releases**, or build/run from source:

- **Install from `.deb` package (downloaded from GitHub Releases or built locally):**
  ```bash
  sudo apt update
  sudo apt install ./mozzo-navigator_*_all.deb
  ```
- **Or build the `.deb` locally from the repository:**
  ```bash
  git clone https://github.com/legacy-craft/mozzo-navigator.git
  cd mozzo-navigator
  bash packaging/debian/build-deb.sh
  sudo apt install ./packaging/debian/mozzo-navigator_*_all.deb
  ```
- **Or run directly without installing a package:**
  ```bash
  sudo apt update
  sudo apt install -y git python3 python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  git clone https://github.com/legacy-craft/mozzo-navigator.git
  cd mozzo-navigator/mozzo-navigator
  python3 mozzo_navigator.py
  ```
*(On antiX 21 / Debian 11, replace `gir1.2-webkit2-4.1` with `gir1.2-webkit2-4.0`.)*

### Fedora
Install the `.rpm` (`noarch`) package from **GitHub Releases** (`sudo dnf install ./mozzo-navigator-*.rpm`) or run directly from source:
```bash
sudo dnf install -y git python3 python3-gobject gtk3 webkit2gtk4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```

### Automatic Legacy GPU, 32-bit & Minimal OS Detection

Mozzo Navigator automatically checks the host hardware and OS at startup (before initializing WebKit2GTK):

- **Auto-disables GPU compositing & DMA-BUF (`WEBKIT_DISABLE_COMPOSITING_MODE=1`, `WEBKIT_DISABLE_DMABUF_RENDERER=1`)** when running on:
  - **32-bit x86 (`i386` / `i686`)** systems (e.g., MX Linux `i386`, antiX 32-bit)
  - **Pre-SSSE3 `x86_64` CPUs** (e.g., 2005 AMD Athlon 64, early Pentium 4/D)
  - **Low-RAM PCs** (`<= 1280 MB` RAM) or **antiX Linux** (`<= 2 GB` RAM)
  - Systems with **no `/dev/dri/renderD*` hardware render node**
  - **WSLg** (automatically disables `DMA-BUF` only, keeping compositing active)
- **Auto-falls back cleanly** when unprivileged user namespaces / `bwrap` are unavailable (disables sandbox instead of showing blank pages) or when a minimal window manager menu launches without a D-Bus session.
- **Manual Toggle Anytime:** Open `View → Legacy GPU Mode (No Compositing)` (saved automatically across restarts) to force-enable or force-disable software compositing on any machine, or override via environment variables from terminal:
  ```bash
  WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 MOZZO_NO_SANDBOX=1 mozzo-navigator
  ```

---

## Repository Structure

- `install.sh` — Smart installer & upgrader detecting previous packaged or manual installations while preserving user data.
- `mozzo-navigator/` — Linux browser source (`mozzo_navigator.py`, `navigator_90s.css`, `filters.json`, `mozzo-icon.svg`, `mozzo-navigator.desktop`).
- `packaging/` — Package recipes for **Arch** (`PKGBUILD`, `PKGBUILD.local`, `.SRCINFO`), **Debian/antiX** (`build-deb.sh`), and **Fedora** (`mozzo-navigator.spec`).
- `.github/workflows/release.yml` — Automated CI workflow building and attaching `.deb`, `.rpm`, and `.pkg.tar.zst` packages on every release tag (`v*`).
- `src/` — Interactive web preview and configuration workbench (React + Vite).

## Scope & Maintenance

Mozzo Navigator is a personal **"scratch your own itch"** project built primarily for my own daily use on older hardware, and the current release already covers everything I need. I'm sharing it under **GPLv3** in the hope that others find it useful too.

You are very welcome to share feedback, report bugs, or fork the repository to adapt it to your own workflow — just keep in mind that future updates and fixes will mainly follow my own day-to-day needs and available time rather than a public feature roadmap.

## License

This project is licensed under the **GNU General Public License v3.0 (GPLv3)**. See [LICENSE](LICENSE) for the full text.
