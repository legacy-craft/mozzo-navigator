import React from 'react';
import { NavigatorConfig, PromptMode, ResourceEstimate } from '../types/navigator';

interface ConfigSidebarProps {
  config: NavigatorConfig;
  onChange: (next: NavigatorConfig) => void;
  estimate: ResourceEstimate;
}

interface ToggleRowProps {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ id, label, hint, checked, onToggle }) => {
  return (
    <label
      htmlFor={id}
      className="flex items-start justify-between gap-3 py-2.5 cursor-pointer group select-none"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
          {label}
        </div>
        <p className="text-xs text-slate-500 leading-relaxed mt-0.5">{hint}</p>
      </div>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onToggle(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
      />
    </label>
  );
};

export const ConfigSidebar: React.FC<ConfigSidebarProps> = ({ config, onChange, estimate }) => {
  const update = <K extends keyof NavigatorConfig>(key: K, value: NavigatorConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const setPromptMode = (mode: PromptMode) => {
    update('promptMode', mode);
  };

  return (
    <aside className="w-full lg:w-[310px] shrink-0 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      {/* Craft Anything Free Tier Mode */}
      <div className="p-4">
        <div className="text-xs font-semibold text-slate-500 tracking-wide mb-2">
          Craft Anything · 3.5-flash-lite (Free)
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setPromptMode('singleCompact')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              config.promptMode === 'singleCompact'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Singolo Compatto
          </button>
          <button
            type="button"
            onClick={() => setPromptMode('twoStepFree')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              config.promptMode === 'twoStepFree'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2 Step (Anti-Taglio)
          </button>
        </div>
        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
          La riga 1 del prompt resta sempre <span className="font-mono text-slate-800">Mozzo Navigator</span> per assegnare il nome al progetto.
        </p>
      </div>

      {/* Low-RAM Old PC Tuning */}
      <div className="p-4 divide-y divide-slate-100">
        <div className="pb-2">
          <div className="text-xs font-semibold text-slate-500 tracking-wide">
            Ottimizzazione Vecchi PC (Low-RAM)
          </div>
        </div>
        <ToggleRow
          id="cfg-shared-proc"
          label="Processo WebKit condiviso"
          hint="Un solo processo WebKitWebProcess invece di uno per vista."
          checked={config.sharedSecondaryProcess}
          onToggle={(v) => update('sharedSecondaryProcess', v)}
        />
        <ToggleRow
          id="cfg-min-cache"
          label="Cache RAM minima (Document Viewer)"
          hint="Libera subito la memoria delle pagine precedenti."
          checked={config.minimalDocumentCache}
          onToggle={(v) => update('minimalDocumentCache', v)}
        />
        <ToggleRow
          id="cfg-no-webgl"
          label="Disattiva WebGL & Smooth-Scroll"
          hint="Evita picchi GPU/RAM su chip grafici datati (attivabile da View)."
          checked={config.disableWebGLByDefault}
          onToggle={(v) => update('disableWebGLByDefault', v)}
        />
        <ToggleRow
          id="cfg-mem-pressure"
          label="MemoryPressure + gc.collect()"
          hint="Rilascia memoria aggressivamente quando la RAM cala."
          checked={config.memoryPressureCleanup}
          onToggle={(v) => update('memoryPressureCleanup', v)}
        />
        <ToggleRow
          id="cfg-tabs"
          label="Schede leggere con Unload"
          hint="Se disattivo usa finestra singola per risparmiare al massimo."
          checked={config.includeTabBar}
          onToggle={(v) => update('includeTabBar', v)}
        />
      </div>

      {/* Bandwidth & AI Chats */}
      <div className="p-4 divide-y divide-slate-100">
        <div className="pb-2">
          <div className="text-xs font-semibold text-slate-500 tracking-wide">
            Risparmio Traffico &amp; Chat AI
          </div>
        </div>
        <ToggleRow
          id="cfg-adblock"
          label="Adblock nativo WebKit2"
          hint="Blocca tracker, banner e script pubblicitari in C/WebKit."
          checked={config.builtInAdblock}
          onToggle={(v) => update('builtInAdblock', v)}
        />
        <ToggleRow
          id="cfg-block-img"
          label="Toggle Immagini Pesanti in View"
          hint="Voce di menu rapida per navigazione solo testo/bassa banda."
          checked={config.blockImagesToggle}
          onToggle={(v) => update('blockImagesToggle', v)}
        />
        <ToggleRow
          id="cfg-ai-cookies"
          label="Cookie persistenti per Chat AI"
          hint="Mantiene sessioni e preferenze di ChatGPT, Duck.ai, Google AI e Perplexity su disco locale."
          checked={config.persistentAiCookies}
          onToggle={(v) => update('persistentAiCookies', v)}
        />
        <ToggleRow
          id="cfg-ai-bar"
          label="Barra rapida Chat AI"
          hint="Pulsanti diretti nella terza barra richiudibile."
          checked={config.aiQuickBar}
          onToggle={(v) => update('aiQuickBar', v)}
        />
      </div>

      {/* Security & HTTP Identity */}
      <div className="p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-500 tracking-wide">
          Sicurezza &amp; Identità HTTP (User-Agent)
        </div>
        <ToggleRow
          id="cfg-strict-sec"
          label="Sandbox WebKit + TLS rigoroso"
          hint="Blocca certificati invalidi, WebRTC, cookie di 3ª parte e permessi sensibili."
          checked={config.strictSecurity}
          onToggle={(v) => update('strictSecurity', v)}
        />
        <div>
          <div className="text-xs font-medium text-slate-700 mb-1.5">
            ID inviato ai siti (mai &ldquo;Mozzo&rdquo;):
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => update('userAgentProfile', 'safariLinux')}
              className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                config.userAgentProfile === 'safariLinux'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Safari / WebKit
            </button>
            <button
              type="button"
              onClick={() => update('userAgentProfile', 'firefoxLinux')}
              className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                config.userAgentProfile === 'firefoxLinux'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Firefox 136 Linux
            </button>
          </div>
          <p className="text-[11px] font-mono text-slate-500 mt-1.5 break-all leading-snug">
            {config.userAgentProfile === 'firefoxLinux'
              ? 'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0'
              : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'}
          </p>
        </div>
      </div>

      {/* Minimum Resources Estimator */}
      <div className="p-4 bg-slate-50/70 rounded-b-lg">
        <div className="text-xs font-semibold text-slate-500 tracking-wide mb-3">
          Risorse Minime Stimate (Linux)
        </div>
        <dl className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">RAM minima (con swap/ZRAM)</dt>
            <dd className="font-mono font-semibold tabular-nums text-slate-900">
              {estimate.minRamMb === 1024 ? '1 GB' : '2 GB'}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">RAM consigliata vecchi PC</dt>
            <dd className="font-mono font-semibold tabular-nums text-slate-900">
              2 GB
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Impronta a vuoto / HTML</dt>
            <dd className="font-mono tabular-nums text-slate-800">{estimate.idleRamRange}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Con Chat AI moderna aperta</dt>
            <dd className="font-mono tabular-nums text-slate-800">{estimate.aiChatRamRange}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Spazio disco (WebKit2 + app)</dt>
            <dd className="font-mono tabular-nums text-slate-800">~{estimate.diskFootprintMb} MB</dd>
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
            <dt className="text-slate-600">Risparmio stimato banda/RAM</dt>
            <dd className="font-mono font-semibold tabular-nums text-emerald-700">
              -{estimate.estimatedSavingsPct}%
            </dd>
          </div>
        </dl>
      </div>
    </aside>
  );
};
