import React, { useState } from 'react';
import { CheckCircle, Copy, Power, Wifi, ShieldCheck } from 'lucide-react';
import AnimatedModal from './AnimatedModal';

export default function StartupGuideModal({ designers, onClose, onMinimize, theme }) {
  const isLight = theme === 'light';
  const [selectedDesignerId, setSelectedDesignerId] = useState(designers[0]?.id || 2);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedLan, setCopiedLan] = useState(false);

  const lanIp = window.location.hostname === 'localhost' ? '192.168.1.88' : window.location.hostname;
  const lanUrl = `http://${lanIp}:5050`;

  const startupCmd = `powershell -ExecutionPolicy Bypass -File "d:\\Designers Task Scheduler\\scripts\\install_startup.ps1" -DesignerId ${selectedDesignerId}`;

  const copyCmd = () => {
    navigator.clipboard.writeText(startupCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const copyLanUrl = () => {
    navigator.clipboard.writeText(lanUrl);
    setCopiedLan(true);
    setTimeout(() => setCopiedLan(false), 2000);
  };

  return (
    <AnimatedModal onClose={onClose} onMinimize={onMinimize} maxWidth="max-w-xl" theme={theme}>
      {({ handleClose }) => (
        <>
          {/* Modal Header */}
          <div class="flex items-center space-x-3.5 mb-6">
            <div class="h-11 w-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Power class="w-5 h-5" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl tracking-tight ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Auto-Start & Local Network Setup
              </h3>
              <p class={`text-xs font-semibold mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                24/7 Silent Background Service & Multi-Device LAN Access
              </p>
            </div>
          </div>

          <div class="space-y-4 text-sm">
            
            {/* 1. Server Auto-Start Status Pill */}
            <div class={`p-4 rounded-2xl border transition ${
              isLight 
                ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' 
                : 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300'
            }`}>
              <div class="font-extrabold flex items-center space-x-2 text-xs text-emerald-600 dark:text-emerald-400 mb-1">
                <ShieldCheck class="w-4 h-4" />
                <span>Server Auto-Start Active (24/7 Windows Service)</span>
              </div>
              <p class="text-xs leading-relaxed font-medium">
                The Express Backend Server is registered in Windows Startup (<code class="font-mono text-emerald-700 dark:text-emerald-300 font-bold">shell:startup</code>). It automatically boots silently whenever this PC powers on!
              </p>
            </div>

            {/* 2. Local Network LAN URL Box */}
            <div class={`p-4 rounded-2xl border space-y-2.5 transition ${
              isLight 
                ? 'bg-slate-50 border-slate-200 text-slate-900' 
                : 'bg-[#21262d] border-[#30363d] text-[#e6edf3]'
            }`}>
              <div class="font-extrabold flex items-center justify-between text-xs">
                <span class="flex items-center space-x-2">
                  <Wifi class="w-4 h-4 text-amber-500" />
                  <span>Company Local Network (LAN) Access URL</span>
                </span>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold border border-amber-500/20 uppercase tracking-wider">
                  Office Access
                </span>
              </div>
              
              <div class={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 p-3 rounded-xl border ${
                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#161b22] border-[#30363d] text-[#e6edf3]'
              }`}>
                <code class="font-mono text-xs sm:text-sm font-extrabold text-amber-600 dark:text-amber-400 tracking-wide break-all">
                  {lanUrl}
                </code>
                <button
                  onClick={copyLanUrl}
                  class="px-3.5 py-1.5 rounded-lg text-xs font-bold btn-premium-primary text-white shadow-sm flex items-center justify-center space-x-1.5 transition active:scale-95 shrink-0 w-full sm:w-auto"
                >
                  {copiedLan ? <CheckCircle class="w-3.5 h-3.5 text-white" /> : <Copy class="w-3.5 h-3.5" />}
                  <span>{copiedLan ? 'Copied!' : 'Copy LAN URL'}</span>
                </button>
              </div>

              <p class="text-[11px] leading-relaxed font-medium text-slate-500 dark:text-[#8b949e]">
                Share this URL with all Front Office Managers & Designers connected to the office Wi-Fi or Ethernet network.
              </p>
            </div>

            {/* 3. Designer PC Station Auto-Open Select */}
            <div class="space-y-1.5 pt-1">
              <label class={`block text-xs font-extrabold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Configure Designer PC Morning Auto-Popup:
              </label>
              <select
                value={selectedDesignerId}
                onChange={(e) => setSelectedDesignerId(Number(e.target.value))}
                class={`w-full border rounded-xl p-3 text-xs font-bold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500 focus:bg-white'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-amber-500'
                }`}
              >
                {designers.map((d) => (
                  <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                    {d.name} ({d.specialization || 'Designer'})
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Terminal Command Snippet Box */}
            <div class="space-y-1.5">
              <div class={`rounded-xl border p-3.5 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                isLight 
                  ? 'bg-slate-900 border-slate-800 text-emerald-400' 
                  : 'bg-[#0d1117] border-[#30363d] text-emerald-400'
              }`}>
                <span class="truncate font-semibold break-all">{startupCmd}</span>
                <button
                  onClick={copyCmd}
                  class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-sans font-bold bg-slate-800 hover:bg-slate-700 text-white transition active:scale-95 flex items-center justify-center space-x-1.5 border border-slate-700 w-full sm:w-auto"
                >
                  {copiedCmd ? <CheckCircle class="w-3.5 h-3.5 text-emerald-400" /> : <Copy class="w-3.5 h-3.5" />}
                  <span>{copiedCmd ? 'Copied!' : 'Copy Script'}</span>
                </button>
              </div>
            </div>

          </div>

          {/* Modal Footer */}
          <div class="flex justify-end pt-5 border-t border-slate-200 dark:border-[#30363d] mt-6">
            <button
              onClick={handleClose}
              class="px-5 py-2.5 btn-premium-primary text-white font-extrabold text-xs rounded-xl transition shadow-md active:scale-95"
            >
              Done / Close
            </button>
          </div>
        </>
      )}
    </AnimatedModal>
  );
}
