import React, { useState } from 'react';
import {
  X,
  Cloud,
  CloudOff,
  CheckCircle2,
  RefreshCw,
  Database,
  LogOut,
  Cpu,
  AlertCircle,
  Settings,
} from 'lucide-react';
import { FirebaseSyncStatus, FirebaseWebConfig, LocalDeviceRecord, SensorRuntimeStatus } from '../types/electron';
import { firebaseSyncManager } from '../services/firebaseSyncClient';

interface SyncSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  syncStatus: FirebaseSyncStatus;
  sensorStatus: SensorRuntimeStatus;
  activeDevice: LocalDeviceRecord | null;
  dbPath: string;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  onClose,
  syncStatus,
  sensorStatus,
  activeDevice,
  dbPath,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showConfigForm, setShowConfigForm] = useState(!syncStatus.configured);
  const [cfg, setCfg] = useState<FirebaseWebConfig>({
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  });

  if (!isOpen) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await firebaseSyncManager.configure(cfg, true);
      setShowConfigForm(false);
      setFeedback({ type: 'ok', text: 'Konfigurasi Firebase disimpan ke SQLite lokal.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (authMode === 'register') {
        await firebaseSyncManager.register(email, password, fullName);
        setFeedback({ type: 'ok', text: 'Akun Firebase berhasil dibuat dan terhubung.' });
      } else {
        await firebaseSyncManager.signIn(email, password);
        setFeedback({ type: 'ok', text: 'Berhasil masuk ke Firebase.' });
      }
      setPassword('');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Autentikasi Firebase gagal.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-[#0e4da4] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-sky-200" />
            <div>
              <h3 className="font-bold text-base">SUHUIN Agent — Lokal & Sinkronisasi Firebase</h3>
              <p className="text-[11px] text-blue-100/80">
                Mode offline SQLite + JST MLP selalu aktif; Firebase opsional untuk backup cloud.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-blue-100 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Status Sensor & Database Lokal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Cpu className="w-4 h-4 text-blue-600" />
                Sensor & JST MLP Offline
              </div>
              <p className="text-xs text-slate-600">{sensorStatus.message}</p>
              <p className="text-[11px] text-slate-400">
                Sumber: <span className="font-semibold text-slate-600">{sensorStatus.source}</span> · Model:{' '}
                <span className="font-semibold text-slate-600">{sensorStatus.modelVersion}</span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Database className="w-4 h-4 text-emerald-600" />
                Database SQLite Lokal
              </div>
              <p className="text-xs text-slate-600">
                Antrean belum tersinkron: <span className="font-bold text-slate-900">{syncStatus.pendingCount}</span> baris
              </p>
              <p className="text-[11px] text-slate-400 truncate" title={dbPath}>
                Lokasi: {dbPath || '%APPDATA%/SUHUIN Agent/suhuin.db'}
              </p>
            </div>
          </div>

          {/* Firebase Status Bar */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {syncStatus.online ? (
                  <Cloud className="w-4 h-4 text-blue-600" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-500" />
                )}
                <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Sinkronisasi Firebase ({syncStatus.online ? 'Internet Terhubung' : 'Offline'})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfigForm(!showConfigForm)}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  {showConfigForm ? 'Tutup Config' : syncStatus.configured ? 'Ubah Config Firebase' : 'Atur Config Firebase'}
                </button>
              </div>
            </div>

            {showConfigForm && (
              <form onSubmit={handleSaveConfig} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs text-slate-600 font-medium">
                  Masukkan kredensial Web App Firebase Anda (tersimpan lokal di SQLite):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    required
                    placeholder="apiKey"
                    value={cfg.apiKey}
                    onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                  <input
                    required
                    placeholder="authDomain (xxx.firebaseapp.com)"
                    value={cfg.authDomain}
                    onChange={(e) => setCfg({ ...cfg, authDomain: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                  <input
                    required
                    placeholder="projectId"
                    value={cfg.projectId}
                    onChange={(e) => setCfg({ ...cfg, projectId: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                  <input
                    required
                    placeholder="appId"
                    value={cfg.appId}
                    onChange={(e) => setCfg({ ...cfg, appId: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  Simpan Konfigurasi Firebase
                </button>
              </form>
            )}

            {syncStatus.configured && syncStatus.authenticated && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-2 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Masuk sebagai <strong>{syncStatus.userEmail}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => firebaseSyncManager.signOut()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncStatus.autoSync}
                      onChange={(e) => firebaseSyncManager.setAutoSync(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Sinkronisasi otomatis tiap 30 detik saat online
                  </label>

                  <button
                    type="button"
                    disabled={syncStatus.syncing || !syncStatus.online}
                    onClick={() => firebaseSyncManager.syncNow(activeDevice)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus.syncing ? 'animate-spin' : ''}`} />
                    {syncStatus.syncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
                  </button>
                </div>

                {syncStatus.lastSyncAt && (
                  <p className="text-[11px] text-slate-400">
                    Sinkronisasi terakhir: {new Date(syncStatus.lastSyncAt).toLocaleString('id-ID')}
                  </p>
                )}
              </div>
            )}

            {syncStatus.configured && !syncStatus.authenticated && (
              <form onSubmit={handleAuth} className="space-y-3 pt-1">
                <div className="flex rounded-lg bg-slate-100 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`flex-1 py-1.5 rounded-md font-semibold ${authMode === 'login' ? 'bg-white shadow-xs' : 'text-slate-600'}`}
                  >
                    Masuk Firebase
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`flex-1 py-1.5 rounded-md font-semibold ${authMode === 'register' ? 'bg-white shadow-xs' : 'text-slate-600'}`}
                  >
                    Daftar Akun
                  </button>
                </div>

                {authMode === 'register' && (
                  <input
                    required
                    placeholder="Nama Lengkap"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    type="email"
                    placeholder="Email Firebase"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="password"
                    minLength={6}
                    placeholder="Password (min. 6 karakter)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || !syncStatus.online}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
                >
                  {busy ? 'Memproses...' : authMode === 'login' ? 'Hubungkan Akun Firebase' : 'Buat Akun & Hubungkan'}
                </button>
              </form>
            )}

            {syncStatus.lastError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{syncStatus.lastError}</span>
              </div>
            )}

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
