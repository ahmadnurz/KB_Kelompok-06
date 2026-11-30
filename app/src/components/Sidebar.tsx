import React from 'react';
import { Home, Clock, Settings, Cloud } from 'lucide-react';
import { SuhuinLogo, LaptopIllustration } from './LaptopIllustration';

interface SidebarProps {
  currentTab: 'beranda' | 'riwayat';
  onSelectTab: (tab: 'beranda' | 'riwayat') => void;
  onOpenSettings: () => void;
  sensorEngineActive?: boolean;
  isDesktopMode?: boolean;
  onOpenSyncSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  onOpenSettings,
  sensorEngineActive = true,
  isDesktopMode = false,
  onOpenSyncSettings,
}) => {
  return (
    <aside
      className="w-64 min-w-[240px] bg-[#0e4da4] text-white flex flex-col justify-between p-6 select-none shadow-xl border-r border-blue-900/40 relative z-20 min-h-screen"
      style={{
        background: 'linear-gradient(180deg, #0e4da4 0%, #0d4493 50%, #093475 100%)',
      }}
    >
      {/* Top Header & Brand */}
      <div>
        <div className="flex flex-col items-center justify-center pt-2 pb-4 cursor-pointer" onClick={() => onSelectTab('beranda')}>
          <SuhuinLogo size="md" light={true} />
          <h1 className="mt-2 text-xl font-bold tracking-tight text-white font-sans">
            {isDesktopMode ? 'SUHUIN Agent' : 'Suhuin'}
          </h1>
          <span className="text-[10px] tracking-widest text-blue-200/70 uppercase font-semibold">
            SUHUIN Agent
          </span>
        </div>

        {/* Thin Divider Line matching Frame.pdf */}
        <div className="w-full border-t border-white/20 my-4" />

        {/* Navigation Items matching Frame.pdf */}
        <nav className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => onSelectTab('beranda')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl font-semibold text-sm transition-all duration-200 text-left ${
              currentTab === 'beranda'
                ? 'bg-[#2563eb] text-white shadow-md shadow-blue-950/30'
                : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
            }`}
          >
            <div className={`p-1 rounded-lg ${currentTab === 'beranda' ? 'bg-white/20' : ''}`}>
              <Home className="w-5 h-5 text-white" />
            </div>
            <span className="text-base tracking-wide">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('riwayat')}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl font-semibold text-sm transition-all duration-200 text-left ${
              currentTab === 'riwayat'
                ? 'bg-[#2563eb] text-white shadow-md shadow-blue-950/30'
                : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
            }`}
          >
            <div className={`p-1 rounded-lg ${currentTab === 'riwayat' ? 'bg-white/20' : ''}`}>
              <Clock className="w-5 h-5 text-white" />
            </div>
            <span className="text-base tracking-wide">Riwayat</span>
          </button>
        </nav>

        {/* Additional Utility tools for deployment & status */}
        <div className="mt-8 pt-4 border-t border-white/15 space-y-2">
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-blue-100/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Cloud className="w-4 h-4 text-blue-300" />
            <span>Sinkronisasi Firebase</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-blue-100/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Settings className="w-4 h-4 text-blue-300" />
            <span>Splash & Konfigurasi</span>
          </button>
        </div>
      </div>

      {/* Bottom Section with Laptop Illustration from Frame.pdf and Riwayat.pdf */}
      <div className="pt-6 pb-2">
        <div className="flex flex-col items-center">
          <LaptopIllustration className="w-36 mb-2" />
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950/50 border border-blue-400/20 text-[11px] text-blue-200">
            <span
              className={`w-2 h-2 rounded-full ${
                sensorEngineActive ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
            />
            <span>{sensorEngineActive ? 'Sensor Engine Aktif' : 'Sensor Offline'}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
