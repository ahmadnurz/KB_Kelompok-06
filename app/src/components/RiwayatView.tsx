import React, { useState } from 'react';
import {
  Calendar,
  Flame,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Snowflake,
  Lightbulb,
  Radio,
  ChevronDown,
} from 'lucide-react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { EventLog, MetricPoint } from '../types/overheat';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface RiwayatViewProps {
  events: EventLog[];
  avgTemp?: number;
  maxTemp?: number;
  maxTempTime?: string;
  alertCount?: number;
  historyPoints?: MetricPoint[];
  timeFilter?: '1h' | '6h' | '24h' | '7d';
  onTimeFilterChange?: (filter: '1h' | '6h' | '24h' | '7d') => void;
  isDesktopMode?: boolean;
}

export const RiwayatView: React.FC<RiwayatViewProps> = ({
  events,
  avgTemp = 68,
  maxTemp = 86,
  maxTempTime = '14:20',
  alertCount = 0,
  historyPoints,
  timeFilter: controlledFilter,
  onTimeFilterChange,
  isDesktopMode = false,
}) => {
  const [internalFilter, setInternalFilter] = useState<'1h' | '6h' | '24h' | '7d'>('24h');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const timeFilter = controlledFilter ?? internalFilter;
  const setTimeFilter = (next: '1h' | '6h' | '24h' | '7d') => {
    setInternalFilter(next);
    onTimeFilterChange?.(next);
  };

  const useLiveHistory = isDesktopMode || Array.isArray(historyPoints);
  const timeLabels = useLiveHistory
    ? (historyPoints || []).map((p) => p.timestamp)
    : ['10:00', '12:00', '13:00', '14:20 (Lonjakan)', '15:30', '16:45'];
  const cpuHistory = useLiveHistory
    ? (historyPoints || []).map((p) => p.cpuTemperature)
    : [58, 62, 65, 86, 68, 69];
  const gpuHistory = useLiveHistory
    ? (historyPoints || []).map((p) => p.gpuTemperature)
    : [55, 59, 61, 80, 64, 65];
  const safeHotLimit = timeLabels.map(() => 85);

  const peakIndex = cpuHistory.length
    ? cpuHistory.reduce((bestIdx, val, idx, arr) => (val > arr[bestIdx] ? idx : bestIdx), 0)
    : -1;

  const chartData = {
    labels: timeLabels,
    datasets: [
      {
        label: 'CPU Temp',
        data: cpuHistory,
        borderColor: '#1d4ed8', // Dark blue matching PDF
        backgroundColor: 'rgba(29, 78, 216, 0.15)',
        fill: true,
        tension: 0.45,
        borderWidth: 3,
        pointRadius: cpuHistory.map((_, idx) => (idx === peakIndex ? 6 : 2.5)),
        pointBackgroundColor: cpuHistory.map((_, idx) => (idx === peakIndex && maxTemp >= 80 ? '#ef4444' : '#1d4ed8')),
        pointBorderColor: cpuHistory.map((_, idx) => (idx === peakIndex && maxTemp >= 80 ? '#ffffff' : '#1d4ed8')),
        pointBorderWidth: 2,
      },
      {
        label: 'GPU Temp',
        data: gpuHistory,
        borderColor: '#059669', // Emerald/teal green matching PDF
        backgroundColor: 'rgba(5, 150, 105, 0.1)',
        fill: true,
        tension: 0.45,
        borderWidth: 2.5,
        pointRadius: 2,
        pointBackgroundColor: '#059669',
      },
      {
        label: 'Batas Panas 85°C',
        data: safeHotLimit,
        borderColor: '#ef4444',
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        min: 45,
        max: 95,
        ticks: {
          stepSize: 15,
          callback: (value: any) => `${value}°`,
          font: {
            size: 12,
            weight: 600 as any,
          },
          color: '#64748b',
        },
        grid: {
          color: '#f1f5f9',
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            size: 11,
            weight: 600 as any,
          },
          color: (ctx: any) => {
            const val = timeLabels[ctx.index];
            return val && val.includes('Lonjakan') ? '#ef4444' : '#64748b';
          },
        },
      },
    },
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          boxWidth: 10,
          usePointStyle: true,
          font: {
            size: 11,
            weight: 600 as any,
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => ` ${ctx.dataset.label}: ${ctx.parsed.y}°C`,
        },
      },
    },
  };

  const filterNames: Record<string, string> = {
    '1h': '1 Jam Terakhir',
    '6h': '6 Jam Terakhir',
    '24h': '24 Jam Terakhir',
    '7d': '7 Hari Terakhir',
  };

  return (
    <div className="flex-1 bg-[#f8fafc] p-6 lg:p-8 space-y-6 pb-20">
      {/* Header matching Riwayat.pdf */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl"></span>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Riwayat Suhu & Catatan
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Pantau rekam jejak suhu laptop dan tindakan pencegahan overheating.
          </p>
        </div>

        {/* Time Filter Dropdown matching Riwayat.pdf (24 Jam Terakhir) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-2xl shadow-xs text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-slate-500" />
            <span>{filterNames[timeFilter]}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl p-1 z-30 space-y-0.5">
              {(Object.keys(filterNames) as Array<'1h' | '6h' | '24h' | '7d'>).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTimeFilter(k);
                    setIsDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    timeFilter === k
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {filterNames[k]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3 Stat Cards matching Riwayat.pdf */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {/* Card 1: Suhu Rata-rata */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Suhu Rata-rata</span>
            <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-600">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {avgTemp} <span className="text-xl font-bold text-slate-500">°C</span>
            </div>
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Normal & Sehat
            </span>
          </div>
        </div>

        {/* Card 2: Suhu Tertinggi */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Suhu Tertinggi</span>
            <div className="p-2.5 rounded-2xl bg-rose-50 text-rose-600">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {maxTemp} <span className="text-xl font-bold text-slate-500">°C</span>{' '}
              <span className="text-xs font-medium text-slate-400">
                (Pukul {maxTempTime})
              </span>
            </div>
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Riwayat kondisi perangkat
            </span>
          </div>
        </div>

        {/* Card 3: Jumlah peringatan terdeteksi */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Peringatan Terdeteksi</span>
            <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {alertCount} <span className="text-xl font-bold text-slate-500">Kali</span>
            </div>
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Berdasarkan catatan sensor
            </span>
          </div>
        </div>
      </div>

      {/* Grafik Suhu Sepanjang Hari matching Riwayat.pdf */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs relative">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Grafik Suhu Sepanjang Hari
            </h2>
            <p className="text-xs text-slate-500">
              Pemantauan kontinual CPU & GPU dengan batas aman ambang batas thermal
            </p>
          </div>
        </div>

        <div className="relative h-72 w-full mt-4">
          {useLiveHistory && timeLabels.length === 0 ? (
            <div className="h-full flex items-center justify-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
              Belum ada data riwayat tersimpan pada rentang waktu {filterNames[timeFilter]}.
            </div>
          ) : (
            <>
              {maxTemp > 0 && (
                <div className="absolute top-2 right-3 z-10 pointer-events-none hidden sm:flex items-center gap-1.5 bg-slate-900/90 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg shadow-sm">
                  <span>Puncak: {maxTemp}°C</span>
                  <span className="text-slate-300 font-medium">({maxTempTime})</span>
                </div>
              )}
              <Line data={chartData} options={chartOptions} />
            </>
          )}
        </div>
      </div>

      {/* Catatan Kejadian Penting matching Riwayat.pdf */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-slate-900">
            Catatan Kejadian Penting
          </h2>
          <span className="text-xs text-slate-400 font-semibold">
            Urutan Kronologis Terkini
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {events.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-400">
              Belum ada catatan kejadian penting pada perangkat ini.
            </p>
          )}
          {events.map((evt) => (
            <div
              key={evt.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 px-3 rounded-2xl transition-colors"
            >
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-slate-500 w-12 shrink-0">
                  {evt.time}
                </span>

                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      evt.badgeType === 'online'
                        ? 'bg-blue-600'
                        : evt.badgeType === 'warning'
                        ? 'bg-amber-500'
                        : evt.badgeType === 'mitigation'
                        ? 'bg-sky-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  <div>
                    <span className="text-sm font-bold text-slate-800">
                      {evt.title}
                    </span>
                    {evt.description && (
                      <span className="text-xs text-slate-400 ml-2 hidden md:inline">
                        — {evt.description}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    evt.badgeType === 'online'
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : evt.badgeType === 'warning'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : evt.badgeType === 'mitigation'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {evt.badgeType === 'online' && '● Online'}
                  {evt.badgeType === 'warning' && 'Terdeteksi'}
                  {evt.badgeType === 'mitigation' && 'Berhasil Didinginkan'}
                  {evt.badgeType === 'success' && '✓ Selesai'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Note Banner matching Riwayat.pdf */}
      <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200/80 flex items-center gap-3 text-xs text-blue-900 font-medium">
        <Lightbulb className="w-5 h-5 text-blue-600 shrink-0" />
        <span>
          <span className="font-bold">Catatan:</span> Sistem JST otomatis mencatat setiap perubahan suhu setiap 2 detik untuk memastikan laptop Anda selalu aman.
        </span>
      </div>
    </div>
  );
};
