import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  Auth,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  writeBatch,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import { FirebaseSyncStatus, FirebaseWebConfig, LocalDeviceRecord } from '../types/electron';

const SETTINGS_KEY_CONFIG = 'firebase_web_config';
const SETTINGS_KEY_AUTOSYNC = 'firebase_auto_sync';
const SETTINGS_KEY_LAST_SYNC = 'last_sync_at';

function readEnvFirebaseConfig(): FirebaseWebConfig | null {
  const env = (import.meta as any).env || {};
  const apiKey = env.VITE_FIREBASE_API_KEY;
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = env.VITE_FIREBASE_PROJECT_ID;
  const appId = env.VITE_FIREBASE_APP_ID;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId,
  };
}

class FirebaseSyncManager {
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private db: Firestore | null = null;
  private currentUser: User | null = null;
  private unsubscribeAuth: (() => void) | null = null;
  private syncTimer: number | null = null;
  private listeners = new Set<(status: FirebaseSyncStatus) => void>();

  private status: FirebaseSyncStatus = {
    configured: false,
    online: typeof navigator !== 'undefined' ? navigator.onLine : false,
    authenticated: false,
    userEmail: null,
    userId: null,
    autoSync: true,
    syncing: false,
    pendingCount: 0,
    lastSyncAt: null,
    lastError: null,
  };

  async init(): Promise<FirebaseSyncStatus> {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.status.online = true;
        this.notify();
        if (this.status.autoSync && this.status.authenticated) {
          void this.syncNow();
        }
      });
      window.addEventListener('offline', () => {
        this.status.online = false;
        this.notify();
      });
    }

    const api = window.suhuinAPI;
    let savedConfig: FirebaseWebConfig | null = null;
    if (api) {
      const [rawCfg, rawAuto, rawLastSync, batch] = await Promise.all([
        api.getAppSetting(SETTINGS_KEY_CONFIG),
        api.getAppSetting(SETTINGS_KEY_AUTOSYNC),
        api.getAppSetting(SETTINGS_KEY_LAST_SYNC),
        api.getPendingSyncBatch(1),
      ]);
      this.status.autoSync = rawAuto !== 'false';
      this.status.lastSyncAt = rawLastSync;
      this.status.pendingCount = batch.pendingCount;
      if (rawCfg) {
        try {
          const parsed = JSON.parse(rawCfg);
          if (parsed?.apiKey && parsed?.projectId && parsed?.appId && parsed?.authDomain) {
            savedConfig = parsed;
          }
        } catch {
          // Ignore invalid JSON config
        }
      }
    }

    const config = savedConfig || readEnvFirebaseConfig();
    if (config) {
      await this.configure(config, false);
    }

    if (!this.syncTimer && typeof window !== 'undefined') {
      this.syncTimer = window.setInterval(() => {
        if (this.status.autoSync && this.status.authenticated && this.status.online) {
          void this.syncNow();
        }
      }, 30000);
    }

    this.notify();
    return this.getStatus();
  }

  getStatus(): FirebaseSyncStatus {
    return { ...this.status };
  }

  subscribe(listener: (status: FirebaseSyncStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getStatus();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  async configure(config: FirebaseWebConfig, persist = true): Promise<FirebaseSyncStatus> {
    if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
      throw new Error('Konfigurasi Firebase tidak lengkap (apiKey, authDomain, projectId, appId wajib diisi).');
    }

    if (persist && window.suhuinAPI) {
      await window.suhuinAPI.setAppSetting(SETTINGS_KEY_CONFIG, JSON.stringify(config));
    }

    if (this.unsubscribeAuth) {
      this.unsubscribeAuth();
      this.unsubscribeAuth = null;
    }
    for (const existing of getApps()) {
      if (existing.name === 'suhuin-sync') {
        await deleteApp(existing);
      }
    }

    this.app = initializeApp(config, 'suhuin-sync');
    this.auth = getAuth(this.app);
    this.db = getFirestore(this.app);
    this.status.configured = true;
    this.status.lastError = null;

    this.unsubscribeAuth = onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      this.status.authenticated = Boolean(user);
      this.status.userEmail = user?.email ?? null;
      this.status.userId = user?.uid ?? null;
      this.notify();
      if (user && this.status.autoSync && this.status.online) {
        void this.syncNow();
      }
    });

    this.notify();
    return this.getStatus();
  }

  async signIn(email: string, password: string): Promise<FirebaseSyncStatus> {
    if (!this.auth) throw new Error('Firebase belum dikonfigurasi.');
    this.status.lastError = null;
    await signInWithEmailAndPassword(this.auth, email.trim(), password);
    return this.getStatus();
  }

  async register(email: string, password: string, fullName: string): Promise<FirebaseSyncStatus> {
    if (!this.auth) throw new Error('Firebase belum dikonfigurasi.');
    this.status.lastError = null;
    const cred = await createUserWithEmailAndPassword(this.auth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(cred.user, { displayName: fullName.trim() });
    }
    return this.getStatus();
  }

  async signOut(): Promise<FirebaseSyncStatus> {
    if (!this.auth) return this.getStatus();
    await signOut(this.auth);
    this.currentUser = null;
    this.status.authenticated = false;
    this.status.userEmail = null;
    this.status.userId = null;
    this.notify();
    return this.getStatus();
  }

  async setAutoSync(enabled: boolean): Promise<FirebaseSyncStatus> {
    this.status.autoSync = enabled;
    if (window.suhuinAPI) {
      await window.suhuinAPI.setAppSetting(SETTINGS_KEY_AUTOSYNC, enabled ? 'true' : 'false');
    }
    this.notify();
    if (enabled && this.status.authenticated && this.status.online) {
      void this.syncNow();
    }
    return this.getStatus();
  }

  async syncDeviceMetadata(device: LocalDeviceRecord): Promise<void> {
    if (!this.db || !this.currentUser || !this.status.online) return;
    const deviceRef = doc(this.db, 'users', this.currentUser.uid, 'devices', device.device_uuid);
    await setDoc(
      deviceRef,
      {
        device_uuid: device.device_uuid,
        device_name: device.device_name,
        hostname: device.hostname,
        operating_system: device.operating_system,
        processor_name: device.processor_name,
        gpu_name: device.gpu_name,
        safe_threshold: device.safe_threshold,
        is_online: device.is_online,
        updated_at: serverTimestamp(),
      },
      { merge: true }
    );
  }

  async syncNow(device?: LocalDeviceRecord | null): Promise<FirebaseSyncStatus> {
    const api = window.suhuinAPI;
    if (!api) return this.getStatus();

    const batch = await api.getPendingSyncBatch(60);
    this.status.pendingCount = batch.pendingCount;

    if (!this.db || !this.currentUser) {
      this.notify();
      return this.getStatus();
    }
    if (!this.status.online) {
      this.status.lastError = 'Perangkat sedang offline. Data tetap tersimpan aman di SQLite lokal.';
      this.notify();
      return this.getStatus();
    }
    if (this.status.syncing) return this.getStatus();

    this.status.syncing = true;
    this.status.lastError = null;
    this.notify();

    try {
      if (device) {
        await this.syncDeviceMetadata(device);
      }

      if (batch.telemetry.length > 0 || batch.events.length > 0) {
        const fsBatch = writeBatch(this.db);
        const uid = this.currentUser.uid;

        // To optimize Firestore quota while keeping timeline accurate, push sampled telemetry + all alerts
        for (const row of batch.telemetry) {
          const ref = doc(this.db, 'users', uid, 'devices', row.device_uuid, 'telemetry', String(row.id));
          fsBatch.set(ref, {
            local_id: row.id,
            cpu_temperature: row.cpu_temperature,
            gpu_temperature: row.gpu_temperature,
            cpu_usage: row.cpu_usage,
            gpu_usage: row.gpu_usage,
            ram_usage: row.ram_usage,
            sensor_source: row.sensor_source,
            prediction_result: row.prediction_result,
            prediction_probability: row.prediction_probability,
            model_version: row.model_version,
            created_at: row.created_at,
            synced_at: serverTimestamp(),
          });
        }

        for (const evt of batch.events) {
          const ref = doc(this.db, 'users', uid, 'devices', evt.device_uuid, 'events', String(evt.id));
          fsBatch.set(ref, {
            local_id: evt.id,
            event_type: evt.event_type,
            description: evt.description,
            temperature: evt.temperature,
            event_status: evt.event_status,
            created_at: evt.created_at,
            synced_at: serverTimestamp(),
          });
        }

        await fsBatch.commit();

        const res = await api.markSyncCompleted({
          telemetryIds: batch.telemetry.map((t) => t.id),
          eventIds: batch.events.map((e) => e.id),
        });
        this.status.pendingCount = res.pendingCount;
        this.status.lastSyncAt = new Date().toISOString();
      }
    } catch (err) {
      this.status.lastError = err instanceof Error ? err.message : 'Gagal sinkronisasi ke Firebase.';
    } finally {
      this.status.syncing = false;
      this.notify();
    }

    return this.getStatus();
  }
}

export const firebaseSyncManager = new FirebaseSyncManager();
