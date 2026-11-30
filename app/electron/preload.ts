import { contextBridge, ipcRenderer } from 'electron';

const api = {
  isDesktop: true,
  getInitialState: () => ipcRenderer.invoke('suhuin:get-initial-state'),
  updateDeviceSettings: (input: { deviceId: number; deviceName?: string; safeThreshold?: number }) =>
    ipcRenderer.invoke('suhuin:update-device-settings', input),
  refreshSensors: () => ipcRenderer.invoke('suhuin:refresh-sensors'),
  toggleSensorAgent: (active: boolean) => ipcRenderer.invoke('suhuin:toggle-sensor-agent', active),
  getHistory: (deviceId: number, filter: '1h' | '6h' | '24h' | '7d') =>
    ipcRenderer.invoke('suhuin:get-history', { deviceId, filter }),
  getPendingSyncBatch: (limit = 50) => ipcRenderer.invoke('suhuin:get-pending-sync-batch', limit),
  markSyncCompleted: (payload: { telemetryIds: number[]; eventIds: number[] }) =>
    ipcRenderer.invoke('suhuin:mark-sync-completed', payload),
  getAppSetting: (key: string) => ipcRenderer.invoke('suhuin:get-setting', key),
  setAppSetting: (key: string, value: string) => ipcRenderer.invoke('suhuin:set-setting', { key, value }),
  onTelemetryUpdate: (cb: (payload: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => cb(payload);
    ipcRenderer.on('suhuin:telemetry', listener);
    return () => ipcRenderer.removeListener('suhuin:telemetry', listener);
  },
  onSensorStatus: (cb: (status: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: unknown) => cb(status);
    ipcRenderer.on('suhuin:sensor-status', listener);
    return () => ipcRenderer.removeListener('suhuin:sensor-status', listener);
  },
};

contextBridge.exposeInMainWorld('suhuinAPI', api);
