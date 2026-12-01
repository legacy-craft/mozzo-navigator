import React, { useState } from 'react';
import { Check, Copy, Download, Terminal, FileCode2, Sparkles } from 'lucide-react';
import { DistroKey, NavigatorConfig } from '../types/navigator';
import {
  DISTRO_INSTALL_COMMANDS,
  GeneratedPrompts,
  REFERENCE_GTK3_90S_CSS,
} from '../utils/promptBuilder';

interface PromptOutputPanelProps {
  config: NavigatorConfig;
  prompts: GeneratedPrompts;
  onCopyPrompt: (text: string, label: string) => void;
  copiedLabel: string | null;
}

type OutputSubTab = 'prompt' | 'linuxDeps' | 'gtkCss';

export const PromptOutputPanel: React.FC<PromptOutputPanelProps> = ({
  config,
  prompts,
  onCopyPrompt,
  copiedLabel,
}) => {
  const [activeTab, setActiveTab] = useState<OutputSubTab>('prompt');
  const [selectedDistro, setSelectedDistro] = useState<DistroKey>('debian');

  const handleDownloadTxt = () => {
    const content = prompts.stepTwoPrompt
      ? `${prompts.primaryPrompt}\n\n--- STEP 2 (SECOND MESSAGE IN CRAFT ANYTHING) ---\n\n${prompts.stepTwoPrompt}`
      : prompts.primaryPrompt;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mozzo_navigator_craft_anything_prompt.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const distroInfo = DISTRO_INSTALL_COMMANDS[selectedDistro];

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/60">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('prompt')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'prompt'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Prompt Copia-Incolla
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('linuxDeps')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'linuxDeps'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Dipendenza WebKit2GTK
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gtkCss')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'gtkCss'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            CSS Anni 90 (GTK3)
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
          <span>{prompts.lineCount} righe</span>
          <span aria-hidden="true">·</span>
          <span>{prompts.charCount} car.</span>
          <span aria-hidden="true">·</span>
          <span>~{prompts.estimatedTokens} token</span>
        </div>
      </div>

      {/* Tab 1: Craft Anything Prompt */}
      {activeTab === 'prompt' && (
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              Incolla tutto il riquadro in <strong className="font-semibold text-slate-900">Craft Anything</strong> con modello{' '}
              <span className="font-mono text-slate-800">3.5-flash-lite</span> (la prima riga nomina il progetto).
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Scarica .txt
              </button>
              <button
                type="button"
                onClick={() => onCopyPrompt(prompts.primaryPrompt, 'Prompt Principale')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedLabel === 'Prompt Principale' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiato
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    {config.promptMode === 'twoStepFree' ? 'Copia Step 1' : 'Copia Prompt'}
                  </>
                )}
              </button>
            </div>
          </div>

          <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap font-mono border border-slate-800">
            {prompts.primaryPrompt}
          </pre>

          {prompts.stepTwoPrompt && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  <strong className="font-semibold text-slate-900">Step 2 opzionale</strong> — Invia questo secondo messaggio solo dopo che Craft Anything ha generato{' '}
                  <span className="font-mono text-slate-800">mozzo_navigator.py</span>.
                </div>
                <button
                  type="button"
                  onClick={() => onCopyPrompt(prompts.stepTwoPrompt!, 'Step 2')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedLabel === 'Step 2' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      Copiato Step 2
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copia Step 2
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap font-mono border border-slate-800">
                {prompts.stepTwoPrompt}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Linux WebKit2GTK Dependency Guide */}
      {activeTab === 'linuxDeps' && (
        <div className="p-4 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Come funziona la dipendenza WebKit2GTK su Linux
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Python e GTK3 non includono un motore HTML moderno nella libreria standard: per renderizzare i siti attuali e le chat AI (dove SeaMonkey fallisce), Mozzo Navigator si appoggia alla libreria di sistema{' '}
              <span className="font-mono text-slate-800">WebKit2GTK</span>. Va installata una sola volta sul PC Linux tramite il gestore pacchetti (non serve <span className="font-mono">pip</span>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(DISTRO_INSTALL_COMMANDS) as DistroKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDistro(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  selectedDistro === key
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {DISTRO_INSTALL_COMMANDS[key].label}
              </button>
            ))}
          </div>

          <div className="p-3.5 bg-slate-950 rounded-md border border-slate-800 flex items-center justify-between gap-3">
            <code className="text-xs text-emerald-300 font-mono overflow-x-auto whitespace-nowrap">
              {distroInfo.command}
            </code>
            <button
              type="button"
              onClick={() => onCopyPrompt(distroInfo.command, 'Comando Linux')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 rounded hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLabel === 'Comando Linux' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copiato
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copia
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-slate-500">{distroInfo.notes}</p>
        </div>
      )}

      {/* Tab 3: Reference GTK3 90s CSS */}
      {activeTab === 'gtkCss' && (
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Esempio di foglio di stile <span className="font-mono text-slate-800">navigator_90s.css</span> caricabile/scaricabile da menu tramite <span className="font-mono text-slate-800">Gtk.CssProvider</span>.
            </p>
            <button
              type="button"
              onClick={() => onCopyPrompt(REFERENCE_GTK3_90S_CSS, 'GTK3 CSS')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLabel === 'GTK3 CSS' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  CSS Copiato
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copia CSS
                </>
              )}
            </button>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs leading-relaxed overflow-x-auto max-h-80 font-mono border border-slate-800">
            {REFERENCE_GTK3_90S_CSS}
          </pre>
        </div>
      )}
    </section>
  );
};
