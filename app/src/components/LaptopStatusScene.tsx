import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Flame, ShieldAlert } from 'lucide-react';

type ThermalStatus = 'NORMAL' | 'WASPADA' | 'OVERHEATING' | 'TIDAK TERSEDIA' | string;

interface LaptopStatusSceneProps {
  status: ThermalStatus;
  temperature: number;
  deviceName: string;
}

const statusCopy: Record<string, { title: string; detail: string; color: string }> = {
  NORMAL: {
    title: 'Laptop dalam kondisi normal',
    detail: 'Pemantauan berjalan. Suhu berada dalam rentang yang saat ini dikonfigurasi.',
    color: 'normal',
  },
  WASPADA: {
    title: 'Suhu mulai meningkat',
    detail: 'Kurangi beban aplikasi yang tidak diperlukan dan pastikan ventilasi tidak tertutup.',
    color: 'warning',
  },
  OVERHEATING: {
    title: 'Peringatan suhu kritis',
    detail: 'Hentikan aktivitas berat, simpan pekerjaan jika aman, lalu biarkan laptop mendingin.',
    color: 'danger',
  },
  'TIDAK TERSEDIA': {
    title: 'Menunggu data sensor',
    detail: 'Animasi status akan berubah setelah data sensor dan hasil analisis tersedia.',
    color: 'idle',
  },
};

export const LaptopStatusScene: React.FC<LaptopStatusSceneProps> = ({ status, temperature, deviceName }) => {
  const config = statusCopy[status] ?? statusCopy['TIDAK TERSEDIA'];
  const Icon = status === 'OVERHEATING' ? Flame : status === 'WASPADA' ? AlertTriangle : status === 'NORMAL' ? CheckCircle2 : Activity;
  const tempText = temperature > 0 ? `${temperature.toFixed(1)}°C` : '—';

  return (
    <section className={`thermal-scene thermal-scene--${config.color}`} aria-live="polite">
      <div className="thermal-scene__copy">
        <div className="thermal-scene__eyebrow"><span className="thermal-scene__pulse" /> VISUALISASI KONDISI PERANGKAT</div>
        <div className="thermal-scene__heading-row">
          <Icon size={23} strokeWidth={2.4} />
          <h2>{config.title}</h2>
        </div>
        <p>{config.detail}</p>
        <div className="thermal-scene__stats">
          <div><span>PERANGKAT</span><strong title={deviceName}>{deviceName || 'Laptop lokal'}</strong></div>
          <div><span>SUHU CPU</span><strong>{tempText}</strong></div>
          <div><span>STATUS</span><strong>{status}</strong></div>
        </div>
      </div>

      <div className="thermal-scene__visual" role="img" aria-label={`Ilustrasi laptop dengan status ${status}`}>
        <div className="thermal-scene__halo" />
        <div className="thermal-scene__orbit thermal-scene__orbit--one" />
        <div className="thermal-scene__orbit thermal-scene__orbit--two" />
        {(status === 'WASPADA' || status === 'OVERHEATING') && (
          <div className="thermal-scene__heat thermal-scene__heat--one" />
        )}
        {status === 'OVERHEATING' && (
          <>
            <div className="thermal-scene__heat thermal-scene__heat--two" />
            <div className="thermal-scene__heat thermal-scene__heat--three" />
          </>
        )}
        <div className="thermal-laptop">
          <div className="thermal-laptop__lid">
            <div className="thermal-laptop__screen">
              <div className="thermal-laptop__screen-top"><span /><span /><span /></div>
              <div className="thermal-laptop__screen-content">
                <div className="thermal-laptop__screen-icon"><Icon size={31} /></div>
                <strong>{status === 'TIDAK TERSEDIA' ? 'SUHUIN' : status}</strong>
                <div className="thermal-laptop__screen-meter"><i /></div>
                <small>{tempText}</small>
              </div>
            </div>
          </div>
          <div className="thermal-laptop__base">
            <div className="thermal-laptop__keyboard" />
            <div className="thermal-laptop__trackpad" />
          </div>
        </div>
        <div className="thermal-scene__floor" />
        <div className="thermal-scene__caption"><ShieldAlert size={13} /> STATUS VISUAL BERDASARKAN HASIL SENSOR & ANALISIS</div>
      </div>
    </section>
  );
};
