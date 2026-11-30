import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { DashboardView } from './components/DashboardView';
import { RiwayatView } from './components/RiwayatView';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { HardwareMetrics, JSTPrediction } from './jst/mlp';
import { MetricPoint, EventLog } from './types/overheat';
import { FirebaseSyncStatus, LocalDeviceRecord, SensorRuntimeStatus, TelemetryPushPayload } from './types/electron';
import {
  isElectronDesktop,
  loadInitialDesktopState,
  queryLocalHistory,
  refreshLocalSensors,
  toggleLocalSensorAgent,
  updateLocalDeviceSettings,
} from './services/suhuinClient';
import { firebaseSyncManager } from './services/firebaseSyncClient';

const DEFAULT_PREDICTION: JSTPrediction = {
  status: 'TIDAK TERSEDIA',
  confidence: 0,
  probabilities: { normal: 0, waspada: 0, overheating: 0 },
  predictedThrottlingMinutes: null,
  riskScore: 0,
  recommendations: ['Menunggu data dari sensor lokal.'],
  modelVersion: 'SUHUIN-MLP-1.0',
  timestamp: '--:--',
};

function DesktopApp() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const autostart = urlParams.get('autostart') === '1';

  const [currentView, setCurrentView] = useState<'splash' | 'main'>(autostart ? 'main' : 'splash');
  const [currentTab, setCurrentTab] = useState<'beranda' | 'riwayat'>('beranda');
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  const [activeDevice, setActiveDevice] = useState<LocalDeviceRecord | null>(null);
  const [deviceName, setDeviceName] = useState('SUHUIN-LAPTOP');
  const [safeThreshold, setSafeThreshold] = useState(75);
  const [dbPath, setDbPath] = useState('');

  const [sensorStatus, setSensorStatus] = useState<SensorRuntimeStatus>({
    ok: false,
    source: 'none',
    message: 'Memulai sensor lokal...',
    agentRunning: true,
    modelVersion: 'SUHUIN-MLP-1.0',
  });

  const [syncStatus, setSyncStatus] = useState<FirebaseSyncStatus>(() => firebaseSyncManager.getStatus());

  const [metrics, setMetrics] = useState<HardwareMetrics>({
    cpuTemperature: 0,
    gpuTemperature: 0,
    cpuUsage: 0,
    gpuUsage: 0,
    ramUsage: 0,
  });
  const [prediction, setPrediction] = useState<JSTPrediction>(DEFAULT_PREDICTION);
  const [historyStream, setHistoryStream] = useState<MetricPoint[]>([]);

  const [historyFilter, setHistoryFilter] = useState<'1h' | '6h' | '24h' | '7d'>('24h');
  const [historyPoints, setHistoryPoints] = useState<MetricPoint[]>([]);
  const [historyStats, setHistoryStats] = useState({ avg: 0, max: 0, maxTime: '--:--', alertCount: 0 });
  const [events, setEvents] = useState<EventLog[]>([]);


  const applyTelemetry = useCallback((payload: TelemetryPushPayload) => {
    setActiveDevice(payload.device);
    setDeviceName(payload.device.device_name);
    setSafeThreshold(payload.device.safe_threshold);
    setMetrics(payload.metrics);
    setPrediction(payload.prediction);
    setSensorStatus(payload.sensorStatus);
    setHistoryStream((prev) => {
      if (prev.length && prev[prev.length - 1].id === payload.point.id) return prev;
      return [...prev.slice(-29), payload.point];
    });
  }, []);

  // Initialize local SQLite state + real-time IPC listeners + Firebase sync client
  useEffect(() => {
    let mounted = true;

    loadInitialDesktopState().then((init) => {
      if (!mounted || !init) return;
      if (init.device) {
        setActiveDevice(init.device);
        setDeviceName(init.device.device_name);
        setSafeThreshold(init.device.safe_threshold);
      }
      setDbPath(init.dbPath);
      setSensorStatus(init.sensorStatus);
      if (init.latest) {
        applyTelemetry(init.latest);
      }
    });

    const unsubTelemetry = window.suhuinAPI?.onTelemetryUpdate((payload) => {
      applyTelemetry(payload);
    });
    const unsubStatus = window.suhuinAPI?.onSensorStatus((status) => {
      setSensorStatus(status);
    });

    void firebaseSyncManager.init();
    const unsubSync = firebaseSyncManager.subscribe((st) => {
      setSyncStatus(st);
    });

    return () => {
      mounted = false;
      unsubTelemetry?.();
      unsubStatus?.();
      unsubSync();
    };
  }, [applyTelemetry]);

  const loadHistoryFromSQLite = useCallback(async (deviceId: number, filter: '1h' | '6h' | '24h' | '7d') => {
    const res = await queryLocalHistory(deviceId, filter);
    if (!res) return;
    setHistoryPoints(res.points);
    setHistoryStats({
      avg: res.avgTemp,
      max: res.maxTemp,
      maxTime: res.maxTempTime,
      alertCount: res.alertCount,
    });
    setEvents(res.events);
  }, []);

  useEffect(() => {
    if (!activeDevice?.id) return;
    void loadHistoryFromSQLite(activeDevice.id, historyFilter);
    const timer = window.setInterval(() => {
      void loadHistoryFromSQLite(activeDevice.id, historyFilter);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [activeDevice?.id, historyFilter, loadHistoryFromSQLite]);

  const handleDeviceNameChange = (nextName: string) => {
    setDeviceName(nextName);
    if (activeDevice?.id && nextName.trim()) {
      void updateLocalDeviceSettings(activeDevice.id, { deviceName: nextName.trim() }).then((updated) => {
        if (updated) setActiveDevice(updated);
      });
    }
  };

  const handleSafeThresholdChange = (nextThreshold: number) => {
    setSafeThreshold(nextThreshold);
    if (activeDevice?.id) {
      void updateLocalDeviceSettings(activeDevice.id, { safeThreshold: nextThreshold }).then((updated) => {
        if (updated) setActiveDevice(updated);
      });
    }
  };

  const handleToggleSensorEngine = async () => {
    const next = await toggleLocalSensorAgent(!sensorStatus.agentRunning);
    if (next) setSensorStatus(next);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans antialiased flex flex-col">
      {currentView === 'splash' ? (
        <SplashScreen
          deviceName={deviceName}
          onDeviceNameChange={handleDeviceNameChange}
          safeThreshold={safeThreshold}
          onSafeThresholdChange={handleSafeThresholdChange}
          sensorEngineActive={sensorStatus.agentRunning}
          onToggleSensorEngine={handleToggleSensorEngine}
          onStartMonitoring={() => setCurrentView('main')}
          isDesktopMode={true}
          sensorStatusMessage={sensorStatus.message}
          onRefreshSensors={() => {
            void refreshLocalSensors();
          }}
        />
      ) : (
        <div className="flex flex-1 min-h-screen w-full overflow-hidden">
          <Sidebar
            currentTab={currentTab}
            onSelectTab={(tab) => {
              setCurrentTab(tab);
              if (tab === 'riwayat' && activeDevice?.id) {
                void loadHistoryFromSQLite(activeDevice.id, historyFilter);
              }
            }}
            onOpenSettings={() => setCurrentView('splash')}
            onOpenSyncSettings={() => setIsSyncModalOpen(true)}
            sensorEngineActive={sensorStatus.agentRunning && sensorStatus.ok}
            isDesktopMode={true}
          />

          <main className="flex-1 flex flex-col min-h-screen overflow-y-auto overflow-x-hidden">
            <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    sensorStatus.ok ? 'bg-emerald-500' : sensorStatus.agentRunning ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                />
                <span className="truncate">{sensorStatus.message}</span>
                <span className="text-slate-400 font-normal hidden sm:inline">· {deviceName}</span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    syncStatus.authenticated && syncStatus.online
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {syncStatus.authenticated
                    ? syncStatus.online
                      ? `Firebase Aktif (${syncStatus.pendingCount} antrean)`
                      : `Offline · SQLite (${syncStatus.pendingCount} antrean)`
                    : 'Mode Lokal SQLite (Offline)'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(true)}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Pengaturan & Sync
                </button>
              </div>
            </div>

            {currentTab === 'beranda' ? (
              <DashboardView
                metrics={metrics}
                prediction={prediction}
                historyStream={historyStream}
                deviceName={deviceName}
                safeThreshold={safeThreshold}
                cpuCores={activeDevice?.cpu_cores}
                ramTotalGb={activeDevice?.ram_total_gb}
              />
            ) : (
              <RiwayatView
                events={events}
                avgTemp={historyStats.avg}
                maxTemp={historyStats.max}
                maxTempTime={historyStats.maxTime}
                alertCount={historyStats.alertCount}
                historyPoints={historyPoints}
                timeFilter={historyFilter}
                onTimeFilterChange={(nextFilter) => setHistoryFilter(nextFilter)}
                isDesktopMode={true}
              />
            )}
          </main>
        </div>
      )}

      <SyncSettingsModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        syncStatus={syncStatus}
        sensorStatus={sensorStatus}
        activeDevice={activeDevice}
        dbPath={dbPath}
      />
    </div>
  );
}


export default function App() {
  if (!isElectronDesktop()) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-6 text-center">
        <div className="max-w-md rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">SUHUIN Agent</h1>
          <p className="mt-3 text-sm text-slate-600">Aplikasi ini dirancang untuk dijalankan sebagai aplikasi desktop Windows.</p>
        </div>
      </div>
    );
  }
  return <DesktopApp />;
}
