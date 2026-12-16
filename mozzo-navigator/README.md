# Mozzo Navigator (Linux · Python + GTK3 + WebKit2GTK)

Lightweight Linux web browser optimized for older PCs with limited RAM, modern websites, and AI chats, featuring a Modern GTK3 look on startup and a classic 90s Netscape-style CSS theme toggleable from **View → Classic 90s Navigator CSS**.

Repository: <https://github.com/legacy-craft/mozzo-navigator>

## System Dependencies (One-Time Setup)

No `pip` packages are required — only system `PyGObject`, `GTK3`, and `WebKit2GTK` bindings.

- **Debian / Ubuntu / antiX / MX Linux**
  ```bash
  sudo apt update && sudo apt install -y python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  ```
  *(On older Debian/Ubuntu releases, replace `gir1.2-webkit2-4.1` with `gir1.2-webkit2-4.0`.)*

- **Fedora**
  ```bash
  sudo dnf install -y python3-gobject gtk3 webkit2gtk4.1
  ```

- **Arch / Manjaro**
  ```bash
  sudo pacman -S --needed python-gobject gtk3 webkit2gtk-4.1
  ```

- **Alpine (Ultra-Low RAM)**
  ```bash
  doas apk add py3-gobject3 gtk+3.0 webkit2gtk-4.1
  ```

## Launch

```bash
cd mozzo-navigator
python3 mozzo_navigator.py
```

Mozzo Navigator automatically detects your Linux system language (`English`, `Français`, `Italiano`, `Español`, `Deutsch`, `Svenska`) and sets both the browser UI and web `Accept-Language` header — you can also switch live anytime via **View → Language**. It also detects 32-bit x86 systems, older pre-SSSE3 CPUs, low-RAM hosts, antiX, and missing `/dev/dri/renderD*` GPUs at startup and disables hardware compositing and DMA-BUF automatically (you can also toggle **View → Legacy GPU Mode (No Compositing)** at any time). To force or disable compositing manually via CLI:
```bash
WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 python3 mozzo_navigator.py
```

## Estimated Minimum Resources
- **Minimum RAM:** 1 GB (with swap or ZRAM enabled; ~90–140 MB idle/light HTML, ~220–350 MB on modern AI web chats).
- **Recommended RAM for older PCs:** 2 GB.
- **CPU:** 32-bit x86 (`i386`/`i686`), 64-bit `x86_64`, or `ARM` with SSE2 / NEON support.
