import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Cpu,
  Home,
  ImageOff,
  Lock,
  Printer,
  RotateCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import {
  NetscapeBackIcon,
  NetscapeBookmarksFolderIcon,
  NetscapeChannelIcon,
  NetscapeForwardIcon,
  NetscapeHomeIcon,
  NetscapeLocationPageIcon,
  NetscapeMozzoIcon,
  NetscapePenIcon,
  NetscapePrintIcon,
  NetscapeReloadIcon,
  NetscapeSearchIcon,
  NetscapeSecurityIcon,
  NetscapeStopIcon,
} from './NetscapeIcons';
import { BrowserRoute, NavigatorConfig, ResourceEstimate, ThemeMode, ToolbarKey } from '../types/navigator';

interface BrowserPreviewProps {
  config: NavigatorConfig;
  estimate: ResourceEstimate;
  themeMode: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
}

type MenuName = 'File' | 'Edit' | 'View' | 'Go' | 'Communicator' | 'Help' | null;

const ROUTE_URLS: Record<BrowserRoute, string> = {
  'about:mozzo': 'about:mozzo',
  'ai:gemini': 'https://www.google.com/ai',
  'ai:duck': 'https://duck.ai/',
  'ai:perplexity': 'https://www.perplexity.ai/',
  'ai:chatgpt': 'https://chatgpt.com/',
  'ai:claude': 'https://claude.ai/new',
  'about:memory': 'about:memory',
};

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

export const BrowserPreview: React.FC<BrowserPreviewProps> = ({
  config,
  estimate,
  themeMode,
  onToggleTheme,
}) => {
  const isRetro = themeMode === 'retro90s';

  // Collapsible horizontal toolbar states (grippy handles)
  const [collapsedBars, setCollapsedBars] = useState<Record<ToolbarKey, boolean>>({
    nav: false,
    location: false,
    personal: false,
  });

  // Navigation & history
  const [history, setHistory] = useState<BrowserRoute[]>(['about:mozzo']);
  const [historyIdx, setHistoryIdx] = useState<number>(0);
  const currentRoute = history[historyIdx];

  const [locationInput, setLocationInput] = useState<string>(ROUTE_URLS['about:mozzo']);
  const [openMenu, setOpenMenu] = useState<MenuName>(null);
  const [bookmarksOpen, setBookmarksOpen] = useState<boolean>(false);
  const [locationHistoryOpen, setLocationHistoryOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('Document: Done.');

  // Preview runtime View toggles
  const [adblockOn, setAdblockOn] = useState<boolean>(config.builtInAdblock);
  const [blockImagesOn, setBlockImagesOn] = useState<boolean>(false);
  const [lowRamOn, setLowRamOn] = useState<boolean>(config.sharedSecondaryProcess);
  const [useFirefoxUa, setUseFirefoxUa] = useState<boolean>(config.userAgentProfile === 'firefoxLinux');
  const [fontScale, setFontScale] = useState<number>(100);
  const [findBarOpen, setFindBarOpen] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>('');
  const [activeModal, setActiveModal] = useState<'none' | 'refMain' | 'refView' | 'pageSource' | 'pageInfo'>('none');
  const [refImgError, setRefImgError] = useState<boolean>(false);

  // Simulated AI Chat state
  const [chatInput, setChatInput] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'WebKit2GTK AI session ready with persistent local cookies. Collapse any horizontal bar via its left [▼] grippy handle to maximize reading space on compact screens.',
    },
  ]);

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUseFirefoxUa(config.userAgentProfile === 'firefoxLinux');
  }, [config.userAgentProfile]);

  // Sync defaults when user toggles main sidebar config
  useEffect(() => {
    setAdblockOn(config.builtInAdblock);
  }, [config.builtInAdblock]);

  useEffect(() => {
    setLowRamOn(config.sharedSecondaryProcess);
  }, [config.sharedSecondaryProcess]);

  // Close menus on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setBookmarksOpen(false);
        setLocationHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigateTo = (route: BrowserRoute) => {
    setOpenMenu(null);
    setBookmarksOpen(false);
    setLocationHistoryOpen(false);
    setIsLoading(true);
    setStatusMessage(`Transferring data from ${ROUTE_URLS[route]}...`);

    const nextHistory = history.slice(0, historyIdx + 1);
    if (nextHistory[nextHistory.length - 1] !== route) {
      nextHistory.push(route);
    }
    setHistory(nextHistory);
    setHistoryIdx(nextHistory.length - 1);
    setLocationInput(ROUTE_URLS[route]);

    window.setTimeout(() => {
      setIsLoading(false);
      setStatusMessage('Document: Done.');
    }, 420);
  };

  const handleBack = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setLocationInput(ROUTE_URLS[history[nextIdx]]);
      setStatusMessage('Document: Done.');
    }
  };

  const handleForward = () => {
    if (historyIdx < history.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setLocationInput(ROUTE_URLS[history[nextIdx]]);
      setStatusMessage('Document: Done.');
    }
  };

  const handleReload = () => {
    setIsLoading(true);
    setStatusMessage('Reloading document...');
    window.setTimeout(() => {
      setIsLoading(false);
      setStatusMessage('Document: Done.');
    }, 450);
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = locationInput.trim().toLowerCase();
    if (raw.includes('google.com/ai') || raw.includes('google ai') || raw.includes('gemini')) return navigateTo('ai:gemini');
    if (raw.includes('duck')) return navigateTo('ai:duck');
    if (raw.includes('perplexity')) return navigateTo('ai:perplexity');
    if (raw.includes('chatgpt') || raw.includes('openai')) return navigateTo('ai:chatgpt');
    if (raw.includes('claude')) return navigateTo('ai:claude');
    if (raw.includes('memory') || raw.includes('ram') || raw.includes('traffic')) return navigateTo('about:memory');
    return navigateTo('about:mozzo');
  };

  const toggleBar = (bar: ToolbarKey) => {
    setCollapsedBars((prev) => ({ ...prev, [bar]: !prev[bar] }));
  };

  const handleSendTestChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatMessages((prev) => [
      ...prev,
      { role: 'user', text: trimmed },
      {
        role: 'assistant',
        text: `Simulated response in Mozzo Navigator (${isRetro ? 'Classic 90s CSS active' : 'Modern GTK3 theme'}). Adblock: ${
          adblockOn ? 'ON' : 'OFF'
        } · Shared WebKit2 process: ${lowRamOn ? 'ON' : 'OFF'}.`,
      },
    ]);
    setChatInput('');
  };

  // Open-bar left vertical grippy handle (▼) — slim 10px Netscape 4.06 proportions
  const renderVerticalGrippy = (bar: ToolbarKey, label: string) => {
    if (isRetro) {
      return (
        <button
          type="button"
          onClick={() => toggleBar(bar)}
          title={`Collapse ${label}`}
          aria-label={`Collapse ${label}`}
          className="w-[10px] self-stretch shrink-0 retro-grippy-v mr-1.5 flex flex-col items-center pt-[2px] cursor-pointer focus:outline-none hover:brightness-95"
        >
          <span
            aria-hidden="true"
            className="w-0 h-0 border-l-[2.5px] border-l-transparent border-r-[2.5px] border-r-transparent border-t-[3.5px] border-t-[#1d2b53]"
          />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => toggleBar(bar)}
        title={`Collapse ${label}`}
        aria-label={`Collapse ${label}`}
        className="w-3 self-stretch shrink-0 flex items-center justify-center rounded hover:bg-slate-200/80 mr-1.5 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <span className="flex flex-col gap-0.5" aria-hidden="true">
          <span className="w-1 h-1 rounded-full bg-current" />
          <span className="w-1 h-1 rounded-full bg-current" />
          <span className="w-1 h-1 rounded-full bg-current" />
        </span>
      </button>
    );
  };

  // Collapsed-bar horizontal dock chip (▶) — packed side-by-side in one slim row
  const renderDockedChip = (bar: ToolbarKey, shortLabel: string, fullLabel: string) => {
    if (isRetro) {
      return (
        <button
          key={bar}
          type="button"
          onClick={() => toggleBar(bar)}
          title={`Expand ${fullLabel}`}
          aria-label={`Expand ${fullLabel}`}
          className="h-[13px] w-[76px] shrink-0 retro-grippy-h flex items-center pl-[3px] cursor-pointer focus:outline-none hover:brightness-95"
        >
          <span
            aria-hidden="true"
            className="w-0 h-0 border-t-[2.5px] border-t-transparent border-b-[2.5px] border-b-transparent border-l-[3.5px] border-l-[#1d2b53]"
          />
        </button>
      );
    }

    return (
      <button
        key={bar}
        type="button"
        onClick={() => toggleBar(bar)}
        title={`Expand ${fullLabel}`}
        aria-label={`Expand ${fullLabel}`}
        className="h-5 px-2 shrink-0 inline-flex items-center gap-1 rounded bg-white border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <span className="text-[9px] text-slate-500">▸</span>
        <span>{shortLabel}</span>
      </button>
    );
  };

  const anyCollapsed = collapsedBars.nav || collapsedBars.location || collapsedBars.personal;

  const activeUaString = useFirefoxUa
    ? 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0'
    : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

  // Menu dropdown items definition (modeled closely on Netscape Communicator 4.06)
  const menuItems: Record<
    Exclude<MenuName, null>,
    Array<{ label: string; shortcut?: string; checked?: boolean; divider?: boolean; action: () => void }>
  > = {
    File: [
      {
        label: 'New Navigator Window',
        shortcut: 'Ctrl+N',
        action: () => {
          setOpenMenu(null);
          navigateTo('about:mozzo');
        },
      },
      {
        label: 'Open Page...',
        shortcut: 'Ctrl+O / L',
        action: () => {
          setOpenMenu(null);
          if (collapsedBars.location) toggleBar('location');
          setTimeout(() => locationInputRef.current?.focus(), 40);
        },
      },
      {
        label: 'Save As...',
        shortcut: 'Ctrl+S',
        action: () => {
          setOpenMenu(null);
          setStatusMessage(`Saved snapshot of ${ROUTE_URLS[currentRoute]}`);
        },
      },
      {
        label: 'Page Setup...',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setStatusMessage('Page Setup: A4 Portrait (GTK3 PrintSettings).');
        },
      },
      {
        label: 'Print...',
        shortcut: 'Ctrl+P',
        action: () => {
          setOpenMenu(null);
          setStatusMessage('Print dialog simulated (GTK3 PrintOperation).');
        },
      },
      {
        label: 'Restore All Toolbars',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setCollapsedBars({ nav: false, location: false, personal: false });
        },
      },
      {
        label: 'Close',
        shortcut: 'Ctrl+W',
        action: () => {
          setOpenMenu(null);
          setStatusMessage('Window close inhibited in preview.');
        },
      },
    ],
    Edit: [
      {
        label: 'Copy Current Location',
        shortcut: 'Ctrl+C',
        action: () => {
          setOpenMenu(null);
          navigator.clipboard?.writeText(locationInput).catch(() => {});
          setStatusMessage(`Copied ${locationInput}`);
        },
      },
      {
        label: 'Select All',
        shortcut: 'Ctrl+A',
        action: () => {
          setOpenMenu(null);
          locationInputRef.current?.select();
        },
      },
      {
        label: 'Find in Page...',
        shortcut: 'Ctrl+F',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setFindBarOpen(true);
          setTimeout(() => findInputRef.current?.focus(), 40);
        },
      },
      {
        label: 'Find Again',
        shortcut: 'Ctrl+G',
        action: () => {
          setOpenMenu(null);
          setFindBarOpen(true);
          setTimeout(() => findInputRef.current?.focus(), 40);
        },
      },
      {
        label: 'Clear Page Cache (Free RAM)',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setStatusMessage('Page cache cleared · gc.collect() triggered.');
        },
      },
      {
        label: 'Preferences (RAM & Security)...',
        action: () => navigateTo('about:memory'),
      },
    ],
    View: [
      {
        label: `${collapsedBars.nav ? 'Show' : 'Hide'} Navigation Toolbar`,
        action: () => {
          setOpenMenu(null);
          toggleBar('nav');
        },
      },
      {
        label: `${collapsedBars.location ? 'Show' : 'Hide'} Location Toolbar`,
        action: () => {
          setOpenMenu(null);
          toggleBar('location');
        },
      },
      {
        label: `${collapsedBars.personal ? 'Show' : 'Hide'} Personal Toolbar`,
        action: () => {
          setOpenMenu(null);
          toggleBar('personal');
        },
      },
      {
        label: 'Classic 90s Navigator CSS',
        checked: isRetro,
        divider: true,
        action: () => {
          setOpenMenu(null);
          onToggleTheme(isRetro ? 'modernGtk' : 'retro90s');
        },
      },
      {
        label: `Increase Font (${fontScale}%)`,
        shortcut: 'Ctrl++',
        action: () => {
          setOpenMenu(null);
          setFontScale((s) => Math.min(130, s + 10));
        },
      },
      {
        label: `Decrease Font (${fontScale}%)`,
        shortcut: 'Ctrl+-',
        action: () => {
          setOpenMenu(null);
          setFontScale((s) => Math.max(80, s - 10));
        },
      },
      {
        label: 'Reload',
        shortcut: 'Ctrl+R',
        divider: true,
        action: () => {
          setOpenMenu(null);
          handleReload();
        },
      },
      {
        label: 'Show Images',
        shortcut: 'Alt+I',
        checked: !blockImagesOn,
        action: () => {
          setOpenMenu(null);
          setBlockImagesOn((v) => !v);
        },
      },
      {
        label: 'Refresh',
        action: () => {
          setOpenMenu(null);
          handleReload();
        },
      },
      {
        label: 'Stop Loading',
        shortcut: 'Esc',
        action: () => {
          setOpenMenu(null);
          setIsLoading(false);
          setStatusMessage('Transfer stopped.');
        },
      },
      {
        label: 'Page Source',
        shortcut: 'Ctrl+U',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setActiveModal('pageSource');
        },
      },
      {
        label: 'Page Info & Security',
        shortcut: 'Ctrl+I',
        action: () => {
          setOpenMenu(null);
          setActiveModal('pageInfo');
        },
      },
      {
        label: 'Built-in Adblock Filter',
        checked: adblockOn,
        divider: true,
        action: () => {
          setOpenMenu(null);
          setAdblockOn((v) => !v);
        },
      },
      {
        label: 'Low-RAM Shared Process',
        checked: lowRamOn,
        action: () => {
          setOpenMenu(null);
          setLowRamOn((v) => !v);
        },
      },
      {
        label: 'User-Agent: Firefox 128 Linux',
        checked: useFirefoxUa,
        action: () => {
          setOpenMenu(null);
          setUseFirefoxUa((v) => !v);
          setStatusMessage(!useFirefoxUa ? 'UA switched to Firefox 128 Linux.' : 'UA switched to Safari/WebKit Linux.');
        },
      },
      {
        label: 'Encoding: Unicode (UTF-8)',
        checked: true,
        divider: true,
        action: () => {
          setOpenMenu(null);
          setStatusMessage('Encoding: UTF-8 active.');
        },
      },
    ],
    Go: [
      { label: 'Back', shortcut: 'Alt+←', action: () => { setOpenMenu(null); handleBack(); } },
      { label: 'Forward', shortcut: 'Alt+→', action: () => { setOpenMenu(null); handleForward(); } },
      { label: 'Home', shortcut: 'Alt+Home', divider: true, action: () => navigateTo('about:mozzo') },
      { label: 'Google AI', action: () => navigateTo('ai:gemini') },
      { label: 'Duck.ai', action: () => navigateTo('ai:duck') },
      { label: 'Perplexity', action: () => navigateTo('ai:perplexity') },
      { label: 'ChatGPT', action: () => navigateTo('ai:chatgpt') },
      { label: 'Memory & Traffic', action: () => navigateTo('about:memory') },
    ],
    Communicator: [
      {
        label: 'Bookmarks',
        shortcut: 'Ctrl+B',
        action: () => {
          setOpenMenu(null);
          if (collapsedBars.location) toggleBar('location');
          setBookmarksOpen(true);
        },
      },
      { label: 'Google AI', divider: true, action: () => navigateTo('ai:gemini') },
      { label: 'Duck.ai', action: () => navigateTo('ai:duck') },
      { label: 'Perplexity', action: () => navigateTo('ai:perplexity') },
      { label: 'ChatGPT Web', action: () => navigateTo('ai:chatgpt') },
      { label: 'Claude AI', action: () => navigateTo('ai:claude') },
      { label: 'RAM & Traffic Inspector', divider: true, action: () => navigateTo('about:memory') },
      {
        label: 'Security & Certificate Info',
        shortcut: 'Ctrl+Shift+I',
        action: () => {
          setOpenMenu(null);
          setActiveModal('pageInfo');
        },
      },
    ],
    Help: [
      { label: 'About Mozzo Navigator', action: () => navigateTo('about:mozzo') },
      {
        label: 'Compare Netscape 4.06 (Main Window)',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setRefImgError(false);
          setActiveModal('refMain');
        },
      },
      {
        label: 'Compare Netscape 4.06 (View Menu)',
        action: () => {
          setOpenMenu(null);
          setRefImgError(false);
          setActiveModal('refView');
        },
      },
    ],
  };

  return (
    <div className="space-y-3">
      {/* Preview Interactive Controls Caption Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border border-slate-200 rounded-lg">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Anteprima Interattiva Linux GTK3</span>
          <span aria-hidden="true">·</span>
          <span>
            Stato attuale:{' '}
            <strong className="font-semibold text-slate-900">
              {isRetro ? 'Anni 90 Navigator CSS' : 'Moderno GTK3 (Avvio predefinito)'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setRefImgError(false);
              setActiveModal('refMain');
            }}
            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
          >
            Vedi foto Netscape
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme(isRetro ? 'modernGtk' : 'retro90s')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              isRetro
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {isRetro ? 'Torna a GTK3 Moderno' : 'Attiva Stile Anni 90 (View)'}
          </button>
        </div>
      </div>

      {/* Simulated Linux Desktop Window */}
      <div
        ref={menuContainerRef}
        className={
          isRetro
            ? 'retro-bevel-out select-none overflow-hidden shadow-md text-black'
            : 'bg-[#F6F5F4] border border-slate-300 rounded-xl overflow-hidden shadow-sm text-slate-900'
        }
      >
        {/* Window Titlebar */}
        <div
          className={
            isRetro
              ? 'flex items-center justify-between px-2 py-1 bg-[#9E4770] text-white text-xs font-bold tracking-tight border-b border-[#404040]'
              : 'flex items-center justify-between px-3.5 py-2 bg-[#EBEAE8] border-b border-[#D5D3CF] text-xs font-semibold text-slate-800'
          }
        >
          <div className="flex items-center gap-2 truncate">
            <img
              src="/assets/mozzo-navigator-icon.svg"
              alt="Mozzo"
              className={`w-4 h-4 shrink-0 ${isRetro ? 'rounded-[2px] border border-white/50' : 'rounded'}`}
            />
            <span className="truncate">
              {isRetro
                ? `Mozzo Navigator [en]-GTK3`
                : `Mozzo Navigator — ${ROUTE_URLS[currentRoute]}`}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isRetro ? (
              <>
                <span className="w-4 h-4 retro-bevel-out-thin text-black text-[10px] flex items-center justify-center leading-none">
                  _
                </span>
                <span className="w-4 h-4 retro-bevel-out-thin text-black text-[10px] flex items-center justify-center leading-none">
                  □
                </span>
                <span className="w-4 h-4 retro-bevel-out-thin text-black text-[10px] flex items-center justify-center leading-none font-bold">
                  ×
                </span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center text-slate-600 text-[11px]">
                  −
                </span>
                <span className="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center text-slate-600 text-[11px]">
                  □
                </span>
                <span className="w-5 h-5 rounded-full hover:bg-red-100 hover:text-red-700 flex items-center justify-center text-slate-600 text-[11px]">
                  ×
                </span>
              </>
            )}
          </div>
        </div>

        {/* Classic Menu Bar */}
        <div
          className={
            isRetro
              ? 'relative flex items-center justify-between px-1 py-0.5 bg-[#c0c0c0] border-b border-[#808080] text-xs'
              : 'relative flex items-center justify-between px-2 py-1 bg-[#F6F5F4] border-b border-[#DFDDD9] text-xs'
          }
        >
          <div className="flex items-center gap-0.5 flex-wrap">
            {(['File', 'Edit', 'View', 'Go', 'Communicator'] as const).map((name) => (
              <div key={name} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === name ? null : name)}
                  className={
                    isRetro
                      ? `px-2 py-0.5 text-xs ${
                          openMenu === name ? 'bg-[#000080] text-white' : 'text-black hover:bg-[#000080] hover:text-white'
                        }`
                      : `px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                          openMenu === name
                            ? 'bg-slate-200 text-slate-900'
                            : 'text-slate-700 hover:bg-slate-200/70'
                        }`
                  }
                >
                  {name}
                </button>

                {openMenu === name && (
                  <div
                    className={
                      isRetro
                        ? 'absolute left-0 top-full z-30 min-w-[260px] py-1 retro-bevel-out shadow-lg'
                        : 'absolute left-0 top-full mt-1 z-30 min-w-[270px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                    }
                  >
                    {menuItems[name].map((item) => (
                      <React.Fragment key={item.label}>
                        {item.divider && (
                          <div className={isRetro ? 'my-1 border-t border-[#808080] border-b border-b-white' : 'my-1 border-t border-slate-100'} />
                        )}
                        <button
                          type="button"
                          onClick={item.action}
                          className={
                            isRetro
                              ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-4 text-black hover:bg-[#000080] hover:text-white'
                              : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-4 text-slate-700 hover:bg-blue-50 hover:text-blue-800'
                          }
                        >
                          <span className="flex items-center gap-1.5">
                            {typeof item.checked === 'boolean' && (
                              <span className="w-3.5 inline-flex items-center justify-center font-mono">
                                {item.checked ? <Check className="w-3 h-3" /> : ''}
                              </span>
                            )}
                            <span>{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span className="text-[11px] opacity-70 font-mono shrink-0">{item.shortcut}</span>
                          )}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Right-aligned Help Menu just like Netscape 4.06 */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'Help' ? null : 'Help')}
              className={
                isRetro
                  ? `px-2 py-0.5 text-xs ${
                      openMenu === 'Help' ? 'bg-[#000080] text-white' : 'text-black hover:bg-[#000080] hover:text-white'
                    }`
                  : `px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      openMenu === 'Help'
                        ? 'bg-slate-200 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-200/70'
                    }`
              }
            >
              Help
            </button>
            {openMenu === 'Help' && (
              <div
                className={
                  isRetro
                    ? 'absolute right-0 top-full z-30 min-w-[250px] py-1 retro-bevel-out shadow-lg'
                    : 'absolute right-0 top-full mt-1 z-30 min-w-[250px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                }
              >
                {menuItems.Help.map((item) => (
                  <React.Fragment key={item.label}>
                    {item.divider && (
                      <div className={isRetro ? 'my-1 border-t border-[#808080] border-b border-b-white' : 'my-1 border-t border-slate-100'} />
                    )}
                    <button
                      type="button"
                      onClick={item.action}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs text-black hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-800'
                      }
                    >
                      {item.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* BAR 1: Navigation Toolbar + Left Vertical Grippy + Right Sailboat Throbber */}
        {!collapsedBars.nav && (
          <div
            className={
              isRetro
                ? 'flex items-center justify-between px-1.5 py-1 bg-[#c0c0c0] border-t border-white border-b border-[#808080]'
                : 'flex items-center justify-between px-2 py-1.5 bg-[#F6F5F4] border-b border-[#E3E1DD]'
            }
          >
            <div className="flex items-stretch min-w-0 overflow-x-auto">
              {renderVerticalGrippy('nav', 'Navigation Toolbar')}
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={historyIdx === 0}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px] disabled:opacity-40'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-40'
                  }
                >
                  {isRetro ? <NetscapeBackIcon /> : <ArrowLeft className="w-3.5 h-3.5" />}
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleForward}
                  disabled={historyIdx >= history.length - 1}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px] disabled:opacity-40'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-40'
                  }
                >
                  {isRetro ? <NetscapeForwardIcon /> : <ArrowRight className="w-3.5 h-3.5" />}
                  <span>Forward</span>
                </button>
                <button
                  type="button"
                  onClick={handleReload}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px]'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70'
                  }
                >
                  {isRetro ? (
                    <NetscapeReloadIcon className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                  ) : (
                    <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  )}
                  <span>Reload</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('about:mozzo')}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px]'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70'
                  }
                >
                  {isRetro ? <NetscapeHomeIcon /> : <Home className="w-3.5 h-3.5" />}
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('ai:gemini')}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px]'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70'
                  }
                >
                  {isRetro ? <NetscapeSearchIcon /> : <Search className="w-3.5 h-3.5" />}
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('about:memory')}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px]'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70'
                  }
                >
                  {isRetro ? <NetscapeMozzoIcon /> : <Cpu className="w-3.5 h-3.5" />}
                  <span>{isRetro ? 'Mozzo' : 'Memory'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusMessage('Print job queued cleanly (GTK3).')}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px] hidden sm:flex'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 hidden sm:flex'
                  }
                >
                  {isRetro ? <NetscapePrintIcon /> : <Printer className="w-3.5 h-3.5" />}
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('pageInfo')}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px] hidden sm:flex'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 hidden sm:flex'
                  }
                >
                  {isRetro ? <NetscapeSecurityIcon /> : <Shield className="w-3.5 h-3.5" />}
                  <span>Security</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(false);
                    setStatusMessage('Transfer stopped.');
                  }}
                  disabled={!isLoading}
                  className={
                    isRetro
                      ? 'retro-btn px-2 py-0.5 flex flex-col items-center gap-0.5 text-[10px] disabled:opacity-40'
                      : 'px-2 py-1 rounded flex items-center gap-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-40'
                  }
                >
                  {isRetro ? <NetscapeStopIcon /> : <Square className="w-3.5 h-3.5" />}
                  <span>Stop</span>
                </button>
              </div>
            </div>

            {/* Iconic Animated Mozzo Sailboat Throbber */}
            <button
              type="button"
              onClick={() => navigateTo('about:mozzo')}
              title="Mozzo Navigator"
              className={
                isRetro
                  ? 'w-10 h-10 p-0 shrink-0 flex items-center justify-center bg-[#093B42] border-t border-l border-[#808080] border-r border-b border-white overflow-hidden'
                  : 'w-8 h-8 p-0.5 shrink-0 rounded-md flex items-center justify-center bg-[#093B42] hover:opacity-90 transition-opacity overflow-hidden'
              }
            >
              <img
                src="/assets/mozzo-navigator-icon.svg"
                alt="Mozzo Navigator"
                className={`w-full h-full object-contain ${isLoading ? 'animate-pulse scale-95' : ''}`}
              />
            </button>
          </div>
        )}

        {/* BAR 2: Location Bar + Left Vertical Grippy */}
        {!collapsedBars.location && (
          <div
            className={
              isRetro
                ? 'relative flex items-center px-1.5 py-1 bg-[#c0c0c0] border-t border-white border-b border-[#808080]'
                : 'relative flex items-center px-2 py-1.5 bg-[#F6F5F4] border-b border-[#E3E1DD]'
            }
          >
            <div className="flex items-stretch w-full gap-2">
              {renderVerticalGrippy('location', 'Location Toolbar')}

              <div className="relative shrink-0 flex items-center">
                <button
                  type="button"
                  onClick={() => setBookmarksOpen((v) => !v)}
                  className={
                    isRetro
                      ? 'retro-btn px-1.5 py-0.5 text-xs flex items-center gap-1'
                      : 'px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 flex items-center gap-1'
                  }
                >
                  {isRetro ? <NetscapeBookmarksFolderIcon /> : <Bookmark className="w-3.5 h-3.5 text-amber-600" />}
                  {isRetro && <span className="text-[8px] text-[#404040] leading-none">▼</span>}
                  <span>Bookmarks</span>
                </button>
                {bookmarksOpen && (
                  <div
                    className={
                      isRetro
                        ? 'absolute left-0 top-full z-30 min-w-[200px] py-1 retro-bevel-out shadow-lg'
                        : 'absolute left-0 top-full mt-1 z-30 min-w-[210px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => navigateTo('ai:gemini')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      Google AI
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('ai:duck')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      Duck.ai
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('ai:perplexity')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      Perplexity
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('ai:chatgpt')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      ChatGPT
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('ai:claude')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      Claude AI
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('about:memory')}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50'
                      }
                    >
                      RAM &amp; Traffic Monitor
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleLocationSubmit} className="relative flex-1 flex items-center gap-1.5 min-w-0">
                <label
                  htmlFor="mozzo-location-input"
                  className="text-xs shrink-0 text-slate-700 inline-flex items-center gap-1"
                >
                  {isRetro && <NetscapeLocationPageIcon />}
                  <span>Location:</span>
                </label>
                <div className="relative flex-1 flex items-center min-w-0">
                  <input
                    id="mozzo-location-input"
                    ref={locationInputRef}
                    type="text"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    onDoubleClick={(e) => e.currentTarget.select()}
                    className={
                      isRetro
                        ? 'w-full pl-1.5 pr-5 py-[2px] text-xs font-sans retro-bevel-in text-black focus:outline-none'
                        : 'w-full pl-3 pr-7 py-1 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600'
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setLocationHistoryOpen((v) => !v)}
                    title="Location History"
                    aria-label="Location History"
                    className={
                      isRetro
                        ? 'absolute right-[2px] top-[2px] bottom-[2px] w-4 bg-[#c0c0c0] border-t border-l border-white border-r border-b border-[#404040] flex items-center justify-center text-[8px] text-black'
                        : 'absolute right-1.5 top-1 bottom-1 px-1 text-[10px] text-slate-500 hover:text-slate-800 rounded'
                    }
                  >
                    ▼
                  </button>
                  {locationHistoryOpen && (
                    <div
                      className={
                        isRetro
                          ? 'absolute left-0 right-0 top-full z-30 py-0.5 retro-bevel-out shadow-lg'
                          : 'absolute left-0 right-0 top-full mt-1 z-30 py-1 bg-white border border-slate-200 rounded-md shadow-lg'
                      }
                    >
                      {(Object.keys(ROUTE_URLS) as BrowserRoute[]).map((route) => (
                        <button
                          key={route}
                          type="button"
                          onClick={() => navigateTo(route)}
                          className={
                            isRetro
                              ? 'w-full text-left px-2 py-0.5 text-xs text-black hover:bg-[#000080] hover:text-white'
                              : 'w-full text-left px-3 py-1 text-xs font-mono text-slate-700 hover:bg-blue-50'
                          }
                        >
                          {ROUTE_URLS[route]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* BAR 3: Personal / AI Quick Toolbar + Left Vertical Grippy */}
        {!collapsedBars.personal && (
          <div
            className={
              isRetro
                ? 'flex items-center px-1.5 py-0.5 bg-[#c0c0c0] border-t border-white border-b border-[#808080]'
                : 'flex items-center px-2 py-1 bg-[#F6F5F4] border-b border-[#D5D3CF]'
            }
          >
            <div className="flex items-stretch w-full overflow-x-auto">
              {renderVerticalGrippy('personal', 'Personal Toolbar')}
              <div className="flex items-center gap-1">
                {[
                  { label: 'Google AI', route: 'ai:gemini' as BrowserRoute, channel: false },
                  { label: 'Duck.ai', route: 'ai:duck' as BrowserRoute, channel: false },
                  { label: 'Perplexity', route: 'ai:perplexity' as BrowserRoute, channel: false },
                  { label: 'ChatGPT', route: 'ai:chatgpt' as BrowserRoute, channel: false },
                  { label: 'Claude', route: 'ai:claude' as BrowserRoute, channel: false },
                  { label: 'RAM & Traffic', route: 'about:memory' as BrowserRoute, channel: true },
                  { label: 'About Mozzo', route: 'about:mozzo' as BrowserRoute, channel: true },
                ].map((link) => {
                  const active = currentRoute === link.route;
                  return (
                    <button
                      key={link.label}
                      type="button"
                      onClick={() => navigateTo(link.route)}
                      className={
                        isRetro
                          ? `retro-btn px-2 py-0.5 text-[11px] whitespace-nowrap inline-flex items-center gap-1 ${
                              active ? 'retro-btn-active font-bold' : ''
                            }`
                          : `px-2.5 py-0.5 rounded text-xs whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-blue-100 text-blue-800 font-medium'
                                : 'text-slate-700 hover:bg-slate-200/70'
                            }`
                      }
                    >
                      {isRetro && (link.channel ? <NetscapeChannelIcon /> : <NetscapePenIcon />)}
                      <span>{link.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SINGLE SHARED DOCK ROW FOR COLLAPSED TOOLBARS (▶ side-by-side chips, just like Netscape 4.06!) */}
        {anyCollapsed && (
          <div
            className={
              isRetro
                ? 'flex items-center gap-1 px-1 py-0.5 bg-[#c0c0c0] border-t border-white border-b border-[#808080]'
                : 'flex items-center gap-1.5 px-2 py-1 bg-[#EBEAE8] border-b border-[#D5D3CF] flex-wrap'
            }
          >
            {collapsedBars.nav && renderDockedChip('nav', 'Nav', 'Navigation Toolbar')}
            {collapsedBars.location && renderDockedChip('location', 'Location', 'Location Toolbar')}
            {collapsedBars.personal && renderDockedChip('personal', 'Bookmarks', 'Personal Toolbar')}
          </div>
        )}

        {/* Inline Find in Page Bar (View/Edit -> Find in Page) */}
        {findBarOpen && (
          <div
            className={
              isRetro
                ? 'flex items-center justify-between gap-2 px-2 py-1 bg-[#c0c0c0] border-b border-[#808080] text-xs'
                : 'flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs'
            }
          >
            <div className="flex items-center gap-2 flex-1">
              <span className="font-medium">Find:</span>
              <input
                ref={findInputRef}
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Search in current view..."
                className={
                  isRetro
                    ? 'px-2 py-0.5 text-xs retro-bevel-in w-56 focus:outline-none'
                    : 'px-2.5 py-0.5 text-xs bg-white border border-slate-300 rounded w-56 focus:outline-none focus:ring-1 focus:ring-blue-600'
                }
              />
              {findQuery.trim() && (
                <span className="text-[11px] text-slate-600">
                  Highlighting &ldquo;{findQuery}&rdquo;
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setFindBarOpen(false);
                setFindQuery('');
              }}
              className="p-0.5 text-slate-600 hover:text-slate-900"
              aria-label="Close Find Bar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Simulated WebKit2GTK Viewport */}
        <div
          style={{ fontSize: `${fontScale}%` }}
          className={
            isRetro
              ? 'min-h-[370px] bg-[#c0c0c0] p-5 border-t border-[#404040]'
              : 'min-h-[370px] bg-white p-6'
          }
        >
          {currentRoute === 'about:mozzo' && (
            isRetro ? (
              /* Authentic 1998 Netscape Communicator 4.06 About Page Layout (English) */
              <div className="max-w-3xl mx-auto retro-serif text-black space-y-6">
                <div className="text-center font-bold text-lg">
                  Mozzo Navigator (Linux GTK3)
                </div>

                <div className="flex flex-col sm:flex-row gap-6 items-start">
                  <div className="shrink-0 flex flex-col items-center">
                    <div className="w-[88px] h-[88px] p-0 bg-[#093B42] border border-black flex items-center justify-center overflow-hidden">
                      <img
                        src="/assets/mozzo-navigator-icon.svg"
                        alt="Mozzo Navigator Logo"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="tracking-[0.25em] text-sm mt-2 font-normal">MOZZO</div>
                  </div>
                  <div className="text-xs leading-relaxed space-y-2.5">
                    <p>Copyright © 2026 Mozzo Navigator Project — Python + GTK3 + WebKit2GTK.</p>
                    <p>
                      Built for older Linux PCs with limited RAM where SeaMonkey no longer renders modern JavaScript or AI chat interfaces.
                    </p>
                    <p>
                      Click any left grippy handle [▼] to collapse toolbars, or open <strong>View</strong> to switch back to Modern GTK3 style at any time.
                    </p>
                  </div>
                </div>

                <hr className="border-0 border-t border-[#808080] border-b border-white my-2" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-[11px] leading-snug">
                  <div className="flex items-start gap-3">
                    <span className="px-2 py-1 bg-white border border-black font-mono font-bold shrink-0">
                      WebKit2
                    </span>
                    <span>
                      Powered by WebKit2GTK 4.1 with shared secondary web process ({lowRamOn ? 'ACTIVE' : 'OFF'}).
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="px-2 py-1 bg-white border border-black font-mono font-bold shrink-0">
                      LowRAM
                    </span>
                    <span>
                      Minimum 1 GB RAM (with swap/ZRAM). Document-viewer cache &amp; memory-pressure release.
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="px-2 py-1 bg-white border border-black font-mono font-bold shrink-0">
                      AdBlock
                    </span>
                    <span>
                      Native UserContentFilterStore blocking trackers &amp; ads ({adblockOn ? 'ENABLED' : 'PAUSED'}).
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="px-2 py-1 bg-white border border-black font-mono font-bold shrink-0">
                      AIChats
                    </span>
                    <span>
                      Persistent local CookieManager SQLite store for Google AI, Duck.ai, Perplexity, ChatGPT &amp; Claude logins.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Modern GTK3 Start Page (English) */
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-3.5">
                    <img
                      src="/assets/mozzo-navigator-icon.svg"
                      alt="Mozzo Navigator"
                      className="w-12 h-12 rounded-xl shrink-0"
                    />
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Mozzo Navigator</h2>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Lightweight Linux browser in Python + GTK3 + WebKit2GTK for older PCs &amp; modern AI chats.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleTheme('retro90s')}
                    className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Try 90s Classic CSS
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('ai:gemini')}
                    className="p-3.5 text-left border border-slate-200 rounded-lg hover:border-blue-600 transition-colors"
                  >
                    <div className="text-sm font-semibold text-slate-900">Google AI</div>
                    <div className="text-xs text-slate-500 mt-1">Lightweight Google AI Mode</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('ai:chatgpt')}
                    className="p-3.5 text-left border border-slate-200 rounded-lg hover:border-blue-600 transition-colors"
                  >
                    <div className="text-sm font-semibold text-slate-900">ChatGPT</div>
                    <div className="text-xs text-slate-500 mt-1">Modern JS via WebKit2GTK</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('about:memory')}
                    className="p-3.5 text-left border border-slate-200 rounded-lg hover:border-blue-600 transition-colors"
                  >
                    <div className="text-sm font-semibold text-slate-900">RAM &amp; Traffic</div>
                    <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      {estimate.idleRamRange} idle
                    </div>
                  </button>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
                  Tip: Click the vertical grippy handles on the left of any horizontal bar to collapse it and reclaim vertical screen space on compact displays.
                </div>
              </div>
            )
          )}

          {(currentRoute === 'ai:gemini' ||
            currentRoute === 'ai:duck' ||
            currentRoute === 'ai:perplexity' ||
            currentRoute === 'ai:chatgpt' ||
            currentRoute === 'ai:claude') && (
            <div
              className={`max-w-2xl mx-auto flex flex-col h-[310px] ${
                isRetro ? 'bg-white retro-bevel-in p-3 text-black' : 'border border-slate-200 rounded-lg p-4 bg-slate-50/40'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200 text-xs">
                <span className="font-semibold">
                  {currentRoute === 'ai:gemini'
                    ? 'Google AI (WebKit2GTK Session)'
                    : currentRoute === 'ai:duck'
                    ? 'Duck.ai (WebKit2GTK Session)'
                    : currentRoute === 'ai:perplexity'
                    ? 'Perplexity (WebKit2GTK Session)'
                    : currentRoute === 'ai:chatgpt'
                    ? 'ChatGPT (WebKit2GTK Session)'
                    : 'Claude AI (WebKit2GTK Session)'}
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {blockImagesOn ? 'Images OFF · ' : ''}
                  {adblockOn ? 'Trackers Blocked' : 'Standard'}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? isRetro
                          ? 'bg-[#e6e6e6] border border-[#808080] ml-8'
                          : 'bg-blue-700 text-white rounded-lg ml-10'
                        : isRetro
                        ? 'bg-[#f4f4f4] border border-[#c0c0c0] mr-8'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-lg mr-10'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendTestChat} className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a test message in AI chat..."
                  className={
                    isRetro
                      ? 'flex-1 px-2 py-1 text-xs retro-bevel-in focus:outline-none'
                      : 'flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600'
                  }
                />
                <button
                  type="submit"
                  className={
                    isRetro
                      ? 'retro-bevel-out-thin px-3 py-1 text-xs font-bold flex items-center gap-1'
                      : 'px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 flex items-center gap-1'
                  }
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          )}

          {currentRoute === 'about:memory' && (
            <div className={`max-w-2xl mx-auto ${isRetro ? 'bg-white retro-bevel-in p-4 text-black' : 'space-y-4'}`}>
              <h3 className={`text-sm font-bold ${isRetro ? 'retro-serif text-base mb-2' : 'text-slate-900'}`}>
                Memory &amp; Traffic Saver Inspector
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className={isRetro ? 'p-2 border border-[#808080] bg-[#f0f0f0]' : 'p-3 border border-slate-200 rounded-lg bg-slate-50'}>
                  <div className="text-slate-500">WebKit Processes</div>
                  <div className="font-mono font-bold text-sm mt-1 tabular-nums">
                    {lowRamOn ? '1 (Shared)' : 'Multi'}
                  </div>
                </div>
                <div className={isRetro ? 'p-2 border border-[#808080] bg-[#f0f0f0]' : 'p-3 border border-slate-200 rounded-lg bg-slate-50'}>
                  <div className="text-slate-500">Idle RAM</div>
                  <div className="font-mono font-bold text-sm mt-1 tabular-nums">{estimate.idleRamRange}</div>
                </div>
                <div className={isRetro ? 'p-2 border border-[#808080] bg-[#f0f0f0]' : 'p-3 border border-slate-200 rounded-lg bg-slate-50'}>
                  <div className="text-slate-500">AI Chat RAM</div>
                  <div className="font-mono font-bold text-sm mt-1 tabular-nums">{estimate.aiChatRamRange}</div>
                </div>
                <div className={isRetro ? 'p-2 border border-[#808080] bg-[#f0f0f0]' : 'p-3 border border-slate-200 rounded-lg bg-slate-50'}>
                  <div className="text-slate-500">Traffic Saved</div>
                  <div className="font-mono font-bold text-sm mt-1 tabular-nums text-emerald-700">
                    -{estimate.estimatedSavingsPct}%
                  </div>
                </div>
              </div>
              <div className="mt-3 p-3 rounded border border-slate-200 bg-slate-50/70 text-xs space-y-1.5">
                <div className="font-semibold text-slate-800">
                  Security &amp; HTTP Identity ({config.strictSecurity ? 'Sandbox + TLS Strict + No-WebRTC' : 'TLS Strict'})
                </div>
                <div className="font-mono text-[11px] text-slate-600 break-all">
                  User-Agent:{' '}
                  {config.userAgentProfile === 'firefoxLinux'
                    ? 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0'
                    : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'}
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                Linux x86_64 benchmark estimate: full browsers (Firefox/Chromium) often exceed 700–950 MB with just a few tabs, while legacy SeaMonkey cannot render modern AI web apps. Mozzo Navigator isolates WebKit2GTK in a shared process to run smoothly on 1–2 GB RAM machines.
              </p>
            </div>
          )}
        </div>

        {/* Classic Bottom Status Bar */}
        <div
          className={
            isRetro
              ? 'flex items-center justify-between gap-1 px-1 py-0.5 bg-[#c0c0c0] border-t border-white text-[11px] text-black'
              : 'flex items-center justify-between px-3 py-1 bg-[#EBEAE8] border-t border-[#D5D3CF] text-[11px] text-slate-600'
          }
        >
          <div className={isRetro ? 'flex items-center gap-1.5 flex-1 min-w-0 px-1.5 py-[1px] retro-bevel-in-thin' : 'flex items-center gap-2 truncate'}>
            <Lock className="w-3 h-3 shrink-0" />
            <span className="truncate">{statusMessage}</span>
          </div>

          <div className={isRetro ? 'flex items-center gap-1.5 shrink-0 px-1.5 py-[1px] retro-bevel-in-thin' : 'flex items-center gap-2 shrink-0'}>
            <button
              type="button"
              onClick={() => setBlockImagesOn((v) => !v)}
              title="Toggle heavy image blocking"
              className={`inline-flex items-center gap-1 px-1 py-0 rounded text-[10px] ${
                blockImagesOn ? 'text-amber-800 font-semibold' : ''
              }`}
            >
              <ImageOff className="w-3 h-3" />
              <span>{blockImagesOn ? 'NoImg' : 'Img'}</span>
            </button>
            <button
              type="button"
              onClick={() => setAdblockOn((v) => !v)}
              title="Toggle Adblock"
              className="inline-flex items-center gap-1 px-1 py-0 rounded text-[10px]"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-700" />
              <span>{adblockOn ? 'Adblock' : 'Raw'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme(isRetro ? 'modernGtk' : 'retro90s')}
              title="Switch GTK3 / 90s CSS theme"
              className="inline-flex items-center gap-1 px-1 py-0 rounded text-[10px] font-mono"
            >
              <span>{isRetro ? '90s CSS' : 'GTK3'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reference / Page Source / Page Info Modals */}
      {activeModal !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div className="text-sm font-semibold text-slate-900">
                {activeModal === 'refMain' && 'Original Reference: Netscape Communicator 4.06'}
                {activeModal === 'refView' && 'Original Reference: View Menu & Docked Grippy Chips'}
                {activeModal === 'pageSource' && `Page Source — ${ROUTE_URLS[currentRoute]}`}
                {activeModal === 'pageInfo' && `Page Info & Security — ${ROUTE_URLS[currentRoute]}`}
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                aria-label="Close dialog"
                className="p-1 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50">
              {(activeModal === 'refMain' || activeModal === 'refView') && (
                <>
                  <div className="flex items-center gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setRefImgError(false);
                        setActiveModal('refMain');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        activeModal === 'refMain'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Main Window
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRefImgError(false);
                        setActiveModal('refView');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        activeModal === 'refView'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      View Menu &amp; Grippy Chips
                    </button>
                  </div>
                  {refImgError ? (
                    <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded">
                      Netscape 4.06 reference screenshot unavailable.
                    </div>
                  ) : (
                    <img
                      src={
                        activeModal === 'refView'
                          ? '/assets/aistudio/Screenshot_3_cc3828ec.png'
                          : '/assets/aistudio/Screenshot_2_63c3a3db.png'
                      }
                      alt="Netscape Communicator 4.06 original reference"
                      referrerPolicy="no-referrer"
                      onError={() => setRefImgError(true)}
                      className="max-h-[70vh] mx-auto w-auto rounded border border-slate-300"
                    />
                  )}
                  <p className="text-xs text-slate-600 mt-3">
                    {activeModal === 'refView'
                      ? 'Collapsed toolbars dock side-by-side as slim horizontal [▶] grippy chips in one row beneath active bars, alongside classic View menu items.'
                      : 'Notice the slim vertical grippy handles along the left edge of each bar, the right-aligned Help menu, and the recessed bottom status bar panels.'}
                  </p>
                </>
              )}

              {activeModal === 'pageSource' && (
                <pre className="p-3.5 bg-slate-950 text-slate-100 rounded text-xs font-mono overflow-x-auto max-h-[60vh] leading-relaxed">
                  {`<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Mozzo Navigator — ${ROUTE_URLS[currentRoute]}</title>\n</head>\n<body>\n  <!-- Rendered by WebKit2GTK 4.1 (${lowRamOn ? 'SHARED_SECONDARY_PROCESS' : 'STANDARD'}) -->\n  <main data-theme="${themeMode}" data-adblock="${adblockOn}" data-images="${!blockImagesOn}">\n    <h1>${currentRoute}</h1>\n  </main>\n</body>\n</html>`}
                </pre>
              )}

              {activeModal === 'pageInfo' && (
                <dl className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                  <div className="p-3 flex justify-between gap-4">
                    <dt className="text-slate-500">Location</dt>
                    <dd className="font-mono text-slate-900">{ROUTE_URLS[currentRoute]}</dd>
                  </div>
                  <div className="p-3 flex justify-between gap-4">
                    <dt className="text-slate-500">Security &amp; Sandbox</dt>
                    <dd className="font-mono text-emerald-700">
                      {config.strictSecurity ? 'TLS FAIL + WebKit Sandbox + No-WebRTC' : 'TLS FAIL'}
                    </dd>
                  </div>
                  <div className="p-3 flex justify-between gap-4">
                    <dt className="text-slate-500">HTTP User-Agent ID</dt>
                    <dd className="font-mono text-slate-800 text-right break-all">{activeUaString}</dd>
                  </div>
                  <div className="p-3 flex justify-between gap-4">
                    <dt className="text-slate-500">Encoding &amp; Font Scale</dt>
                    <dd className="font-mono text-slate-800 tabular-nums">UTF-8 · {fontScale}%</dd>
                  </div>
                  <div className="p-3 flex justify-between gap-4">
                    <dt className="text-slate-500">Adblock &amp; Images</dt>
                    <dd className="font-mono text-slate-800">
                      {adblockOn ? 'Filter ON' : 'Filter OFF'} · {blockImagesOn ? 'Images Blocked' : 'Images Shown'}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
