import React, { useState } from 'react';
import { Laptop, Gauge, CheckCircle2, AlertCircle, ArrowRight, RefreshCw, Cpu } from 'lucide-react';
import { SuhuinLogo } from './LaptopIllustration';

interface SplashScreenProps {
  deviceName: string;
  onDeviceNameChange: (name: string) => void;
  safeThreshold: number;
  onSafeThresholdChange: (threshold: number) => void;
  sensorEngineActive: boolean;
  onToggleSensorEngine: () => void;
  onStartMonitoring: () => void;
  isDesktopMode?: boolean;
  sensorStatusMessage?: string;
  onRefreshSensors?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  deviceName,
  onDeviceNameChange,
  safeThreshold,
  onSafeThresholdChange,
  sensorEngineActive,
  onToggleSensorEngine,
  onStartMonitoring,
  isDesktopMode = false,
  sensorStatusMessage,
  onRefreshSensors,
}) => {
  const [isChecking, setIsChecking] = useState(false);

  const handleRefreshSensors = () => {
    setIsChecking(true);
    onRefreshSensors?.();
    setTimeout(() => {
      setIsChecking(false);
    }, 700);
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 select-none relative overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #124da0 0%, #2062bf 35%, #88b1ea 70%, #d8e6f8 100%)',
      }}
    >
      {/* Decorative background blurs */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-sky-300/30 rounded-full blur-3xl pointer-events-none" />

      {/* Main Glassmorphic Card matching splash screen.pdf */}
      <div className="relative w-full max-w-[440px] bg-white/70 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl border border-white/60 text-center transition-all duration-300">
        {/* Top Logo Shield */}
        <div className="flex justify-center mb-3">
          <div className="p-1">
            <SuhuinLogo size="lg" light={false} />
          </div>
        </div>

        {/* Greetings & App Title */}
        <p className="text-[11px] font-bold tracking-[0.2em] text-blue-700 uppercase">
          SELAMAT DATANG
        </p>
        <h1 className="text-3xl font-extrabold text-[#0f2757] tracking-tight mt-1 mb-1">
          {isDesktopMode ? 'SUHUIN Agent' : 'Suhuin'}
        </h1>
        <p className="text-xs text-slate-600 font-medium tracking-wide">
          Prediksi Risiko Overheating Laptop
        </p>

        {/* Monitoring Agent & Synchronization Status Bar matching splash screen.pdf */}
        <div className="mt-6 mb-5 flex items-center justify-between px-4 py-2.5 bg-white/90 rounded-full shadow-sm border border-slate-200/80 gap-2">
          <button
            type="button"
            onClick={onToggleSensorEngine}
            className="flex items-center gap-2 text-left"
            title="Aktifkan/Nonaktifkan Sensor Engine"
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                sensorEngineActive ? 'bg-emerald-500 shadow-sm shadow-emerald-400' : 'bg-rose-500'
              }`}
            />
            <span className="text-xs font-semibold text-slate-700">Monitoring Agent</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 truncate max-w-[205px]">
              {isDesktopMode
                ? sensorStatusMessage || (sensorEngineActive ? 'Sensor & JST lokal siap' : 'Sensor dijeda')
                : 'Agent berjalan terpisah di laptop pemantau'}
            </span>
            <button
              type="button"
              onClick={handleRefreshSensors}
              title="Periksa Ulang Sensor"
              className="text-slate-400 hover:text-blue-600 p-0.5 transition-colors shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Input Fields matching splash screen.pdf */}
        <div className="space-y-4 text-left">
          {/* Field 1: Device Name */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5 ml-1">
              <Laptop className="w-3.5 h-3.5 text-blue-600" />
              Nama Laptop / ID Perangkat
            </label>
            <div className="relative">
              <input
                type="text"
                value={deviceName}
                onChange={(e) => onDeviceNameChange(e.target.value)}
                placeholder="e.g. LAPTOP-ZENITH-X1"
                className="w-full bg-white/90 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm pr-10"
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
            </div>
          </div>

          {/* Field 2: Safe Threshold */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5 ml-1">
              <Gauge className="w-3.5 h-3.5 text-blue-600" />
              Batas Aman Suhu
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={`${safeThreshold}°C`}
                onChange={(e) => {
                  const num = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10);
                  if (!isNaN(num) && num >= 50 && num <= 95) {
                    onSafeThresholdChange(num);
                  }
                }}
                className="w-full bg-white/90 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
              />
              {/* Preset quick buttons */}
              <div className="absolute right-2 flex items-center gap-1">
                {[70, 75, 80].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onSafeThresholdChange(t)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                      safeThreshold === t
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t}°
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[10px] text-slate-500 mt-1 ml-1">
              Batas awal referensi: 75°C. Ambang peringatan tinggi: 85°C.
            </p>
          </div>
        </div>

        {/* Start Button matching splash screen.pdf */}
        <div className="mt-6">
          <button
            type="button"
            onClick={onStartMonitoring}
            className="w-full py-3.5 px-6 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-md bg-[#1e58d8] hover:bg-[#1546b5] text-white shadow-blue-500/25 cursor-pointer active:scale-[0.98]"
          >
            <span>Mulai Pengawasan Real-Time</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 pt-3 border-t border-slate-200/60 text-[11px] text-slate-500">
          {isDesktopMode
            ? 'Monitoring sensor, prediksi JST MLP, dan database SQLite berjalan lokal secara offline.'
            : 'Monitoring Agent dipasang dan dijalankan terpisah pada setiap laptop yang akan dipantau.'}
        </div>
      </div>
    </div>
  );
};
