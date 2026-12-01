import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { BrowserPreview } from './components/BrowserPreview';
import { ConfigSidebar } from './components/ConfigSidebar';
import { PromptOutputPanel } from './components/PromptOutputPanel';
import { NavigatorConfig, ThemeMode } from './types/navigator';
import { buildCraftAnythingPrompt, estimateResources } from './utils/promptBuilder';

const DEFAULT_CONFIG: NavigatorConfig = {
  promptMode: 'singleCompact',
  includeTabBar: false,
  sharedSecondaryProcess: true,
  minimalDocumentCache: true,
  disableWebGLByDefault: true,
  memoryPressureCleanup: true,
  persistentAiCookies: true,
  builtInAdblock: true,
  blockImagesToggle: true,
  aiQuickBar: true,
  userAgentProfile: 'safariLinux',
  strictSecurity: true,
};

export default function App() {
  const [config, setConfig] = useState<NavigatorConfig>(DEFAULT_CONFIG);
  // Starts in Modern GTK3 look by default; user toggles 90s CSS from View menu or preview button
  const [themeMode, setThemeMode] = useState<ThemeMode>('modernGtk');
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const prompts = useMemo(() => buildCraftAnythingPrompt(config), [config]);
  const estimate = useMemo(() => estimateResources(config), [config]);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedLabel(label);
    window.setTimeout(() => {
      setCopiedLabel((curr) => (curr === label ? null : curr));
    }, 1800);
  };

  const handleToggleTheme = (next?: ThemeMode) => {
    setThemeMode((prev) => next ?? (prev === 'modernGtk' ? 'retro90s' : 'modernGtk'));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Mozzo Navigator
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#preview-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Anteprima Browser
            </a>
            <a
              href="#prompt-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Prompt Craft Anything
            </a>
            <a
              href="#config-section"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Low-RAM &amp; Risorse
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleCopy(prompts.primaryPrompt, 'Topbar Prompt')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLabel === 'Topbar Prompt' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Prompt Copiato
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copia Prompt
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workbench */}
      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Intro Strip */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Workbench Mozzo Navigator · Python + GTK3 + WebKit2GTK
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl">
              Avvio predefinito moderno con stile anni 90 attivabile dal menu <strong className="font-semibold text-slate-800">View</strong>, maniglie laterali per chiudere le barre e istruzioni compatte pronte per <strong className="font-semibold text-slate-800">Craft Anything (3.5-flash-lite Free)</strong> ottimizzate per vecchi PC.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
            RAM min {estimate.minRamMb === 1024 ? '1 GB' : '2 GB'} · ~{prompts.estimatedTokens} token prompt
          </div>
        </section>

        {/* Two-Column Workspace */}
        <div className="flex flex-col lg:flex-row items-start gap-6">
          <div id="config-section" className="w-full lg:w-auto">
            <ConfigSidebar config={config} onChange={setConfig} estimate={estimate} />
          </div>

          <div className="flex-1 min-w-0 w-full space-y-6">
            <div id="preview-section">
              <BrowserPreview
                config={config}
                estimate={estimate}
                themeMode={themeMode}
                onToggleTheme={handleToggleTheme}
              />
            </div>

            <div id="prompt-section">
              <PromptOutputPanel
                config={config}
                prompts={prompts}
                onCopyPrompt={handleCopy}
                copiedLabel={copiedLabel}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
