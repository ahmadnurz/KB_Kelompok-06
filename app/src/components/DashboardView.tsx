import React, { useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Cpu,
  Monitor,
  Laptop,
  CheckCircle,
  Clock,
  Radio,
  Snowflake,
  Lightbulb,
  ShieldCheck,
  Check,
  Info,
  Sliders,
  Play,
  RotateCcw,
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
import { HardwareMetrics, JSTPrediction } from '../jst/mlp';
import { MetricPoint, MitigationStep } from '../types/overheat';
import { LaptopStatusScene } from './LaptopStatusScene';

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

interface DashboardViewProps {
  metrics: HardwareMetrics;
  prediction: JSTPrediction;
  historyStream: MetricPoint[];
  deviceName: string;
  safeThreshold: number;
  cpuCores?: number;
  ramTotalGb?: number;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  prediction,
  historyStream,
  deviceName,
  safeThreshold,
  cpuCores,
  ramTotalGb,
}) => {
  const [mitigationMessage, setMitigationMessage] = useState<string | null>(null);

  // Status visual variants
  const isOverheating = prediction.status === 'OVERHEATING';
  const isWaspada = prediction.status === 'WASPADA';
  const isNormal = prediction.status === 'NORMAL';
  const isUnavailable = prediction.status === 'TIDAK TERSEDIA';

  // Format Chart.js Data
  const chartLabels = historyStream.map((p) => p.timestamp);
  const cpuTemps = historyStream.map((p) => p.cpuTemperature);
  const gpuTemps = historyStream.map((p) => p.gpuTemperature);
  const dangerLines = historyStream.map(() => safeThreshold);

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'CPU Temp (°C)',
        data: cpuTemps,
        borderColor: '#1d4ed8', // Dark blue
        backgroundColor: 'rgba(29, 78, 216, 0.12)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: '#1d4ed8',
      },
      {
        label: 'GPU Temp (°C)',
        data: gpuTemps,
        borderColor: '#059669', // Teal green
        backgroundColor: 'rgba(5, 150, 105, 0.08)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: '#059669',
      },
      {
        label: `Ambang Peringatan (${safeThreshold}°C)`,
        data: dangerLines,
        borderColor: '#ef4444',
        borderDash: [5, 5],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 400,
    },
    scales: {
      y: {
        min: 40,
        max: 100,
        grid: {
          color: '#e2e8f0',
        },
        ticks: {
          callback: (value: any) => `${value}°C`,
          font: {
            size: 11,
          },
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            size: 11,
          },
        },
      },
    },
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          boxWidth: 12,
          usePointStyle: true,
          font: {
            size: 12,
            weight: 600 as any,
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (context: any) => ` ${context.dataset.label}: ${context.parsed.y}°C`,
        },
      },
    },
  };

  // Tahapan analisis yang benar-benar dilakukan sistem, bukan simulasi pengendalian kipas.
  const hasTelemetry = metrics.cpuTemperature > 0;
  const hasPrediction = prediction.status !== 'TIDAK TERSEDIA';
  const steps: MitigationStep[] = [
    { stepNumber: '01', title: 'Pengambilan Sensor', detail: hasTelemetry ? 'Data aktual diterima' : 'Menunggu Monitoring Agent', iconType: 'sensor', status: hasTelemetry ? 'success' : 'waiting' },
    { stepNumber: '02', title: 'Persiapan Parameter', detail: 'CPU, GPU, RAM dan beban', iconType: 'jst', status: hasTelemetry ? 'success' : 'waiting' },
    { stepNumber: '03', title: 'Inferensi JST MLP', detail: hasPrediction ? prediction.modelVersion : 'Menunggu model', iconType: 'jst', status: hasPrediction ? 'success' : 'waiting' },
    { stepNumber: '04', title: 'Rekomendasi', detail: hasPrediction ? prediction.status : 'Belum tersedia', iconType: 'check', status: hasPrediction ? 'success' : 'waiting' },
  ];

  return (
    <div className="flex-1 bg-[#f8fafc] p-6 lg:p-8 space-y-6 pb-20">
      {/* Top Header Alert & Status Pill matching Suhu Overheat.pdf */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {isOverheating ? (
              <AlertTriangle className="w-6 h-6 text-rose-600 animate-bounce" />
            ) : isWaspada ? (
              <AlertTriangle className="w-6 h-6 text-amber-500" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
            )}
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {isOverheating
                ? 'Peringatan Suhu Panas!'
                : isWaspada
                ? 'Peringatan Suhu Meningkat!'
                : isUnavailable
                ? 'Menunggu Data Sensor'
                : 'Pemantauan Suhu Normal'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {isOverheating
              ? 'JST mendeteksi suhu laptop melebihi batas aman. Segera lakukan pendinginan!'
              : isWaspada
              ? 'JST mendeteksi suhu mulai mendekati ambang batas aman. Pantau beban laptop.'
              : isUnavailable
              ? 'Belum ada telemetri. Pastikan Monitoring Agent berjalan dan perangkat terdaftar.'
              : 'Semua sistem dan temperatur perangkat keras laptop berada dalam rentang operasi ideal.'}
          </p>
        </div>

        {/* Right Status Pill matching Suhu Overheat.pdf */}
        <div>
          <span
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold tracking-wider uppercase shadow-xs ${
              isOverheating
                ? 'bg-rose-100 text-rose-700 border border-rose-300'
                : isWaspada
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : isUnavailable
                ? 'bg-slate-100 text-slate-600 border border-slate-300'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOverheating
                  ? 'bg-rose-600 animate-ping'
                  : isWaspada
                  ? 'bg-amber-500'
                  : 'bg-emerald-600'
              }`}
            />
            STATUS: {prediction.status}
          </span>
        </div>
      </div>

      <LaptopStatusScene
        status={prediction.status}
        temperature={metrics.cpuTemperature}
        deviceName={deviceName}
      />

      {/* Warning Callout Box matching Suhu Overheat.pdf (shown prominently on Overheating or Waspada) */}
      {(isOverheating || isWaspada) && (
        <div
          className={`rounded-2xl p-5 border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all shadow-xs ${
            isOverheating
              ? 'bg-[#fef2f2] border-rose-200 text-rose-950'
              : 'bg-[#fffbeb] border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                isOverheating ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
              }`}
            >
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-base flex items-center gap-1.5">
                {isOverheating ? 'Suhu Kritis Terdeteksi!' : 'Peringatan Suhu Waspada'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 mt-1">
                Prediksi JST:{' '}
                <span className="font-semibold text-rose-700">
                  {prediction.predictedThrottlingMinutes
                    ? `Potensi thermal throttling dalam ${prediction.predictedThrottlingMinutes} menit jika tidak segera diatasi.`
                    : 'Risiko peningkatan suhu pada junction die CPU/GPU.'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-auto shrink-0">
            {/* Hostname info */}
            <div className="text-right border-r border-slate-300/80 pr-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                HOST NAME
              </span>
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1 justify-end">
                <Laptop className="w-3.5 h-3.5 text-rose-600" />
                {deviceName || 'LAPTOP- USER'}
              </span>
            </div>

            {/* Red Badge with Flame */}
            <div
              className={`px-4 py-2 rounded-2xl flex items-center gap-2 font-bold ${
                isOverheating
                  ? 'bg-rose-600 text-white shadow-sm shadow-rose-500/20'
                  : 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
              }`}
            >
              <Flame className="w-5 h-5 text-white animate-pulse" />
              <div>
                <span className="text-sm font-extrabold block leading-tight">
                  {metrics.cpuTemperature}°C
                </span>
                <span className="text-[10px] font-medium opacity-90 block">
                  {isOverheating ? '(Sangat Panas)' : '(Meningkat)'}
                </span>
                <span className="text-[9px] opacity-75 font-normal block">
                  Toleransi Aman: &lt; {safeThreshold}°C
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4 Hardware Cards matching Suhu Overheat.pdf */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Suhu CPU */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Suhu CPU</span>
            <div
              className={`p-2 rounded-full ${
                metrics.cpuTemperature >= 85
                  ? 'bg-rose-100 text-rose-600'
                  : metrics.cpuTemperature >= safeThreshold
                  ? 'bg-amber-100 text-amber-600'
                  : 'bg-blue-50 text-blue-600'
              }`}
            >
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {metrics.cpuTemperature > 0 ? metrics.cpuTemperature : 'N/A'} <span className="text-xl font-bold text-slate-500">{metrics.cpuTemperature > 0 ? '°C' : ''}</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                metrics.cpuTemperature >= 85
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : metrics.cpuTemperature >= safeThreshold
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {metrics.cpuTemperature >= 85
                ? 'Bahaya Overheat'
                : metrics.cpuTemperature >= safeThreshold
                ? 'Waspada Panas'
                : 'Kondisi Dingin'}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">TDP ~45W</span>
          </div>
        </div>

        {/* Card 2: Suhu GPU */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Suhu GPU</span>
            <div
              className={`p-2 rounded-full ${
                metrics.gpuTemperature >= 82
                  ? 'bg-rose-100 text-rose-600'
                  : metrics.gpuTemperature >= safeThreshold - 3
                  ? 'bg-amber-100 text-amber-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {metrics.gpuTemperature > 0 ? metrics.gpuTemperature : 'N/A'} <span className="text-xl font-bold text-slate-500">{metrics.gpuTemperature > 0 ? '°C' : ''}</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                metrics.gpuTemperature >= 82
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : metrics.gpuTemperature >= safeThreshold - 3
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {metrics.gpuTemperature >= 82
                ? 'Waspada Panas'
                : metrics.gpuTemperature >= safeThreshold - 3
                ? 'Menghangat'
                : 'Normal Dingin'}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">Hotspot 88°C</span>
          </div>
        </div>

        {/* Card 3: Penggunaan CPU */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Penggunaan CPU</span>
            <div className="p-2 rounded-full bg-blue-50 text-blue-600">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {metrics.cpuUsage} <span className="text-xl font-bold text-slate-500">%</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-2">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.cpuUsage > 85
                    ? 'bg-rose-600'
                    : metrics.cpuUsage > 60
                    ? 'bg-amber-500'
                    : 'bg-blue-600'
                }`}
                style={{ width: `${metrics.cpuUsage}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span className={metrics.cpuUsage > 80 ? 'text-rose-600 font-bold' : ''}>
                {metrics.cpuUsage > 85 ? 'Beban Ekstrem' : metrics.cpuUsage > 50 ? 'Sedang Digunakan' : 'Idle Rendah'}
              </span>
              <span className="text-slate-400">{cpuCores ? `${cpuCores} Cores` : 'CPU Load'}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Penggunaan GPU */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Penggunaan GPU</span>
            <div className="p-2 rounded-full bg-blue-50 text-blue-600">
              <Monitor className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {metrics.gpuUsage} <span className="text-xl font-bold text-slate-500">%</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-2">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.gpuUsage > 80
                    ? 'bg-rose-600'
                    : metrics.gpuUsage > 50
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${metrics.gpuUsage}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span className={metrics.gpuUsage > 80 ? 'text-rose-600 font-bold' : ''}>
                {metrics.gpuUsage > 80 ? 'Rendering Aktif' : metrics.gpuUsage > 40 ? 'Display Komposit' : 'Standby'}
              </span>
              <span className="text-slate-400">VRAM 7.1GB</span>
            </div>
          </div>
        </div>
      </div>

      {/* RAM Usage Banner */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-800">
              Penggunaan RAM: <span className="text-indigo-600 font-extrabold">{metrics.ramUsage}%</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Alokasi Memori Fisik:{' '}
              {ramTotalGb
                ? `${((metrics.ramUsage / 100) * ramTotalGb).toFixed(1)} GB dari ${ramTotalGb.toFixed(1)} GB`
                : `${((metrics.ramUsage / 100) * 16).toFixed(1)} GB dari 16.0 GB DDR5`}
            </div>
          </div>
        </div>
        <div className="w-full sm:w-64 bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-indigo-600 h-full rounded-full transition-all duration-300"
            style={{ width: `${metrics.ramUsage}%` }}
          />
        </div>
      </div>

      {/* Real-time Temperature Chart */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Grafik Pemantauan Suhu Real-Time
            </h2>
            <p className="text-xs text-slate-500">
              Stream live data CPU & GPU setiap 2 detik dengan batas ambang batas thermal
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> CPU
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> GPU
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-0.5 border-t border-dashed border-rose-500" /> Batas 85°C
            </span>
          </div>
        </div>
        <div className="h-64 w-full">
          <Line data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* REKOMENDASI JST matching Suhu Overheat.pdf */}
      <div
        className="rounded-3xl p-7 text-white shadow-xl relative overflow-hidden transition-all"
        style={{
          background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 60%, #172554 100%)',
        }}
      >
        {/* Subtle decorative glow */}
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-sky-400/20 rounded-full blur-2xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-extrabold tracking-wider uppercase text-blue-200 mb-3 border border-white/20">
              <Radio className="w-3 h-3 text-sky-300 animate-pulse" />
              REKOMENDASI JST
            </div>
            <h2 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white mb-2">
              Saran Penanganan Suhu
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed font-normal">
              SUHUIN memberikan rekomendasi tindakan berdasarkan hasil analisis JST. Pengendalian kipas otomatis bergantung pada dukungan perangkat dan belum diaktifkan.
            </p>
          </div>

          <div className="flex flex-col items-center sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMitigationMessage('SUHUIN tidak mengubah kecepatan kipas secara langsung. Ikuti rekomendasi JST: kurangi beban kerja, pastikan ventilasi terbuka, dan gunakan cooling pad bila diperlukan.');
              }}
              className="px-6 py-4 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 active:scale-[0.98] cursor-pointer shadow-lg shadow-blue-900/40 font-black text-sm lg:text-base flex items-center gap-2.5 transition-all duration-200"
            >
              <Snowflake className="w-5 h-5 text-sky-500" />
              <span>
                Lihat Rekomendasi Pendinginan
              </span>
            </button>
            <span className="text-[11px] text-blue-200/80 font-medium">
              Pengendalian kipas otomatis tidak dijalankan oleh aplikasi
            </span>
          </div>
        </div>

        {/* Realistic feedback note when fan is not supported */}
        {mitigationMessage && (
          <div className="mt-4 p-3 bg-white/20 backdrop-blur-md rounded-xl text-xs text-blue-50 border border-white/20 flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>{mitigationMessage}</span>
          </div>
        )}
      </div>

      {/* Lower Section: 2 Columns matching Suhu Overheat.pdf */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Column 1: Alur Analisis SUHUIN */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                  <Cpu className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Alur Analisis SUHUIN
                </h3>
              </div>
              <span
                className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                  hasPrediction
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-50 text-slate-600 border border-slate-200'
                }`}
              >
                ● {hasPrediction ? 'Analisis JST tersedia' : 'Menunggu data'}
              </span>
            </div>

            {/* 4 Process Step Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {steps.map((st, idx) => (
                <div
                  key={st.stepNumber}
                  className={`rounded-2xl p-3 border transition-all ${
                    st.status === 'processing'
                      ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-400'
                      : st.status === 'success'
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : st.status === 'unsupported'
                      ? 'bg-slate-50 border-slate-200 opacity-60'
                      : 'bg-slate-50/60 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-2">
                    <span>{st.stepNumber}</span>
                    {st.iconType === 'sensor' && (
                      <Radio className="w-3.5 h-3.5 text-rose-500" />
                    )}
                    {st.iconType === 'jst' && (
                      <Cpu className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    {st.iconType === 'check' && (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-800 leading-tight">
                    {st.title}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1 font-medium truncate">
                    {st.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer note in Left Card matching Suhu Overheat.pdf */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-semibold">
            <span>Interval pemantauan: 2 detik</span>
            <span className="text-blue-700 font-bold flex items-center gap-1">
              Model JST: {prediction.modelVersion || 'SUHUIN-MLP-1.0'} <Check className="w-3 h-3 text-emerald-600 inline" />
            </span>
          </div>
        </div>

        {/* Column 2: Rekomendasi Cepat */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                <Lightbulb className="w-4 h-4" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">
                Rekomendasi Cepat
              </h3>
            </div>

            <div className="space-y-3">
              {/* Tip 1 */}
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700 shrink-0 mt-0.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Letakkan laptop di permukaan datar berventilasi
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Hindari meletakkan laptop di atas kasur atau kain tebal yang menutup ventilasi intake.
                  </div>
                </div>
              </div>

              {/* Tip 2 */}
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700 shrink-0 mt-0.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Tutup aplikasi game/render berat sementara
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Proses background berdaya tinggi mempercepat kenaikan suhu thermal junction CPU/GPU.
                  </div>
                </div>
              </div>

              {/* Tip 3 */}
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700 shrink-0 mt-0.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Aktifkan pendinginan maksimal
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Nyalakan cooling pad eksternal atau aktifkan mode full RPM dari BIOS/OEM software.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer in Right Card matching Suhu Overheat.pdf */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
            <span>Kepatuhan Mitigasi</span>
            <span className="text-slate-800 font-bold">3 Tindakan Disarankan</span>
          </div>
        </div>
      </div>
    </div>
  );
};
