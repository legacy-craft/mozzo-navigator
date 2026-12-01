# Mozzo Navigator (Linux · Python + GTK3 + WebKit2GTK)

Browser web leggero per Linux ottimizzato per vecchi PC con poca RAM, siti moderni e chat AI, con stile grafico GTK3 moderno all'avvio e tema anni 90 stile Netscape Navigator attivabile da **View → Classic 90s Navigator CSS**.

Repository: <https://github.com/legacy-craft/mozzo-navigator>

## Dipendenze di sistema (da installare una sola volta)

Non servono pacchetti `pip`: occorrono solo i binding di sistema `PyGObject`, `GTK3` e `WebKit2GTK`.

- **Debian / Ubuntu / antiX / MX Linux**
  ```bash
  sudo apt update && sudo apt install -y python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  ```
  *(Su distribuzioni Debian/Ubuntu più datate sostituisci `gir1.2-webkit2-4.1` con `gir1.2-webkit2-4.0`.)*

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

## Avvio

```bash
cd mozzo-navigator
python3 mozzo_navigator.py
```

Su GPU molto vecchie o senza accelerazione hardware fluida:
```bash
WEBKIT_DISABLE_COMPOSITING_MODE=1 python3 mozzo_navigator.py
```

## Risorse minime stimate
- **RAM minima:** 1 GB (con swap o ZRAM attivo; ~90–140 MB a vuoto/HTML leggero, ~220–350 MB su chat AI moderne).
- **RAM consigliata vecchi PC:** 2 GB.
- **CPU:** x86_64 o ARM con SSE2/NEON.
