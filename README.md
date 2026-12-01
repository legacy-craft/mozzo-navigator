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
- **Sicurezza e identità HTTP:** sandbox WebKit abilitata, validazione rigorosa HTTPS (`TLSErrorsPolicy.FAIL`), blocco cookie di terza parte, WebRTC disattivato e permessi hardware negati di default. Invia uno User-Agent standard **Safari/WebKit Linux** (commutabile a **Firefox 128 Linux** dal menu `View`).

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
```bash
sudo apt update
sudo apt install -y git python3 python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```
*(Su versioni di Debian/Ubuntu meno recenti, sostituisci `gir1.2-webkit2-4.1` con `gir1.2-webkit2-4.0`.)*

### Fedora
```bash
sudo dnf install -y git python3 python3-gobject gtk3 webkit2gtk4.1
git clone https://github.com/legacy-craft/mozzo-navigator.git
cd mozzo-navigator/mozzo-navigator
python3 mozzo_navigator.py
```

### Opzionale: GPU datate o avvio dal menu applicazioni
Su schede video molto vecchie dove il compositing hardware causa rallentamenti o artefatti:
```bash
WEBKIT_DISABLE_COMPOSITING_MODE=1 python3 mozzo_navigator.py
```

Per aggiungere il lanciatore al menu di sistema (`~/.local/share/applications/`), puoi copiare e adattare i percorsi nel file `mozzo-navigator/mozzo-navigator.desktop`.

---

## Struttura del repository

- `mozzo-navigator/` — Codice sorgente Linux (`mozzo_navigator.py`, `navigator_90s.css`, `filters.json`, `mozzo-icon.svg`, `mozzo-navigator.desktop`).
- `src/` — Anteprima web interattiva e workbench di configurazione (React + Vite).

## Licenza

Questo progetto è distribuito sotto licenza **GNU General Public License v3.0 (GPLv3)**. Vedi il file [LICENSE](LICENSE) per il testo completo.
