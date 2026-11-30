import { app, BrowserWindow, ipcMain, Menu, nativeImage, Tray } from 'electron';
import os from 'os';
import path from 'path';
import { LocalDeviceRow, SuhuinDatabase } from './db/sqlite';
import { PythonAgentManager, WorkerReadyEvent, WorkerTelemetryEvent } from './services/pythonAgentManager';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let db: SuhuinDatabase | null = null;
let agentManager: PythonAgentManager | null = null;
let activeDevice: LocalDeviceRow | null = null;

let currentSensorStatus = {
  ok: false,
  source: 'none',
  message: 'Menghubungkan ke sensor lokal...',
  agentRunning: false,
  modelVersion: 'SUHUIN-MLP-1.0',
};

function formatLocalTime(isoOrSql: string): { time: string; full: string } {
  const date = isoOrSql.includes('T') ? new Date(isoOrSql) : new Date(isoOrSql.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return {
      time: now.toLocaleTimeString('id-ID', { hour12: false }),
      full: now.toLocaleString('id-ID'),
    };
  }
  return {
    time: date.toLocaleTimeString('id-ID', { hour12: false }),
    full: date.toLocaleString('id-ID'),
  };
}

function mapDeviceRecord(row: LocalDeviceRow) {
  return {
    id: row.id,
    device_uuid: row.device_uuid,
    device_name: row.device_name,
    hostname: row.hostname,
    operating_system: row.operating_system,
    processor_name: row.processor_name,
    gpu_name: row.gpu_name,
    cpu_cores: row.cpu_cores,
    ram_total_gb: row.ram_total_gb,
    safe_threshold: Number(row.safe_threshold),
    is_online: Number(row.is_online) === 1,
    last_seen: row.last_seen,
  };
}

function buildPredictionObject(
  rawStatus: string,
  confidence: number,
  details: Record<string, any> | null,
  modelVersion: string,
  timeLabel: string
) {
  const status = (['NORMAL', 'WASPADA', 'OVERHEATING', 'TIDAK TERSEDIA'].includes(rawStatus)
    ? rawStatus
    : 'TIDAK TERSEDIA') as 'NORMAL' | 'WASPADA' | 'OVERHEATING' | 'TIDAK TERSEDIA';

  const probs = details?.probabilities || {};
  return {
    status,
    confidence: Number(confidence || 0),
    probabilities: {
      normal: Number(probs.NORMAL ?? probs.normal ?? 0),
      waspada: Number(probs.WASPADA ?? probs.waspada ?? 0),
      overheating: Number(probs.OVERHEATING ?? probs.overheating ?? 0),
    },
    predictedThrottlingMinutes: details?.predicted_throttling_minutes ?? null,
    riskScore: status === 'OVERHEATING' ? 100 : status === 'WASPADA' ? 60 : status === 'NORMAL' ? 10 : 0,
    recommendations: Array.isArray(details?.recommendations)
      ? details.recommendations
      : ['Menunggu data dari sensor lokal.'],
    modelVersion: modelVersion || 'SUHUIN-MLP-1.0',
    timestamp: timeLabel,
  };
}

function buildTelemetryPayloadFromRow(row: Record<string, any>, device: LocalDeviceRow) {
  const formatted = formatLocalTime(row.created_at);
  const details = row.prediction_details || null;
  const cpuTemp = row.cpu_temperature === null ? 0 : Number(row.cpu_temperature);
  const gpuTemp = row.gpu_temperature === null ? 0 : Number(row.gpu_temperature);
  const cpuUsage = Number(row.cpu_usage || 0);
  const gpuUsage = Number(row.gpu_usage || 0);
  const ramUsage = Number(row.ram_usage || 0);

  return {
    device: mapDeviceRecord(device),
    metrics: {
      cpuTemperature: cpuTemp,
      gpuTemperature: gpuTemp,
      cpuUsage,
      gpuUsage,
      ramUsage,
    },
    prediction: buildPredictionObject(
      row.prediction_result || 'TIDAK TERSEDIA',
      Number(row.prediction_probability || 0),
      details,
      row.model_version || currentSensorStatus.modelVersion,
      formatted.time
    ),
    sensorStatus: currentSensorStatus,
    point: {
      id: String(row.id),
      timestamp: formatted.time,
      timeFull: formatted.full,
      cpuTemperature: cpuTemp,
      gpuTemperature: gpuTemp,
      cpuUsage,
      gpuUsage,
      ramUsage,
    },
    createdAt: row.created_at,
  };
}

function resolveIconPath(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), 'build', 'icon.ico'),
    path.join(process.resourcesPath, 'icon.ico'),
  ];
  return candidates.find((p) => {
    try {
      return require('fs').existsSync(p);
    } catch {
      return false;
    }
  });
}

function createWindow(): void {
  const iconPath = resolveIconPath();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 680,
    title: 'SUHUIN Agent',
    icon: iconPath,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray(): void {
  try {
    const iconPath = resolveIconPath();
    const img = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
    tray = new Tray(img);
    tray.setToolTip('SUHUIN Agent - Monitoring Suhu & Prediksi JST');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: 'Buka SUHUIN Agent',
          click: () => {
            if (!mainWindow) createWindow();
            mainWindow?.show();
            mainWindow?.focus();
          },
        },
        { type: 'separator' },
        {
          label: 'Keluar',
          click: () => {
            app.quit();
          },
        },
      ])
    );
    tray.on('double-click', () => {
      if (!mainWindow) createWindow();
      mainWindow?.show();
      mainWindow?.focus();
    });
  } catch {
    // Tray is optional if OS or icon prevents creation
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('suhuin:get-initial-state', () => {
    if (!db) throw new Error('Database belum siap');
    const devices = db.getDevices().map(mapDeviceRecord);
    const targetDevice = activeDevice ? db.getDeviceById(activeDevice.id) : db.getDevices()[0] ?? null;
    const latestRow = targetDevice ? db.getLatestTelemetry(targetDevice.id) : null;
    const latest = latestRow && targetDevice ? buildTelemetryPayloadFromRow(latestRow, targetDevice) : null;

    return {
      device: targetDevice ? mapDeviceRecord(targetDevice) : null,
      devices,
      latest,
      sensorStatus: {
        ...currentSensorStatus,
        agentRunning: agentManager?.isRunning() ?? false,
      },
      dbPath: path.join(app.getPath('userData'), 'suhuin.db'),
    };
  });

  ipcMain.handle('suhuin:update-device-settings', (_evt, input: { deviceId: number; deviceName?: string; safeThreshold?: number }) => {
    if (!db) return null;
    const updated = db.updateDeviceSettings(input.deviceId, {
      deviceName: input.deviceName,
      safeThreshold: input.safeThreshold,
    });
    if (updated) {
      activeDevice = updated;
      if (typeof input.safeThreshold === 'number') {
        agentManager?.updateConfig(Number(updated.safe_threshold));
      }
      return mapDeviceRecord(updated);
    }
    return null;
  });

  ipcMain.handle('suhuin:refresh-sensors', () => {
    agentManager?.refresh();
    return { ok: true };
  });

  ipcMain.handle('suhuin:toggle-sensor-agent', (_evt, active: boolean) => {
    if (!agentManager) return currentSensorStatus;
    if (active) {
      agentManager.start(Number(activeDevice?.safe_threshold ?? 75), 2);
      currentSensorStatus = {
        ...currentSensorStatus,
        agentRunning: true,
        message: 'Sensor engine diaktifkan...',
      };
    } else {
      agentManager.stop();
      currentSensorStatus = {
        ...currentSensorStatus,
        ok: false,
        agentRunning: false,
        message: 'Sensor engine dijeda oleh pengguna.',
      };
    }
    mainWindow?.webContents.send('suhuin:sensor-status', currentSensorStatus);
    return currentSensorStatus;
  });

  ipcMain.handle('suhuin:get-history', (_evt, args: { deviceId: number; filter: '1h' | '6h' | '24h' | '7d' }) => {
    if (!db) {
      return {
        filter: args.filter,
        avgTemp: 0,
        maxTemp: 0,
        maxTempTime: '--:--',
        alertCount: 0,
        points: [],
        events: [],
      };
    }
    const res = db.getHistory(args.deviceId, args.filter);
    const points = res.rows.map((r) => {
      const timePart = String(r.local_created_at || '').split(' ')[1] || '--:--:--';
      return {
        id: String(r.id),
        timestamp: timePart.slice(0, 5),
        timeFull: String(r.local_created_at || ''),
        cpuTemperature: r.cpu_temperature === null ? 0 : Number(r.cpu_temperature),
        gpuTemperature: r.gpu_temperature === null ? 0 : Number(r.gpu_temperature),
        cpuUsage: Number(r.cpu_usage || 0),
        gpuUsage: Number(r.gpu_usage || 0),
        ramUsage: Number(r.ram_usage || 0),
      };
    });

    const events = res.events.map((e) => ({
      id: String(e.id),
      time: String(e.time || '--:--'),
      title: String(e.event_type),
      description: String(e.description || ''),
      temperature: e.temperature === null ? undefined : Number(e.temperature),
      badgeText: String(e.event_status || 'Online'),
      badgeType: (e.event_status === 'Terdeteksi' ? 'warning' : 'online') as 'warning' | 'online',
    }));

    return {
      filter: res.filter,
      avgTemp: res.avgTemp,
      maxTemp: res.maxTemp,
      maxTempTime: res.maxTempTime,
      alertCount: res.alertCount,
      points,
      events,
    };
  });

  ipcMain.handle('suhuin:get-pending-sync-batch', (_evt, limit = 50) => {
    if (!db) return { pendingCount: 0, telemetry: [], events: [] };
    const batch = db.getPendingSyncBatch(limit);
    return {
      pendingCount: db.getPendingSyncCount(),
      telemetry: batch.telemetry,
      events: batch.events,
    };
  });

  ipcMain.handle('suhuin:mark-sync-completed', (_evt, payload: { telemetryIds: number[]; eventIds: number[] }) => {
    if (!db) return { pendingCount: 0 };
    db.markTelemetrySynced(payload.telemetryIds || []);
    db.markEventsSynced(payload.eventIds || []);
    db.setSetting('last_sync_at', new Date().toISOString());
    return { pendingCount: db.getPendingSyncCount() };
  });

  ipcMain.handle('suhuin:get-setting', (_evt, key: string) => {
    return db ? db.getSetting(key) : null;
  });

  ipcMain.handle('suhuin:set-setting', (_evt, args: { key: string; value: string }) => {
    db?.setSetting(args.key, args.value);
    return { ok: true };
  });
}

function startLocalInfrastructure(): void {
  const dbPath = path.join(app.getPath('userData'), 'suhuin.db');
  db = new SuhuinDatabase(dbPath);
  db.pruneOldTelemetry(30);

  activeDevice = db.ensureLocalDevice({
    hostname: os.hostname(),
    operating_system: `${os.type()} ${os.release()}`,
    processor_name: os.cpus()?.[0]?.model || 'Processor',
    cpu_cores: os.cpus()?.length || 0,
    ram_total_gb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
  });

  agentManager = new PythonAgentManager(app.getAppPath(), app.isPackaged);

  agentManager.on('ready', (evt: WorkerReadyEvent) => {
    if (!db) return;
    activeDevice = db.ensureLocalDevice({
      hostname: evt.device.hostname || os.hostname(),
      operating_system: evt.device.operating_system,
      processor_name: evt.device.processor_name,
      gpu_name: evt.device.gpu_name,
      cpu_cores: evt.device.cpu_cores,
      ram_total_gb: evt.device.ram_total_gb,
    });
    currentSensorStatus = {
      ...currentSensorStatus,
      agentRunning: true,
      modelVersion: evt.model_version || 'SUHUIN-MLP-1.0',
    };
    mainWindow?.webContents.send('suhuin:sensor-status', currentSensorStatus);
  });

  agentManager.on('telemetry', (evt: WorkerTelemetryEvent) => {
    if (!db || !activeDevice) return;

    const inserted = db.insertTelemetrySample(activeDevice.id, {
      cpu_temperature: evt.metrics.cpu_temperature,
      gpu_temperature: evt.metrics.gpu_temperature,
      cpu_usage: evt.metrics.cpu_usage,
      gpu_usage: evt.metrics.gpu_usage,
      ram_usage: evt.metrics.ram_usage,
      sensor_source: evt.sensor_status.source,
      prediction: evt.prediction,
    });

    activeDevice = db.getDeviceById(activeDevice.id) ?? activeDevice;
    currentSensorStatus = {
      ok: evt.sensor_status.ok,
      source: evt.sensor_status.source,
      message: evt.sensor_status.message,
      agentRunning: true,
      modelVersion: evt.prediction.model_version || currentSensorStatus.modelVersion,
    };

    if (mainWindow && !mainWindow.isDestroyed()) {
      const latestRow = db.getLatestTelemetry(activeDevice.id);
      if (latestRow) {
        mainWindow.webContents.send('suhuin:telemetry', buildTelemetryPayloadFromRow(latestRow, activeDevice));
      } else {
        const formatted = formatLocalTime(inserted.createdAt);
        mainWindow.webContents.send('suhuin:telemetry', {
          device: mapDeviceRecord(activeDevice),
          metrics: {
            cpuTemperature: evt.metrics.cpu_temperature ?? 0,
            gpuTemperature: evt.metrics.gpu_temperature ?? 0,
            cpuUsage: evt.metrics.cpu_usage,
            gpuUsage: evt.metrics.gpu_usage ?? 0,
            ramUsage: evt.metrics.ram_usage,
          },
          prediction: buildPredictionObject(
            evt.prediction.status,
            evt.prediction.confidence,
            evt.prediction,
            evt.prediction.model_version,
            formatted.time
          ),
          sensorStatus: currentSensorStatus,
          point: {
            id: String(inserted.monitoringId),
            timestamp: formatted.time,
            timeFull: formatted.full,
            cpuTemperature: evt.metrics.cpu_temperature ?? 0,
            gpuTemperature: evt.metrics.gpu_temperature ?? 0,
            cpuUsage: evt.metrics.cpu_usage,
            gpuUsage: evt.metrics.gpu_usage ?? 0,
            ramUsage: evt.metrics.ram_usage,
          },
          createdAt: inserted.createdAt,
        });
      }
    }
  });

  agentManager.on('error', (msg: string) => {
    currentSensorStatus = {
      ...currentSensorStatus,
      ok: false,
      message: msg,
    };
    mainWindow?.webContents.send('suhuin:sensor-status', currentSensorStatus);
  });

  agentManager.on('stopped', () => {
    currentSensorStatus = {
      ...currentSensorStatus,
      agentRunning: false,
    };
    mainWindow?.webContents.send('suhuin:sensor-status', currentSensorStatus);
  });

  agentManager.start(Number(activeDevice.safe_threshold || 75), 2);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.setName('SUHUIN Agent');

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    startLocalInfrastructure();
    registerIpcHandlers();
    createWindow();
    createTray();
  });

  app.on('before-quit', () => {
    agentManager?.stop();
    db?.close();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
