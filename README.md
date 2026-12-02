# Mozzo Navigator

Non essendo soddisfatto dei browser attualmente disponibili per i PC antichi — troppo pesanti su poca RAM nel caso dei browser moderni, oppure ormai incapaci di aprire i siti attuali e le chat AI nel caso dei browser legacy come SeaMonkey — ho creato **Mozzo Navigator** con il supporto dell'AI.

**Mozzo Navigator** è un browser web per Linux scritto in **Python 3 + GTK3 + WebKit2GTK**, progettato per consumare poca memoria su macchine datate offrendo allo stesso tempo piena compatibilità con il web moderno, avvio predefinito in stile **GTK3 moderno** e un foglio di stile anni 90 ispirato a Netscape Navigator 4.06 attivabile e disattivabile da menu (`View → Classic 90s Navigator CSS`).

## Screenshot

> Carica i tuoi screenshot nella root del repository con i nomi `a.png` e `b.png`.

| Aspetto Moderno (GTK3 — Avvio predefinito) | Stile Anni 90 (Attivabile dal menu View) |
| :---: | :---: |
| ![Mozzo Navigator — Aspetto Moderno GTK3](a.png) | ![Mozzo Navigator — Stile Anni 90](b.png) |

## Caratteristiche principali

- **Motore moderno leggero (`WebKit2GTK`):** esegue siti moderni e chat AI (Gemini, ChatGPT, Claude) con cookie e sessioni persistenti salvati localmente in `~/.local/share/mozzo-navigator/`.
- **Ottimizzato per vecchi PC con poca RAM:** processo web condiviso (`SHARED_SECONDARY_PROCESS`), cache `DOCUMENT_VIEWER` ridotta, `MemoryPressureSettings` + `gc.collect()`, WebGL e smooth-scrolling disattivati di default (riattivabili da `View`).
- **Risparmio traffico e banda:** blocco annunci/tracker nativo (`UserContentFilterStore` + `filters.json`) e toggle rapido `Show Images` (`Alt+I`) nel menu `View`.
- **Ergonomia classica anni 90 su richiesta:**
  - Avvio pulito in **GTK3 moderno**; attivazione immediata di `navigator_90s.css` dal menu **View**.
  - Menu completi e utilizzabili (`File`, `Edit`, `View`, `Go`, `Communicator`, `Help`).
  - **Maniglie richiudibili** sulle tre barre orizzontali: le barre aperte hanno la maniglia verticale `▾` a sinistra, mentre quelle chiuse si affiancano come piccole linguelle `▶` in un'unica riga sottile per recuperare spazio sui monitor piccoli.
- **Sicurezza e identità HTTP:** sandbox WebKit abilitata, validazione rigorosa HTTPS (`TLSErrorsPolicy.FAIL`), WebRTC disattivato e permessi hardware negati di default; cookie di terze parti gestibili da `View → Block Third-Party Cookies` (disattivati solo su richiesta per compatibilità SSO con Office 365/Gmail, con tracker bloccati da `filters.json`). Invia uno User-Agent standard **Firefox 136 Linux** (commutabile a **Safari 18 WebKit** dal menu `View`).
- **Funzionalità essenziali a zero consumo extra:** **Finestra anonima** effimera (`File → New Private Window`, `Ctrl+Shift+N`), **download file** nativi (`~/Downloads`), **Home personalizzata** (`Edit → Set Custom Home Page...`), **Preferiti organizzabili in cartelle** con **Importa/Esporta HTML** compatibile con Firefox e Chromium (`Bookmarks` / `Communicator`), **cronologia di sessione in RAM** (ultime 15 pagine nel menu `Go`) e **pulizia cookie/dati dei siti** (`Edit → Clear Cookies & Site Data...`).

## Risorse minime stimate

- **RAM minima:** `1 GB` (con swap o ZRAM attivo; ~90–140 MB a vuoto o su pagine HTML leggere, ~220–350 MB con chat AI JS moderne).
- **RAM consigliata su vecchi PC:** `2 GB`.
- **CPU:** qualsiasi processore x86_64 o ARM con supporto SSE2/NEON.
- **Spazio su disco:** ~80 MB per le librerie di sistema (`WebKit2GTK` + `GTK3`).

---

## Dipendenze necessarie

Mozzo Navigator non richiede pacchetti `pip` esterni: utilizza esclusivamente la libreria standard Python 3 e i binding di sistema **PyGObject (`GTK3`)** e **WebKit2GTK** (`4.1` con fallback automatico a `4.0`).

- `python3`
- `python3-gi` / `python-gobject` (binding GObject Introspection)
- `gtk3` (`gir1.2-gtk-3.0`)
- `webkit2gtk-4.1` (`gir1.2-webkit2-4.1` o `4.0` su distro meno recenti)

---

## Installazione su Linux

### Arch Linux / Manjaro / EndeavourOS
```bash
sudo pacman -Syu --needed git python python-gobject gtk3 webkit2gtk-4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```

#### Installazione come pacchetto pacman (Arch / AUR)
Puoi compilare e installare un vero pacchetto `.pkg.tar.zst` gestito da `pacman` (con lanciatore nel menu e comando `mozzo-navigator`):

- **Da cartella locale (anche offline, dopo aver scaricato/clonato il repo):**
  ```bash
  cd mozzo-navigator/packaging/arch
  makepkg -p PKGBUILD.local -si
  ```
- **Da GitHub / pronto per AUR (`mozzo-navigator-git`):**
  ```bash
  cd mozzo-navigator/packaging/arch
  makepkg -si
  # Per pubblicare su AUR, genera anche il metadata file:
  makepkg --printsrcinfo > .SRCINFO
  ```

### Debian / Ubuntu / antiX / MX Linux

Puoi installare direttamente il pacchetto `.deb` (`Architecture: all`, compatibile con PC **64-bit, 32-bit x86 e ARM**, e sia con Debian 12/antiX 23 `webkit2-4.1` sia con Debian 11/antiX 21 `webkit2-4.0`) dalla pagina **GitHub Releases**, oppure compilarlo o eseguirlo dai sorgenti:

- **Installazione da pacchetto `.deb` (scaricato da GitHub Releases o compilato in locale):**
  ```bash
  sudo apt update
  sudo apt install ./mozzo-navigator_*_all.deb
  ```
- **Oppure compila il `.deb` in locale dal repository:**
  ```bash
  git clone https://github.com/legacy-craft/mozzo-navigator.git
  cd mozzo-navigator
  bash packaging/debian/build-deb.sh 1.0.0
  sudo apt install ./packaging/debian/mozzo-navigator_1.0.0_all.deb
  ```
- **Oppure avvio diretto senza pacchetto:**
  ```bash
  sudo apt update
  sudo apt install -y git python3 python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  git clone https://github.com/legacy-craft/mozzo-navigator.git
  cd mozzo-navigator/mozzo-navigator
  python3 mozzo_navigator.py
  ```
*(Su antiX 21 / Debian 11 sostituisci `gir1.2-webkit2-4.1` con `gir1.2-webkit2-4.0`.)*

### Fedora
Puoi installare il pacchetto `.rpm` (`noarch`) da **GitHub Releases** (`sudo dnf install ./mozzo-navigator-*.rpm`) oppure avviare dai sorgenti:
```bash
sudo dnf install -y git python3 python3-gobject gtk3 webkit2gtk4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```

### Opzionale: GPU datate / antiX kernel senza user namespaces
- Su schede video molto vecchie dove il compositing hardware o DMABuf causa rallentamenti o schermo bianco:
  ```bash
  WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 mozzo-navigator
  ```
- Su kernel Debian/antiX molto datati con *unprivileged user namespaces* disattivati (se la pagina resta bianca all'avvio):
  ```bash
  MOZZO_NO_SANDBOX=1 mozzo-navigator
  ```

---

## Struttura del repository

- `mozzo-navigator/` — Codice sorgente Linux (`mozzo_navigator.py`, `navigator_90s.css`, `filters.json`, `mozzo-icon.svg`, `mozzo-navigator.desktop`).
- `packaging/` — Ricette di pacchettizzazione per **Arch** (`PKGBUILD`, `PKGBUILD.local`), **Debian/antiX** (`build-deb.sh`) e **Fedora** (`mozzo-navigator.spec`).
- `.github/workflows/release.yml` — Workflow automatico che genera e allega `.deb`, `.rpm` e `.pkg.tar.zst` a ogni release tag (`v*`) su GitHub.
- `src/` — Anteprima web interattiva e workbench di configurazione (React + Vite).

## Licenza

Questo progetto è distribuito sotto licenza **GNU General Public License v3.0 (GPLv3)**. Vedi il file [LICENSE](LICENSE) per il testo completo.
