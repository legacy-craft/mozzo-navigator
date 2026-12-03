import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronRight,
  Cpu,
  Folder,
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
  'ai:chatgpt': 'https://chatgpt.com/',
  'ai:duck': 'https://duck.ai/',
  'ddg:lite': 'https://lite.duckduckgo.com/lite/',
  'ai:gemini': 'https://www.google.com/ai',
  'ai:perplexity': 'https://www.perplexity.ai/',
  'about:memory': 'about:memory',
};

const SEARCH_ENGINE_PRESETS = {
  duckduckgo_lite: {
    label: 'DuckDuckGo Lite',
    homeUrl: 'https://lite.duckduckgo.com/lite/',
    template: 'https://lite.duckduckgo.com/lite/?q={query}',
  },
  qwant: {
    label: 'Qwant (EU)',
    homeUrl: 'https://www.qwant.com/',
    template: 'https://www.qwant.com/?q={query}',
  },
  ecosia: {
    label: 'Ecosia (EU)',
    homeUrl: 'https://www.ecosia.org/',
    template: 'https://www.ecosia.org/search?q={query}',
  },
  startpage: {
    label: 'Startpage (EU)',
    homeUrl: 'https://www.startpage.com/',
    template: 'https://www.startpage.com/sp/search?query={query}',
  },
  google: {
    label: 'Google',
    homeUrl: 'https://www.google.com/',
    template: 'https://www.google.com/search?q={query}',
  },
} as const;

type SearchEngineKey = keyof typeof SEARCH_ENGINE_PRESETS | 'custom';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

interface PreviewBookmarkItem {
  label: string;
  url: string;
  route?: BrowserRoute;
}

interface PreviewBookmarkFolder {
  name: string;
  items: PreviewBookmarkItem[];
  subfolders?: PreviewBookmarkFolder[];
}

const INITIAL_PERSONAL_TOOLBAR: PreviewBookmarkItem[] = [
  { label: 'About Mozzo', url: 'about:mozzo', route: 'about:mozzo' },
  { label: 'ChatGPT', url: 'https://chatgpt.com/', route: 'ai:chatgpt' },
  { label: 'Duck.ai', url: 'https://duck.ai/', route: 'ai:duck' },
  { label: 'DuckDuckGo Lite', url: 'https://lite.duckduckgo.com/lite/', route: 'ddg:lite' },
  { label: 'Google AI', url: 'https://www.google.com/ai', route: 'ai:gemini' },
  { label: 'Perplexity', url: 'https://www.perplexity.ai/', route: 'ai:perplexity' },
  { label: 'RAM & Traffic', url: 'about:memory', route: 'about:memory' },
];

const NETSCAPE_BOOKMARK_FOLDERS: PreviewBookmarkFolder[] = [
  {
    name: 'Search',
    items: [
      { label: 'DuckDuckGo Lite', url: 'https://lite.duckduckgo.com/lite/', route: 'ddg:lite' },
      { label: 'Ecosia (EU)', url: 'https://www.ecosia.org/' },
      { label: 'FrogFind (Retro HTML)', url: 'http://frogfind.com/' },
      { label: 'Qwant (EU)', url: 'https://www.qwant.com/' },
      { label: 'Startpage (EU)', url: 'https://www.startpage.com/' },
      { label: 'Wiby (Classic Web)', url: 'http://wiby.me/' },
    ],
  },
  { name: 'Business and Finance', items: [] },
  {
    name: 'Computers and Internet',
    items: [
      { label: 'Archive.org Software', url: 'https://archive.org/details/software' },
      { label: 'Debian', url: 'https://www.debian.org/' },
      { label: 'DistroWatch', url: 'https://distrowatch.com/' },
      { label: 'F-Droid (FOSS Apps)', url: 'https://f-droid.org/' },
      { label: 'Kernel.org', url: 'https://www.kernel.org/' },
      { label: 'Mozzo Navigator (GitHub)', url: 'https://github.com/legacy-craft/mozzo-navigator' },
    ],
  },
  {
    name: 'Directories',
    items: [
      { label: 'Internet Archive', url: 'https://archive.org/' },
      { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/' },
      { label: 'Project Gutenberg', url: 'https://www.gutenberg.org/' },
      { label: 'Wikipedia', url: 'https://en.wikipedia.org/' },
      { label: 'Wiktionary', url: 'https://en.wiktionary.org/' },
    ],
  },
  {
    name: 'Entertainment and Lifestyle',
    items: [
      { label: 'Free Music Archive', url: 'https://freemusicarchive.org/' },
      { label: 'LibriVox (Free Audiobooks)', url: 'https://librivox.org/' },
      { label: 'Standard Ebooks', url: 'https://standardebooks.org/' },
    ],
  },
  {
    name: 'News and Sports',
    items: [
      { label: '68k News (Retro HTML)', url: 'http://68k.news/' },
      { label: 'LWN.net (Linux News)', url: 'https://lwn.net/' },
      { label: 'Wikinews', url: 'https://en.wikinews.org/' },
    ],
  },
  { name: 'Shopping and Classifieds', items: [] },
  {
    name: 'Travel and Leisure',
    items: [
      { label: 'OpenTopoMap', url: 'https://opentopomap.org/' },
      { label: 'Wikivoyage (Free Guides)', url: 'https://en.wikivoyage.org/' },
    ],
  },
  {
    name: 'Time Capsule',
    subfolders: [
      {
        name: '90s Portals & Hosts',
        items: [
          { label: 'AltaVista (1997)', url: 'https://web.archive.org/web/199706id_/http://altavista.digital.com/' },
          { label: 'Excite (1996)', url: 'https://web.archive.org/web/199610id_/http://www.excite.com/' },
          { label: 'GeoCities (1996)', url: 'https://web.archive.org/web/199610id_/http://www.geocities.com/' },
          { label: 'Infoseek (1996)', url: 'https://web.archive.org/web/199605id_/http://www.infoseek.com/' },
          { label: 'Lycos (1996)', url: 'https://web.archive.org/web/199610id_/http://www.lycos.com/' },
          { label: 'Prodigy (1996)', url: 'https://web.archive.org/web/199610id_/http://www.prodigy.com/' },
          { label: 'Tripod (1996)', url: 'https://web.archive.org/web/199610id_/http://www.tripod.com/' },
          { label: 'Yahoo! (Jun 1997)', url: 'https://web.archive.org/web/199706id_/http://www.yahoo.com/' },
        ],
      },
      {
        name: 'University Birthplaces',
        items: [
          {
            label: 'Google! BackRub — Stanford (1997)',
            url: 'https://web.archive.org/web/199712id_/http://backrub.stanford.edu/',
          },
          {
            label: 'Google! Beta — Stanford (1998)',
            url: 'https://web.archive.org/web/199811id_/http://google.stanford.edu/',
          },
          { label: 'MIT AI Lab (1996)', url: 'https://web.archive.org/web/199612id_/http://www.ai.mit.edu/' },
          { label: 'NCSA Mosaic — UIUC (1996)', url: 'https://web.archive.org/web/199611id_/http://www.ncsa.uiuc.edu/' },
          {
            label: 'Stanford Database Group (1997)',
            url: 'https://web.archive.org/web/199706id_/http://www-db.stanford.edu/',
          },
          { label: 'SunSITE UNC (1997)', url: 'https://web.archive.org/web/199706id_/http://sunsite.unc.edu/' },
          { label: 'UC Berkeley CS (1997)', url: 'https://web.archive.org/web/199706id_/http://www.cs.berkeley.edu/' },
        ],
      },
    ],
    items: [
      { label: 'CERN — First Website (HTTP)', url: 'http://info.cern.ch/' },
      { label: 'Debian GNU/Linux (Jun 1997)', url: 'https://web.archive.org/web/199706id_/http://www.debian.org/' },
      { label: 'Linux.org (1997)', url: 'https://web.archive.org/web/199706id_/http://www.linux.org/' },
      { label: 'NASA (Jun 1997)', url: 'https://web.archive.org/web/199706id_/http://www.nasa.gov/' },
      {
        label: 'Netscape Communicator 4 (1997)',
        url: 'https://web.archive.org/web/199706id_/http://home.netscape.com/flash2/comprod/products/communicator/index.html',
      },
      { label: 'Netscape Home (Jun 1998)', url: 'https://web.archive.org/web/199806id_/http://home.netscape.com/' },
      { label: 'Wikipedia (May 2001)', url: 'https://web.archive.org/web/200105id_/http://www.wikipedia.com/' },
    ],
  },
  { name: 'Personal Bookmarks', items: [] },
];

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
  const [hoveredFolder, setHoveredFolder] = useState<string | null>(null);
  const [hoveredSubfolder, setHoveredSubfolder] = useState<string | null>(null);
  const [personalToolbarItems, setPersonalToolbarItems] = useState<PreviewBookmarkItem[]>(INITIAL_PERSONAL_TOOLBAR);
  const [isDropOverPersonal, setIsDropOverPersonal] = useState<boolean>(false);
  const [externalPreview, setExternalPreview] = useState<{ label: string; url: string; folder?: string } | null>(null);
  const [locationHistoryOpen, setLocationHistoryOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [throbberBw, setThrobberBw] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('Document: Done.');

  // Preview runtime View toggles
  const [adblockOn, setAdblockOn] = useState<boolean>(config.builtInAdblock);
  const [blockImagesOn, setBlockImagesOn] = useState<boolean>(false);
  const [lowRamOn, setLowRamOn] = useState<boolean>(config.sharedSecondaryProcess);
  const [useFirefoxUa, setUseFirefoxUa] = useState<boolean>(config.userAgentProfile === 'firefoxLinux');
  const [fontScale, setFontScale] = useState<number>(100);
  const [findBarOpen, setFindBarOpen] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>('');
  const [activeModal, setActiveModal] = useState<
    'none' | 'refMain' | 'refView' | 'pageSource' | 'pageInfo' | 'searchEngine'
  >('none');
  const [searchEngine, setSearchEngine] = useState<SearchEngineKey>('duckduckgo_lite');
  const [customSearchUrl, setCustomSearchUrl] = useState<string>('');
  const [draftEngine, setDraftEngine] = useState<SearchEngineKey>('duckduckgo_lite');
  const [draftCustomSearchUrl, setDraftCustomSearchUrl] = useState<string>('');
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

  useEffect(() => {
    if (!isLoading) {
      setThrobberBw(false);
      return;
    }
    setThrobberBw(true);
    const id = window.setInterval(() => {
      setThrobberBw((prev) => !prev);
    }, 320);
    return () => window.clearInterval(id);
  }, [isLoading]);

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
    setHoveredFolder(null);
    setLocationHistoryOpen(false);
    setExternalPreview(null);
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

  const openPreviewBookmark = (item: PreviewBookmarkItem, folderName?: string) => {
    if (item.route) {
      navigateTo(item.route);
      return;
    }
    setOpenMenu(null);
    setBookmarksOpen(false);
    setHoveredFolder(null);
    setLocationHistoryOpen(false);
    setIsLoading(true);
    setLocationInput(item.url);
    setExternalPreview({ label: item.label, url: item.url, folder: folderName });
    setStatusMessage(`Transferring data from ${item.url}...`);
    window.setTimeout(() => {
      setIsLoading(false);
      setStatusMessage('Document: Done.');
    }, 420);
  };

  const addCurrentPageToPersonalToolbar = (customLabel?: string, customUrl?: string) => {
    const targetUrl = (customUrl || locationInput || ROUTE_URLS[currentRoute]).trim();
    let label = customLabel?.trim() || '';
    if (!label) {
      if (externalPreview && externalPreview.url === targetUrl) {
        label = externalPreview.label;
      } else {
        const matched = INITIAL_PERSONAL_TOOLBAR.find((i) => i.url === targetUrl);
        label = matched ? matched.label : targetUrl.replace(/^https?:\/\//, '').split('/')[0] || targetUrl;
      }
    }
    if (label.length > 24) label = `${label.slice(0, 21)}...`;

    setPersonalToolbarItems((prev) => {
      if (prev.some((i) => i.url === targetUrl)) {
        setStatusMessage(`Already on Personal Toolbar: ${label}`);
        return prev;
      }
      setStatusMessage(`Added to Personal Toolbar: ${label}`);
      return [...prev, { label, url: targetUrl, route: externalPreview ? undefined : currentRoute }];
    });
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

  const activeSearchLabel =
    searchEngine === 'custom' ? 'Custom' : SEARCH_ENGINE_PRESETS[searchEngine].label;

  const activeSearchHomeUrl =
    searchEngine === 'custom'
      ? customSearchUrl || SEARCH_ENGINE_PRESETS.duckduckgo_lite.homeUrl
      : SEARCH_ENGINE_PRESETS[searchEngine].homeUrl;

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = locationInput.trim().toLowerCase();
    if (raw.includes('google.com/ai') || raw.includes('google ai') || raw.includes('gemini')) return navigateTo('ai:gemini');
    if (raw.includes('duck.ai')) return navigateTo('ai:duck');
    if (raw.includes('perplexity')) return navigateTo('ai:perplexity');
    if (raw.includes('chatgpt') || raw.includes('openai')) return navigateTo('ai:chatgpt');
    if (raw.includes('lite.duckduckgo') || raw.includes('duckduckgo')) return navigateTo('ddg:lite');
    if (raw.includes('memory') || raw.includes('ram') || raw.includes('traffic')) return navigateTo('about:memory');
    if (raw && !raw.startsWith('about:') && !raw.includes('.')) {
      const tpl =
        searchEngine === 'custom'
          ? customSearchUrl || SEARCH_ENGINE_PRESETS.duckduckgo_lite.template
          : SEARCH_ENGINE_PRESETS[searchEngine].template;
      const targetUrl = tpl.replace('{query}', encodeURIComponent(locationInput.trim()));
      setLocationInput(targetUrl);
      setStatusMessage(`Search (${activeSearchLabel}): ${targetUrl}`);
      return;
    }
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
    ? 'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0'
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
        label: 'Set Search Engine...',
        divider: true,
        action: () => {
          setOpenMenu(null);
          setDraftEngine(searchEngine);
          setDraftCustomSearchUrl(customSearchUrl);
          setActiveModal('searchEngine');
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
        label: 'User-Agent: Firefox 136 Linux',
        checked: useFirefoxUa,
        action: () => {
          setOpenMenu(null);
          setUseFirefoxUa((v) => !v);
          setStatusMessage(!useFirefoxUa ? 'UA switched to Firefox 136 Linux.' : 'UA switched to Safari/WebKit Linux.');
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
      { label: 'ChatGPT', action: () => navigateTo('ai:chatgpt') },
      { label: 'Duck.ai', action: () => navigateTo('ai:duck') },
      { label: 'DuckDuckGo Lite', action: () => navigateTo('ddg:lite') },
      { label: 'Google AI', action: () => navigateTo('ai:gemini') },
      { label: 'Perplexity', action: () => navigateTo('ai:perplexity') },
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
      { label: 'ChatGPT Web', divider: true, action: () => navigateTo('ai:chatgpt') },
      { label: 'Duck.ai', action: () => navigateTo('ai:duck') },
      { label: 'DuckDuckGo Lite', action: () => navigateTo('ddg:lite') },
      { label: 'Google AI', action: () => navigateTo('ai:gemini') },
      { label: 'Perplexity', action: () => navigateTo('ai:perplexity') },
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
                  title={`Search (${activeSearchLabel})`}
                  onClick={() => {
                    setLocationInput(activeSearchHomeUrl);
                    setStatusMessage(`Search engine (${activeSearchLabel}): ${activeSearchHomeUrl}`);
                  }}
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
                className={`w-full h-full object-contain transition-[filter] duration-100 ${
                  isLoading && throbberBw ? 'grayscale contrast-125' : ''
                }`}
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
                  onClick={() => {
                    setBookmarksOpen((v) => !v);
                    setHoveredFolder(null);
                  }}
                  className={
                    isRetro
                      ? 'retro-btn px-1.5 py-0.5 text-xs flex items-center gap-1'
                      : 'px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 flex items-center gap-1'
                  }
                >
                  {isRetro ? <NetscapeBookmarksFolderIcon /> : <Bookmark className="w-3.5 h-3.5 text-teal-700" />}
                  {isRetro && <span className="text-[8px] text-[#404040] leading-none">▼</span>}
                  <span>Bookmarks</span>
                </button>
                {bookmarksOpen && (
                  <div
                    className={
                      isRetro
                        ? 'absolute left-0 top-full z-30 min-w-[230px] py-1 retro-bevel-out shadow-lg'
                        : 'absolute left-0 top-full mt-1 z-30 min-w-[240px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        addCurrentPageToPersonalToolbar();
                        setBookmarksOpen(false);
                      }}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-4 hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-4 hover:bg-blue-50'
                      }
                    >
                      <span>Add Bookmark</span>
                      <span className="text-[10px] opacity-70 font-mono">Ctrl+D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBookmarksOpen(false);
                        setStatusMessage('bookmarks.html stores Personal Toolbar Folder & Netscape categories.');
                      }}
                      className={
                        isRetro
                          ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-4 hover:bg-[#000080] hover:text-white'
                          : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-4 hover:bg-blue-50'
                      }
                    >
                      <span>Edit Bookmarks...</span>
                      <span className="text-[10px] opacity-70 font-mono">Ctrl+B</span>
                    </button>

                    <div className={isRetro ? 'my-1 border-t border-[#808080] border-b border-b-white' : 'my-1 border-t border-slate-100'} />

                    {/* Personal Toolbar Folder */}
                    <div
                      className="relative"
                      onMouseEnter={() => setHoveredFolder('Personal Toolbar Folder')}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setHoveredFolder((cur) =>
                            cur === 'Personal Toolbar Folder' ? null : 'Personal Toolbar Folder',
                          )
                        }
                        className={
                          isRetro
                            ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-2 hover:bg-[#000080] hover:text-white'
                            : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-blue-50'
                        }
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          {isRetro ? <NetscapeBookmarksFolderIcon /> : <Folder className="w-3.5 h-3.5 text-amber-600" />}
                          <span>Personal Toolbar Folder</span>
                        </span>
                        <ChevronRight className="w-3 h-3 opacity-70 shrink-0" />
                      </button>
                      {hoveredFolder === 'Personal Toolbar Folder' && (
                        <div
                          className={
                            isRetro
                              ? 'absolute left-full top-0 z-40 min-w-[205px] py-1 retro-bevel-out shadow-lg'
                              : 'absolute left-full top-0 z-40 min-w-[215px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                          }
                        >
                          {personalToolbarItems.map((item) => (
                            <button
                              key={`${item.label}-${item.url}`}
                              type="button"
                              onClick={() => openPreviewBookmark(item, 'Personal Toolbar Folder')}
                              className={
                                isRetro
                                  ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white truncate'
                                  : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 truncate'
                              }
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className={isRetro ? 'my-1 border-t border-[#808080] border-b border-b-white' : 'my-1 border-t border-slate-100'} />

                    {/* Netscape Category Folders (including FOSS resources & Time Capsule Easter Egg) */}
                    {NETSCAPE_BOOKMARK_FOLDERS.map((folder) => {
                      const hasSubs = Boolean(folder.subfolders && folder.subfolders.length > 0);
                      const isEmpty = folder.items.length === 0 && !hasSubs;
                      const isExpanded = hoveredFolder === folder.name;
                      return (
                        <div
                          key={folder.name}
                          className="relative"
                          onMouseEnter={() => {
                            setHoveredFolder(folder.name);
                            setHoveredSubfolder(null);
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setHoveredFolder((cur) => (cur === folder.name ? null : folder.name));
                              setHoveredSubfolder(null);
                            }}
                            className={
                              isRetro
                                ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-2 hover:bg-[#000080] hover:text-white'
                                : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-blue-50'
                            }
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              {isRetro ? <NetscapeBookmarksFolderIcon /> : <Folder className="w-3.5 h-3.5 text-slate-500" />}
                              <span className="truncate">{folder.name}</span>
                            </span>
                            {!isEmpty && <ChevronRight className="w-3 h-3 opacity-70 shrink-0" />}
                          </button>

                          {isExpanded && (
                            <div
                              className={
                                isRetro
                                  ? 'absolute left-full top-0 z-40 min-w-[235px] py-1 retro-bevel-out shadow-lg'
                                  : 'absolute left-full top-0 z-40 min-w-[245px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                              }
                            >
                              {isEmpty ? (
                                <div className="px-3 py-1 text-xs italic opacity-60">(Empty)</div>
                              ) : (
                                <>
                                  {folder.subfolders?.map((sub) => (
                                    <div
                                      key={sub.name}
                                      className="relative"
                                      onMouseEnter={() => setHoveredSubfolder(sub.name)}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setHoveredSubfolder((cur) => (cur === sub.name ? null : sub.name))
                                        }
                                        className={
                                          isRetro
                                            ? 'w-full text-left px-3 py-1 text-xs flex items-center justify-between gap-2 hover:bg-[#000080] hover:text-white'
                                            : 'w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-blue-50'
                                        }
                                      >
                                        <span className="inline-flex items-center gap-1.5 truncate">
                                          {isRetro ? (
                                            <NetscapeBookmarksFolderIcon />
                                          ) : (
                                            <Folder className="w-3.5 h-3.5 text-slate-500" />
                                          )}
                                          <span className="truncate">{sub.name}</span>
                                        </span>
                                        <ChevronRight className="w-3 h-3 opacity-70 shrink-0" />
                                      </button>
                                      {hoveredSubfolder === sub.name && (
                                        <div
                                          className={
                                            isRetro
                                              ? 'absolute left-full top-0 z-50 min-w-[240px] py-1 retro-bevel-out shadow-lg'
                                              : 'absolute left-full top-0 z-50 min-w-[250px] py-1 bg-white border border-slate-200 rounded-lg shadow-lg'
                                          }
                                        >
                                          {sub.items.map((subItem) => (
                                            <button
                                              key={subItem.url}
                                              type="button"
                                              onClick={() => openPreviewBookmark(subItem, `${folder.name} / ${sub.name}`)}
                                              className={
                                                isRetro
                                                  ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white truncate'
                                                  : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 truncate'
                                              }
                                            >
                                              {subItem.label}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                  {hasSubs && folder.items.length > 0 && (
                                    <div
                                      className={
                                        isRetro
                                          ? 'my-1 border-t border-[#808080] border-b border-b-white'
                                          : 'my-1 border-t border-slate-100'
                                      }
                                    />
                                  )}
                                  {folder.items.map((item) => (
                                    <button
                                      key={item.url}
                                      type="button"
                                      onClick={() => openPreviewBookmark(item, folder.name)}
                                      className={
                                        isRetro
                                          ? 'w-full text-left px-3 py-1 text-xs hover:bg-[#000080] hover:text-white truncate'
                                          : 'w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 truncate'
                                      }
                                    >
                                      {item.label}
                                    </button>
                                  ))}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <form onSubmit={handleLocationSubmit} className="relative flex-1 flex items-center gap-1.5 min-w-0">
                <span
                  draggable
                  title="Drag this to create a link to this page"
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', `${locationInput}`);
                    e.dataTransfer.effectAllowed = 'copy';
                    setStatusMessage('Drop onto Personal Toolbar to pin this page.');
                  }}
                  className="shrink-0 inline-flex items-center cursor-grab active:cursor-grabbing"
                >
                  {isRetro ? (
                    <NetscapeLocationPageIcon />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5 text-teal-700 hover:text-teal-900" />
                  )}
                </span>
                <label
                  htmlFor="mozzo-location-input"
                  className="text-xs shrink-0 text-slate-700 inline-flex items-center gap-1"
                >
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

        {/* BAR 3: Personal Toolbar (renders 'Personal Toolbar Folder' + accepts Drag & Drop from Location icon) */}
        {!collapsedBars.personal && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!isDropOverPersonal) setIsDropOverPersonal(true);
            }}
            onDragLeave={() => setIsDropOverPersonal(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDropOverPersonal(false);
              const droppedUrl = e.dataTransfer.getData('text/plain') || locationInput;
              addCurrentPageToPersonalToolbar(undefined, droppedUrl);
            }}
            className={
              isRetro
                ? `flex items-center px-1.5 py-0.5 border-t border-white border-b border-[#808080] transition-colors ${
                    isDropOverPersonal ? 'bg-[#d8d8d8] outline-1 outline-dashed outline-[#000080]' : 'bg-[#c0c0c0]'
                  }`
                : `flex items-center px-2 py-1 border-b border-[#D5D3CF] transition-colors ${
                    isDropOverPersonal ? 'bg-blue-50 outline-1 outline-dashed outline-blue-600' : 'bg-[#F6F5F4]'
                  }`
            }
          >
            <div className="flex items-stretch w-full overflow-x-auto">
              {renderVerticalGrippy('personal', 'Personal Toolbar')}
              <div className="flex items-center gap-1">
                {personalToolbarItems.map((link) => {
                  const active = !externalPreview && (link.route ? currentRoute === link.route : locationInput === link.url);
                  return (
                    <button
                      key={`${link.label}-${link.url}`}
                      type="button"
                      onClick={() => openPreviewBookmark(link, 'Personal Toolbar Folder')}
                      className={
                        isRetro
                          ? `retro-btn px-2 py-0.5 text-[11px] whitespace-nowrap inline-flex items-center gap-1 ${
                              active ? 'retro-btn-active font-bold' : ''
                            }`
                          : `px-2.5 py-0.5 rounded text-xs whitespace-nowrap inline-flex items-center gap-1 transition-colors ${
                              active
                                ? 'bg-blue-100 text-blue-800 font-medium'
                                : 'text-slate-700 hover:bg-slate-200/70'
                            }`
                      }
                    >
                      {isRetro ? <NetscapePenIcon /> : <Bookmark className="w-3 h-3 text-teal-700/80 shrink-0" />}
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
          {externalPreview && (
            <div className={`max-w-2xl mx-auto ${isRetro ? 'bg-white retro-bevel-in p-5 text-black retro-serif' : 'p-5 border border-slate-200 rounded-lg bg-slate-50/70'}`}>
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  {externalPreview.folder && (
                    <div className="text-[11px] font-mono uppercase tracking-wide text-slate-500 mb-1">
                      Bookmarks / {externalPreview.folder}
                    </div>
                  )}
                  <h3 className="text-base font-bold text-slate-900">{externalPreview.label}</h3>
                  <div className="text-xs font-mono text-blue-700 break-all mt-1">{externalPreview.url}</div>
                </div>
                <button
                  type="button"
                  onClick={() => addCurrentPageToPersonalToolbar(externalPreview.label, externalPreview.url)}
                  className={
                    isRetro
                      ? 'retro-bevel-out-thin px-2.5 py-1 text-xs font-sans shrink-0'
                      : 'px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded hover:bg-slate-100 shrink-0'
                  }
                >
                  Pin to Personal Toolbar
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                {externalPreview.url.includes('web.archive.org')
                  ? 'Wayback Machine pure snapshot mode (YYYYMMid_ — without the heavy Wayback JS toolbar), ideal for testing classic late-90s / early-2000s HTML in Mozzo Navigator.'
                  : 'External open-web / FOSS bookmark opened cleanly inside WebKit2GTK with built-in ad/tracker filtering and persistent local storage.'}
              </p>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setExternalPreview(null)}
                  className={
                    isRetro
                      ? 'retro-bevel-out-thin px-3 py-1 text-xs font-sans'
                      : 'px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800'
                  }
                >
                  Back to {ROUTE_URLS[currentRoute]}
                </button>
              </div>
            </div>
          )}

          {!externalPreview && currentRoute === 'about:mozzo' && (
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
                      Persistent local CookieManager SQLite store for ChatGPT, Duck.ai, Google AI &amp; Perplexity logins.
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

          {!externalPreview &&
            (currentRoute === 'ai:gemini' ||
              currentRoute === 'ai:duck' ||
              currentRoute === 'ai:perplexity' ||
              currentRoute === 'ai:chatgpt' ||
              currentRoute === 'ddg:lite') && (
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
                    : 'DuckDuckGo Lite (WebKit2GTK Session)'}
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

          {!externalPreview && currentRoute === 'about:memory' && (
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
                    ? 'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0'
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
                {activeModal === 'searchEngine' && 'Set Default Search Engine'}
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

              {activeModal === 'searchEngine' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearchEngine(draftEngine);
                    setCustomSearchUrl(draftCustomSearchUrl.trim());
                    setActiveModal('none');
                    const lbl =
                      draftEngine === 'custom'
                        ? 'Custom'
                        : SEARCH_ENGINE_PRESETS[draftEngine].label;
                    setStatusMessage(`Default search engine set to: ${lbl}`);
                  }}
                  className="space-y-3 text-xs"
                >
                  <div>
                    <label htmlFor="preview-search-engine" className="block font-medium text-slate-700 mb-1">
                      Default search engine (Location Bar &amp; Search button):
                    </label>
                    <select
                      id="preview-search-engine"
                      value={draftEngine}
                      onChange={(e) => setDraftEngine(e.target.value as SearchEngineKey)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-900"
                    >
                      {(Object.keys(SEARCH_ENGINE_PRESETS) as Array<keyof typeof SEARCH_ENGINE_PRESETS>).map((key) => (
                        <option key={key} value={key}>
                          {SEARCH_ENGINE_PRESETS[key].label}
                        </option>
                      ))}
                      <option value="custom">Custom Search URL ({'{query}'})</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="preview-search-template" className="block font-medium text-slate-700 mb-1">
                      Query URL template:
                    </label>
                    <input
                      id="preview-search-template"
                      type="text"
                      disabled={draftEngine !== 'custom'}
                      value={
                        draftEngine === 'custom'
                          ? draftCustomSearchUrl
                          : SEARCH_ENGINE_PRESETS[draftEngine].template
                      }
                      onChange={(e) => setDraftCustomSearchUrl(e.target.value)}
                      placeholder="https://example.com/search?q={query}"
                      className="w-full px-2.5 py-1.5 bg-white disabled:bg-slate-100 border border-slate-300 rounded font-mono text-slate-800"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal('none')}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-slate-900 text-white rounded hover:bg-slate-800"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
