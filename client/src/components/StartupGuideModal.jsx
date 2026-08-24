import React, { useState } from 'react';
import { CheckCircle, Copy, Terminal, Power, Wifi, ShieldCheck, Server } from 'lucide-react';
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
          <div class="flex items-center space-x-3.5 mb-5">
            <div class="h-11 w-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Power class="w-6 h-6" />
            </div>
            <div>
              <h3 class={`font-extrabold text-xl ${isLight ? 'text-slate-900' : 'text-[#e6edf3]'}`}>
                Auto-Start & Local Network (LAN) Setup
              </h3>
              <p class={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-[#8b949e]'}`}>
                24/7 Silent Server Boot & Company Wi-Fi/Ethernet Access
              </p>
            </div>
          </div>

          <div class="space-y-4 text-sm">
            
            {/* Server Auto-Start Status Pill */}
            <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 space-y-1">
              <div class="font-extrabold flex items-center space-x-2 text-xs">
                <ShieldCheck class="w-4 h-4" />
                <span>Server Auto-Start Configured (24/7 Background Service)</span>
              </div>
              <p class="text-xs leading-relaxed font-medium">
                The Express Backend Server is installed in Windows Startup (<code class="font-mono">shell:startup</code>). It automatically starts silently whenever this host PC turns on!
              </p>
            </div>

            {/* Local Network LAN URL Box */}
            <div class={`p-4 rounded-2xl border space-y-2 ${
              isLight ? 'bg-purple-50 border-purple-200 text-purple-950' : 'bg-purple-950/20 border-purple-800/30 text-purple-200'
            }`}>
              <div class="font-extrabold flex items-center justify-between text-xs">
                <span class="flex items-center space-x-2">
                  <Wifi class="w-4 h-4 text-purple-500" />
                  <span>Company Local Network (LAN) Access URL</span>
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] bg-purple-500 text-white font-mono font-bold">
                  All Employees
                </span>
              </div>
              
              <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#161b22] border border-purple-300 dark:border-purple-800">
                <code class="font-mono text-sm font-extrabold text-purple-600 dark:text-purple-300">
                  {lanUrl}
                </code>
                <button
                  onClick={copyLanUrl}
                  class="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-sm flex items-center space-x-1 transition active:scale-95"
                >
                  {copiedLan ? <CheckCircle class="w-3.5 h-3.5" /> : <Copy class="w-3.5 h-3.5" />}
                  <span>{copiedLan ? 'Copied!' : 'Copy LAN URL'}</span>
                </button>
              </div>

              <p class="text-[11px] leading-relaxed opacity-90 font-medium">
                Share this URL with all Front Office Managers & Designers. Any employee connected to the company Wi-Fi / LAN network can open this URL from their PC, laptop, or phone.
              </p>
            </div>

            {/* Designer PC Station Auto-Open */}
            <div>
              <label class={`block text-xs font-bold mb-1.5 uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-[#c9d1d9]'}`}>
                Configure Designer PC Morning Auto-Popup:
              </label>
              <select
                value={selectedDesignerId}
                onChange={(e) => setSelectedDesignerId(Number(e.target.value))}
                class={`w-full border rounded-xl p-3 text-xs font-semibold focus:outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-600'
                    : 'bg-[#21262d] border-[#30363d] text-[#e6edf3] focus:border-blue-500'
                }`}
              >
                {designers.map((d) => (
                  <option key={d.id} value={d.id} class={isLight ? 'bg-white text-slate-900' : 'bg-[#161b22] text-[#e6edf3]'}>
                    {d.name} ({d.specialization || 'Designer'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div class={`relative rounded-xl border p-3 font-mono text-xs flex items-center justify-between gap-2 ${
                isLight ? 'bg-slate-100 border-slate-300 text-blue-700' : 'bg-[#21262d] border-[#30363d] text-blue-300'
              }`}>
                <span class="truncate">{startupCmd}</span>
                <button
                  onClick={copyCmd}
                  class={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-sans font-bold flex items-center space-x-1.5 transition ${
                    isLight ? 'bg-slate-200 hover:bg-slate-300 text-slate-800' : 'bg-[#30363d] hover:bg-[#8b949e]/30 text-white'
                  }`}
                >
                  {copiedCmd ? <CheckCircle class="w-3.5 h-3.5 text-emerald-500" /> : <Copy class="w-3.5 h-3.5" />}
                  <span>{copiedCmd ? 'Copied!' : 'Copy Script'}</span>
                </button>
              </div>
            </div>

          </div>

          <div class="flex justify-end pt-5 border-t border-slate-200 dark:border-[#30363d] mt-6">
            <button
              onClick={handleClose}
              class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition shadow-md active:scale-95"
            >
              Got It! Close Window
            </button>
          </div>
        </>
      )}
    </AnimatedModal>
  );
}
