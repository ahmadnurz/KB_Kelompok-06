import { HardwareMetrics, JSTPrediction } from '../jst/mlp';
import { EventLog, MetricPoint } from './overheat';

export interface LocalDeviceRecord {
  id: number;
  device_uuid: string;
  device_name: string;
  hostname: string;
  operating_system: string | null;
  processor_name: string | null;
  gpu_name: string | null;
  cpu_cores: number;
  ram_total_gb: number;
  safe_threshold: number;
  is_online: boolean;
  last_seen: string | null;
}

export interface SensorRuntimeStatus {
  ok: boolean;
  source: string;
  message: string;
  agentRunning: boolean;
  modelVersion: string;
}

export interface TelemetryPushPayload {
  device: LocalDeviceRecord;
  metrics: HardwareMetrics;
  prediction: JSTPrediction;
  sensorStatus: SensorRuntimeStatus;
  point: MetricPoint;
  createdAt: string;
}

export interface HistoryQueryResult {
  filter: '1h' | '6h' | '24h' | '7d';
  avgTemp: number;
  maxTemp: number;
  maxTempTime: string;
  alertCount: number;
  points: MetricPoint[];
  events: EventLog[];
}

export interface PendingSyncBatch {
  pendingCount: number;
  telemetry: Array<{
    id: number;
    device_id: number;
    device_uuid: string;
    device_name: string;
    cpu_temperature: number | null;
    gpu_temperature: number | null;
    cpu_usage: number;
    gpu_usage: number | null;
    ram_usage: number;
    sensor_source: string;
    created_at: string;
    prediction_result: string | null;
    prediction_probability: number | null;
    model_version: string | null;
    prediction_details: string | null;
  }>;
  events: Array<{
    id: number;
    device_id: number;
    device_uuid: string;
    event_type: string;
    description: string;
    temperature: number | null;
    event_status: string;
    created_at: string;
  }>;
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface FirebaseSyncStatus {
  configured: boolean;
  online: boolean;
  authenticated: boolean;
  userEmail: string | null;
  userId: string | null;
  autoSync: boolean;
  syncing: boolean;
  pendingCount: number;
  lastSyncAt: string | null;
  lastError: string | null;
}

export interface SuhuinDesktopAPI {
  isDesktop: boolean;
  getInitialState: () => Promise<{
    device: LocalDeviceRecord | null;
    devices: LocalDeviceRecord[];
    latest: TelemetryPushPayload | null;
    sensorStatus: SensorRuntimeStatus;
    dbPath: string;
  }>;
  updateDeviceSettings: (input: {
    deviceId: number;
    deviceName?: string;
    safeThreshold?: number;
  }) => Promise<LocalDeviceRecord | null>;
  refreshSensors: () => Promise<{ ok: boolean }>;
  toggleSensorAgent: (active: boolean) => Promise<SensorRuntimeStatus>;
  getHistory: (deviceId: number, filter: '1h' | '6h' | '24h' | '7d') => Promise<HistoryQueryResult>;
  getPendingSyncBatch: (limit?: number) => Promise<PendingSyncBatch>;
  markSyncCompleted: (payload: { telemetryIds: number[]; eventIds: number[] }) => Promise<{ pendingCount: number }>;
  getAppSetting: (key: string) => Promise<string | null>;
  setAppSetting: (key: string, value: string) => Promise<{ ok: boolean }>;
  onTelemetryUpdate: (cb: (payload: TelemetryPushPayload) => void) => () => void;
  onSensorStatus: (cb: (status: SensorRuntimeStatus) => void) => () => void;
}

declare global {
  interface Window {
    suhuinAPI?: SuhuinDesktopAPI;
  }
}
