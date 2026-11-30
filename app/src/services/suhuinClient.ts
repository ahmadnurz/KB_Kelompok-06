import { HistoryQueryResult, LocalDeviceRecord, SensorRuntimeStatus, TelemetryPushPayload } from '../types/electron';

export function isElectronDesktop(): boolean {
  return typeof window !== 'undefined' && Boolean(window.suhuinAPI?.isDesktop);
}

export async function loadInitialDesktopState(): Promise<{
  device: LocalDeviceRecord | null;
  devices: LocalDeviceRecord[];
  latest: TelemetryPushPayload | null;
  sensorStatus: SensorRuntimeStatus;
  dbPath: string;
} | null> {
  if (!window.suhuinAPI) return null;
  return window.suhuinAPI.getInitialState();
}

export async function updateLocalDeviceSettings(
  deviceId: number,
  updates: { deviceName?: string; safeThreshold?: number }
): Promise<LocalDeviceRecord | null> {
  if (!window.suhuinAPI) return null;
  return window.suhuinAPI.updateDeviceSettings({ deviceId, ...updates });
}

export async function queryLocalHistory(
  deviceId: number,
  filter: '1h' | '6h' | '24h' | '7d'
): Promise<HistoryQueryResult | null> {
  if (!window.suhuinAPI) return null;
  return window.suhuinAPI.getHistory(deviceId, filter);
}

export async function refreshLocalSensors(): Promise<void> {
  if (!window.suhuinAPI) return;
  await window.suhuinAPI.refreshSensors();
}

export async function toggleLocalSensorAgent(active: boolean): Promise<SensorRuntimeStatus | null> {
  if (!window.suhuinAPI) return null;
  return window.suhuinAPI.toggleSensorAgent(active);
}
