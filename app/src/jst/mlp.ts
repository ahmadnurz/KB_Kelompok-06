/** Tipe data untuk telemetri dan hasil prediksi dari Python Worker. */

export interface HardwareMetrics {
  cpuTemperature: number;
  gpuTemperature: number;
  cpuUsage: number;
  gpuUsage: number;
  ramUsage: number;
  tempDelta?: number; // Perubahan suhu (°C per menit atau interval)
}

export type OverheatStatus = 'NORMAL' | 'WASPADA' | 'OVERHEATING' | 'TIDAK TERSEDIA';

export interface JSTPrediction {
  status: OverheatStatus;
  confidence: number;
  probabilities: {
    normal: number;
    waspada: number;
    overheating: number;
  };
  predictedThrottlingMinutes: number | null;
  riskScore: number; // 0 to 100
  recommendations: string[];
  modelVersion: string;
  timestamp: string;
}

