import { DistroKey, NavigatorConfig, ResourceEstimate } from '../types/navigator';

export interface GeneratedPrompts {
  primaryPrompt: string;
  stepTwoPrompt?: string;
  estimatedTokens: number;
  charCount: number;
  lineCount: number;
}

export function estimateResources(config: NavigatorConfig): ResourceEstimate {
  let idleMin = 85;
  let idleMax = 125;
  let aiMin = 210;
  let aiMax = 320;
  let savings = 15;

  if (!config.sharedSecondaryProcess) {
    idleMin += 55;
    idleMax += 95;
    aiMin += 120;
    aiMax += 210;
  } else {
    savings += 20;
  }

  if (!config.minimalDocumentCache) {
    idleMin += 30;
    idleMax += 70;
    aiMin += 60;
    aiMax += 120;
  } else {
    savings += 10;
  }

  if (config.disableWebGLByDefault) {
    savings += 8;
  } else {
    aiMin += 35;
    aiMax += 70;
  }

  if (config.builtInAdblock) {
    savings += 28;
  } else {
    aiMin += 65;
    aiMax += 110;
  }

  if (config.blockImagesToggle) {
    savings += 14;
  }

  if (config.includeTabBar) {
    aiMax += 40;
  }

  const minRamMb = config.sharedSecondaryProcess && config.minimalDocumentCache ? 1024 : 2048;
  const recRamMb = 2048;

  return {
    minRamMb,
    recRamMb,
    idleRamRange: `${idleMin}–${idleMax} MB`,
    aiChatRamRange: `${aiMin}–${aiMax} MB`,
    diskFootprintMb: 82,
    estimatedSavingsPct: Math.min(85, savings),
  };
}

export function buildCraftAnythingPrompt(config: NavigatorConfig): GeneratedPrompts {
  const ramFlags: string[] = [];
  if (config.sharedSecondaryProcess) {
    ramFlags.push('ProcessModel.SHARED_SECONDARY_PROCESS');
  }
  if (config.minimalDocumentCache) {
    ramFlags.push('CacheModel.DOCUMENT_VIEWER (disable in-memory page cache)');
  }
  if (config.memoryPressureCleanup) {
    ramFlags.push('WebKit2.MemoryPressureSettings (conservative thresholds) + periodic gc.collect()');
  }
  if (config.disableWebGLByDefault) {
    ramFlags.push('WebGL & smooth-scroll disabled by default (toggleable in View)');
  }

  const netFlags: string[] = [];
  if (config.builtInAdblock) {
    netFlags.push('native UserContentFilterStore ad/tracker blocker using compact filters.json');
  }
  if (config.blockImagesToggle) {
    netFlags.push('View->Block Heavy Images toggle (auto_load_images)');
  }
  if (config.persistentAiCookies) {
    netFlags.push('persistent WebContext/CookieManager SQLite in ~/.local/share/mozzo-navigator/ for AI chat logins');
  }

  const tabClause = config.includeTabBar
    ? 'Lightweight Gtk.Notebook tabs with "Unload Background Tabs" action in View/tab menu to free RAM on old PCs.'
    : 'Single-WebView window with fast bookmark switching to keep RAM minimal on 1 GB PCs.';

  const aiBarClause = config.aiQuickBar
    ? '3) Personal/Bookmarks Bar: quick buttons (About Mozzo, ChatGPT, Duck.ai, DuckDuckGo Lite, Google AI, Perplexity, RAM & Traffic).'
    : '3) Personal Bar: customizable lightweight bookmark buttons.';

  const uaString =
    config.userAgentProfile === 'firefoxLinux'
      ? 'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0'
      : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

  const securityClause = config.strictSecurity
    ? 'Security: web_context.set_sandbox_enabled(True); TLSErrorsPolicy.FAIL (show cert warning); CookieAcceptPolicy.NO_THIRD_PARTY; disable WebRTC/media-stream, hyperlink-auditing & auto-popups; deny geo/mic/cam permission-request by default; chmod 0700 data dir.'
    : 'Security: TLSErrorsPolicy.FAIL; CookieAcceptPolicy.NO_THIRD_PARTY; deny hardware permissions by default.';

  if (config.promptMode === 'twoStepFree') {
    const step1 = [
      'Mozzo Navigator',
      'Goal: Build a fast, ultra-low-RAM Linux desktop browser in Python 3 + GTK3 + WebKit2GTK (4.1 with 4.0 fallback), replacing SeaMonkey for modern sites & AI chats.',
      'Free-tier traffic rule: Keep response concise. Output ONLY mozzo_navigator.py with zero verbose comments or extra pip dependencies. On ImportError, print exact apt/dnf/pacman install hint for python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1.',
      'Startup & UI:',
      '- Open in clean Modern GTK3 look by default (retro_mode=False).',
      '- Authentic Netscape-style usable menu bar: File (New Window, Open Page, Save As, Print, Quit), Edit (Copy URL, Find in Page, Clear Cache, Preferences), View (Hide/Show Nav/Location/Personal Toolbars, Classic 90s Navigator CSS, Increase/Decrease Font, Reload, Show Images, Stop Loading, Page Source, Page Info, Adblock, Low-RAM, User-Agent toggle), Go (Back, Forward, Home, History), Communicator (Bookmarks, ChatGPT/Duck.ai/Google AI/Perplexity, RAM & Traffic Info), Help (About Mozzo Navigator).',
      '- Three horizontal bars with authentic Netscape grippy collapse handles: open bars have a slim left vertical ▼ grippy button; collapsed bars hide and dock side-by-side as compact horizontal ▶ grippy chips inside ONE slim tray row below open bars:',
      '  1) Navigation Toolbar: Back, Forward, Reload, Home, Search, Mozzo, Print, Security, Stop + right sailboat/Mozzo loading throbber.',
      '  2) Location Bar: Bookmarks button, draggable Location page icon, URL Gtk.Entry.',
      `  3) ${aiBarClause.replace('3) ', '')}`,
      '- Bottom status bar showing load state ("Document: Done."), HTTPS lock, and RAM/adblock mode.',
      `- ${tabClause}`,
      '- Built-in offline "about:mozzo" start page in English (Netscape About style when 90s CSS is active).',
      `WebKit2 Engine, Security & Identity: ${ramFlags.join('; ')}. ${netFlags.join('; ')}. ${securityClause} NEVER send "Mozzo" in User-Agent; default User-Agent: "${uaString}" (with View toggle between Safari/WebKit Linux and Firefox Linux).`,
    ].join('\n');

    const step2 = [
      'Mozzo Navigator — Step 2 (90s CSS & Adblock)',
      'Free-tier traffic rule: Output ONLY navigator_90s.css and minimal filters.json. No prose.',
      '1) navigator_90s.css: GTK3 CSS loaded/unloaded at runtime via Gtk.CssProvider on View->Classic 90s Navigator CSS. Recreate Netscape Communicator 4.06 look: #c0c0c0 panels, 3D outset/inset bevel borders (#ffffff/#808080/#404040), stippled vertical ▼ and horizontal ▶ docked grippy handles, flat-to-bevel hover buttons, classic status bar.',
      '2) filters.json: Minimal WebKit ContentBlocker JSON (~15 high-impact rules blocking doubleclick, googletagmanager, analytics, facebook/ads, heavy tracking scripts) to cut RAM & bandwidth.',
    ].join('\n');

    const totalChars = step1.length + step2.length;
    return {
      primaryPrompt: step1,
      stepTwoPrompt: step2,
      charCount: totalChars,
      estimatedTokens: Math.ceil(totalChars / 3.8),
      lineCount: step1.split('\n').length + step2.split('\n').length,
    };
  }

  const single = [
    'Mozzo Navigator',
    'Build a fast, low-RAM Linux browser in Python 3 + GTK3 + WebKit2GTK (try WebKit2 4.1, fallback 4.0; on ImportError print apt/dnf/pacman command for python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1).',
    'STRICT TOKEN/TRAFFIC RULE: Minimize output traffic. Provide ONLY 3 compact, runnable files (mozzo_navigator.py, navigator_90s.css, filters.json). No boilerplate, no external pip packages, no filler prose.',
    'UI & Ergonomics:',
    '- Launch in Modern GTK3 style by default. Menu "View -> Classic 90s Navigator CSS" toggles navigator_90s.css live via Gtk.CssProvider (Netscape 4.06 look: #c0c0c0 chrome, 3D outset/inset bevels, stippled grippies, classic status bar).',
    '- Authentic usable menu bar: File (New Window, Open Page, Save As, Print, Quit), Edit (Copy URL, Find in Page, Clear Cache, Preferences), View (Hide/Show Toolbars, Classic 90s CSS, Increase/Decrease Font, Reload, Show Images, Stop, Page Source, Page Info, Adblock/Low-RAM/UA toggles), Go (Back, Forward, Home, History), Communicator (Bookmarks, AI Chats, Memory Info), Help (About).',
    '- 3 horizontal bars with Netscape-style grippy handles: open bars show a left vertical ▼ grippy; collapsed bars dock side-by-side as compact horizontal ▶ grippy chips in a single slim tray row below open bars:',
    '  1) Nav Toolbar: Back, Forward, Reload, Home, Search, Mozzo, Print, Security, Stop + right sailboat/Mozzo loading throbber.',
    '  2) Location Bar: Bookmarks menu, draggable Location page icon, URL entry.',
    `  ${aiBarClause}`,
    '- Bottom status bar: "Document: Done.", HTTPS lock indicator, active Low-RAM/Adblock badge.',
    `- ${tabClause}`,
    'Low-RAM Old-PC, Security & Compatibility:',
    `- WebKit2 tuning: ${ramFlags.join('; ')}.`,
    `- Bandwidth & AI Chats: ${netFlags.join('; ')}; disable prefetch/telemetry; hardware acceleration configurable/safe for old GPUs.`,
    `- ${securityClause}`,
    `- HTTP Identity: NEVER send "Mozzo" in User-Agent. Default User-Agent: "${uaString}" (plus View switcher between Safari/WebKit Linux and Firefox 136 Linux for strict sites).`,
    '- Built-in offline "about:mozzo" start page in English (Netscape About style when 90s CSS is active).',
  ].join('\n');

  return {
    primaryPrompt: single,
    charCount: single.length,
    estimatedTokens: Math.ceil(single.length / 3.8),
    lineCount: single.split('\n').length,
  };
}

export const REFERENCE_GTK3_90S_CSS = `/* navigator_90s.css — Mozzo Navigator Classic 1998 Theme (GTK3 CssProvider) */
window, .background {
  background-color: #c0c0c0;
  color: #000000;
  font-family: "DejaVu Sans", "Liberation Sans", sans-serif;
  font-size: 11px;
}

menubar {
  background-color: #c0c0c0;
  border-bottom: 1px solid #808080;
  padding: 1px 2px;
}

menubar > menuitem:hover {
  background-color: #000080;
  color: #ffffff;
}

.mozzo-bar {
  background-color: #c0c0c0;
  border-top: 1px solid #ffffff;
  border-bottom: 1px solid #808080;
  padding: 2px 4px;
}

.mozzo-grippy {
  min-width: 8px;
  min-height: 20px;
  padding: 0;
  margin-right: 4px;
  background-color: #c0c0c0;
  border-top: 1px solid #ffffff;
  border-left: 1px solid #ffffff;
  border-right: 1px solid #404040;
  border-bottom: 1px solid #404040;
}

.mozzo-toolbtn {
  background-image: none;
  background-color: #c0c0c0;
  color: #000000;
  border: 1px solid transparent;
  border-radius: 0;
  padding: 2px 6px;
}

.mozzo-toolbtn:hover {
  border-top-color: #ffffff;
  border-left-color: #ffffff;
  border-right-color: #404040;
  border-bottom-color: #404040;
}

.mozzo-toolbtn:active {
  border-top-color: #404040;
  border-left-color: #404040;
  border-right-color: #ffffff;
  border-bottom-color: #ffffff;
}

entry.mozzo-location {
  background-color: #ffffff;
  color: #000000;
  border-radius: 0;
  border-top: 2px solid #808080;
  border-left: 2px solid #808080;
  border-right: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;
}

.mozzo-throbber {
  background-color: #000000;
  color: #ffffff;
  border-top: 1px solid #808080;
  border-left: 1px solid #808080;
  border-right: 1px solid #ffffff;
  border-bottom: 1px solid #ffffff;
  font-weight: bold;
}

.mozzo-statusbar {
  background-color: #c0c0c0;
  border-top: 1px solid #808080;
  padding: 2px 6px;
}
`;

export const DISTRO_INSTALL_COMMANDS: Record<
  DistroKey,
  { label: string; command: string; notes: string }
> = {
  debian: {
    label: 'Debian / Ubuntu / antiX / MX Linux',
    command: 'sudo apt update && sudo apt install -y python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1',
    notes: 'Su Debian/Ubuntu meno recenti sostituisci gir1.2-webkit2-4.1 con gir1.2-webkit2-4.0.',
  },
  fedora: {
    label: 'Fedora / RHEL',
    command: 'sudo dnf install -y python3-gobject gtk3 webkit2gtk4.1',
    notes: 'Include automaticamente i binding GObject Introspection per Python 3.',
  },
  arch: {
    label: 'Arch / Manjaro / EndeavourOS',
    command: 'sudo pacman -S --needed python-gobject gtk3 webkit2gtk-4.1',
    notes: 'Per vecchie CPU senza compositing avvia con WEBKIT_DISABLE_COMPOSITING_MODE=1.',
  },
  alpine: {
    label: 'Alpine / postmarketOS (Ultra-Low RAM)',
    command: 'doas apk add py3-gobject3 gtk+3.0 webkit2gtk-4.1',
    notes: 'Ideale per macchine con 1 GB di RAM usando un window manager leggero come Openbox o JWM.',
  },
};
