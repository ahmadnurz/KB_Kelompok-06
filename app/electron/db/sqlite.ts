import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface DeviceInfoInput {
  hostname: string;
  operating_system?: string;
  processor_name?: string;
  gpu_name?: string | null;
  cpu_cores?: number;
  ram_total_gb?: number;
}

export interface LocalDeviceRow {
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
  is_active: number;
  last_seen: string | null;
  synced_at: string | null;
  created_at: string;
  is_online?: number;
}

export interface TelemetrySampleInput {
  cpu_temperature: number | null;
  gpu_temperature: number | null;
  cpu_usage: number;
  gpu_usage: number | null;
  ram_usage: number;
  sensor_source: string;
  prediction: {
    status: 'NORMAL' | 'WASPADA' | 'OVERHEATING' | 'TIDAK TERSEDIA';
    confidence?: number;
    probabilities?: Record<string, number>;
    predicted_throttling_minutes?: number | null;
    recommendations?: string[];
    model_version?: string;
    gpu_temperature_imputed?: boolean;
    note?: string;
  };
}

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS device_information (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_uuid TEXT NOT NULL UNIQUE,
  device_name TEXT NOT NULL,
  hostname TEXT NOT NULL,
  operating_system TEXT,
  processor_name TEXT,
  gpu_name TEXT,
  cpu_cores INTEGER DEFAULT 0,
  ram_total_gb REAL DEFAULT 0,
  safe_threshold REAL NOT NULL DEFAULT 75.0,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_seen TEXT,
  synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS monitoring_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL,
  cpu_temperature REAL,
  gpu_temperature REAL,
  cpu_usage REAL NOT NULL,
  gpu_usage REAL,
  ram_usage REAL NOT NULL,
  sensor_source TEXT DEFAULT 'none',
  sync_status INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (device_id) REFERENCES device_information(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_monitoring_device_created
  ON monitoring_data(device_id, created_at);

CREATE INDEX IF NOT EXISTS idx_monitoring_sync_status
  ON monitoring_data(sync_status, id);

CREATE TABLE IF NOT EXISTS prediction_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monitoring_id INTEGER NOT NULL,
  prediction_result TEXT NOT NULL CHECK(prediction_result IN ('NORMAL','WASPADA','OVERHEATING','TIDAK TERSEDIA')),
  prediction_probability REAL NOT NULL DEFAULT 0,
  model_version TEXT NOT NULL,
  prediction_details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (monitoring_id) REFERENCES monitoring_data(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_prediction_monitoring
  ON prediction_results(monitoring_id);

CREATE TABLE IF NOT EXISTS event_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  temperature REAL,
  event_status TEXT NOT NULL DEFAULT 'Terdeteksi',
  sync_status INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (device_id) REFERENCES device_information(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_event_device_created
  ON event_history(device_id, created_at);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const FILTER_WINDOWS: Record<'1h' | '6h' | '24h' | '7d', string> = {
  '1h': '-1 hour',
  '6h': '-6 hours',
  '24h': '-24 hours',
  '7d': '-7 days',
};

export class SuhuinDatabase {
  private db: Database.Database;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.exec(SCHEMA_SQL);
  }

  close(): void {
    this.db.close();
  }

  ensureLocalDevice(info: DeviceInfoInput): LocalDeviceRow {
    const existing = this.db
      .prepare('SELECT * FROM device_information WHERE is_active = 1 ORDER BY id ASC LIMIT 1')
      .get() as LocalDeviceRow | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE device_information
           SET hostname = ?, operating_system = ?, processor_name = ?,
               gpu_name = COALESCE(?, gpu_name), cpu_cores = ?, ram_total_gb = ?
           WHERE id = ?`
        )
        .run(
          info.hostname,
          info.operating_system ?? existing.operating_system,
          info.processor_name ?? existing.processor_name,
          info.gpu_name ?? null,
          info.cpu_cores ?? existing.cpu_cores,
          info.ram_total_gb ?? existing.ram_total_gb,
          existing.id
        );
      return this.getDeviceById(existing.id)!;
    }

    const uuid = crypto.randomUUID();
    const result = this.db
      .prepare(
        `INSERT INTO device_information (
           device_uuid, device_name, hostname, operating_system,
           processor_name, gpu_name, cpu_cores, ram_total_gb, safe_threshold, last_seen
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 75.0, datetime('now'))`
      )
      .run(
        uuid,
        info.hostname || 'SUHUIN-LAPTOP',
        info.hostname || 'SUHUIN-LAPTOP',
        info.operating_system ?? 'Windows',
        info.processor_name ?? null,
        info.gpu_name ?? null,
        info.cpu_cores ?? 0,
        info.ram_total_gb ?? 0
      );

    const newId = Number(result.lastInsertRowid);
    this.db
      .prepare(
        `INSERT INTO event_history (device_id, event_type, description, temperature, event_status)
         VALUES (?, 'Perangkat Terinisialisasi', 'SUHUIN Agent aktif dalam mode monitoring lokal SQLite.', NULL, 'Online')`
      )
      .run(newId);

    return this.getDeviceById(newId)!;
  }

  getDeviceById(deviceId: number): LocalDeviceRow | null {
    const row = this.db
      .prepare(
        `SELECT *, CASE WHEN last_seen >= datetime('now', '-15 seconds') THEN 1 ELSE 0 END AS is_online
         FROM device_information WHERE id = ? LIMIT 1`
      )
      .get(deviceId) as LocalDeviceRow | undefined;
    return row ?? null;
  }

  getDevices(): LocalDeviceRow[] {
    return this.db
      .prepare(
        `SELECT *, CASE WHEN last_seen >= datetime('now', '-15 seconds') THEN 1 ELSE 0 END AS is_online
         FROM device_information WHERE is_active = 1 ORDER BY id ASC`
      )
      .all() as LocalDeviceRow[];
  }

  updateDeviceSettings(deviceId: number, updates: { deviceName?: string; safeThreshold?: number }): LocalDeviceRow | null {
    const current = this.getDeviceById(deviceId);
    if (!current) return null;
    const nextName = updates.deviceName?.trim() || current.device_name;
    const nextThreshold =
      typeof updates.safeThreshold === 'number' && !Number.isNaN(updates.safeThreshold)
        ? Math.min(95, Math.max(50, updates.safeThreshold))
        : current.safe_threshold;

    this.db
      .prepare('UPDATE device_information SET device_name = ?, safe_threshold = ? WHERE id = ?')
      .run(nextName, nextThreshold, deviceId);

    return this.getDeviceById(deviceId);
  }

  insertTelemetrySample(deviceId: number, sample: TelemetrySampleInput): { monitoringId: number; createdAt: string } {
    const status = sample.prediction?.status || 'TIDAK TERSEDIA';
    const validStatuses = ['NORMAL', 'WASPADA', 'OVERHEATING', 'TIDAK TERSEDIA'];
    const safeStatus = validStatuses.includes(status) ? status : 'TIDAK TERSEDIA';
    const confidence = Math.max(0, Math.min(100, Number(sample.prediction?.confidence ?? 0)));
    const modelVersion = String(sample.prediction?.model_version || 'SUHUIN-MLP-1.0').slice(0, 60);
    const detailsJson = JSON.stringify(sample.prediction ?? {});

    const tx = this.db.transaction(() => {
      const insertMonitor = this.db
        .prepare(
          `INSERT INTO monitoring_data (
             device_id, cpu_temperature, gpu_temperature, cpu_usage, gpu_usage, ram_usage, sensor_source
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          deviceId,
          sample.cpu_temperature,
          sample.gpu_temperature,
          sample.cpu_usage,
          sample.gpu_usage,
          sample.ram_usage,
          sample.sensor_source
        );

      const monitoringId = Number(insertMonitor.lastInsertRowid);

      this.db
        .prepare(
          `INSERT INTO prediction_results (
             monitoring_id, prediction_result, prediction_probability, model_version, prediction_details
           ) VALUES (?, ?, ?, ?, ?)`
        )
        .run(monitoringId, safeStatus, confidence, modelVersion, detailsJson);

      this.db
        .prepare(`UPDATE device_information SET last_seen = datetime('now') WHERE id = ?`)
        .run(deviceId);

      const maxTemp = Math.max(sample.cpu_temperature ?? 0, sample.gpu_temperature ?? 0);
      if (safeStatus === 'OVERHEATING' || maxTemp >= 85) {
        const recent = this.db
          .prepare(
            `SELECT id FROM event_history
             WHERE device_id = ? AND event_type = 'Peringatan overheating'
               AND created_at >= datetime('now', '-5 minutes')
             LIMIT 1`
          )
          .get(deviceId);

        if (!recent) {
          this.db
            .prepare(
              `INSERT INTO event_history (device_id, event_type, description, temperature, event_status)
               VALUES (?, 'Peringatan overheating', 'JST atau sensor mendeteksi suhu pada zona kritis. Periksa ventilasi dan beban kerja perangkat.', ?, 'Terdeteksi')`
            )
            .run(deviceId, maxTemp > 0 ? maxTemp : null);
        }
      } else if (safeStatus === 'WASPADA') {
        const recentWarn = this.db
          .prepare(
            `SELECT id FROM event_history
             WHERE device_id = ? AND event_type = 'Peringatan suhu waspada'
               AND created_at >= datetime('now', '-10 minutes')
             LIMIT 1`
          )
          .get(deviceId);

        if (!recentWarn) {
          this.db
            .prepare(
              `INSERT INTO event_history (device_id, event_type, description, temperature, event_status)
               VALUES (?, 'Peringatan suhu waspada', 'JST mendeteksi suhu mulai mendekati ambang batas aman.', ?, 'Terdeteksi')`
            )
            .run(deviceId, maxTemp > 0 ? maxTemp : null);
        }
      }

      const row = this.db
        .prepare('SELECT created_at FROM monitoring_data WHERE id = ?')
        .get(monitoringId) as { created_at: string };

      return { monitoringId, createdAt: row.created_at };
    });

    return tx();
  }

  getLatestTelemetry(deviceId: number) {
    const row = this.db
      .prepare(
        `SELECT m.id, m.device_id, m.cpu_temperature, m.gpu_temperature,
                m.cpu_usage, m.gpu_usage, m.ram_usage, m.sensor_source, m.created_at,
                d.device_name, d.hostname, d.safe_threshold, d.last_seen,
                CASE WHEN d.last_seen >= datetime('now', '-15 seconds') THEN 1 ELSE 0 END AS is_online,
                p.prediction_result, p.prediction_probability, p.model_version, p.prediction_details
         FROM monitoring_data m
         JOIN device_information d ON d.id = m.device_id
         LEFT JOIN prediction_results p ON p.monitoring_id = m.id
         WHERE m.device_id = ?
         ORDER BY m.id DESC
         LIMIT 1`
      )
      .get(deviceId) as Record<string, any> | undefined;

    if (!row) return null;
    if (typeof row.prediction_details === 'string') {
      try {
        row.prediction_details = JSON.parse(row.prediction_details);
      } catch {
        row.prediction_details = null;
      }
    }
    return row;
  }

  getHistory(deviceId: number, filter: '1h' | '6h' | '24h' | '7d' = '24h') {
    const windowExpr = FILTER_WINDOWS[filter] ?? '-24 hours';

    const rows = this.db
      .prepare(
        `SELECT id, cpu_temperature, gpu_temperature, cpu_usage, gpu_usage, ram_usage,
                datetime(created_at, 'localtime') AS local_created_at
         FROM monitoring_data
         WHERE device_id = ? AND created_at >= datetime('now', ?)
         ORDER BY id ASC
         LIMIT 2500`
      )
      .all(deviceId, windowExpr) as Array<Record<string, any>>;

    // Downsample evenly to keep Chart.js smooth
    const maxPoints = 90;
    const sampled =
      rows.length <= maxPoints
        ? rows
        : rows.filter((_, idx) => idx % Math.ceil(rows.length / maxPoints) === 0 || idx === rows.length - 1);

    const stats = this.db
      .prepare(
        `SELECT ROUND(AVG(cpu_temperature), 1) AS avg_temp,
                ROUND(MAX(cpu_temperature), 1) AS max_temp
         FROM monitoring_data
         WHERE device_id = ? AND created_at >= datetime('now', ?) AND cpu_temperature IS NOT NULL`
      )
      .get(deviceId, windowExpr) as { avg_temp: number | null; max_temp: number | null };

    const peakRow = this.db
      .prepare(
        `SELECT cpu_temperature, strftime('%H:%M', datetime(created_at, 'localtime')) AS peak_time
         FROM monitoring_data
         WHERE device_id = ? AND created_at >= datetime('now', ?) AND cpu_temperature IS NOT NULL
         ORDER BY cpu_temperature DESC, id DESC
         LIMIT 1`
      )
      .get(deviceId, windowExpr) as { cpu_temperature: number; peak_time: string } | undefined;

    const events = this.db
      .prepare(
        `SELECT id, event_type, description, temperature, event_status,
                strftime('%H:%i', datetime(created_at, 'localtime')) AS hh_mm_bad,
                strftime('%H:%M', datetime(created_at, 'localtime')) AS time,
                datetime(created_at, 'localtime') AS created_at
         FROM event_history
         WHERE device_id = ?
         ORDER BY id DESC
         LIMIT 50`
      )
      .all(deviceId) as Array<Record<string, any>>;

    const alertCountRow = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM event_history
         WHERE device_id = ? AND event_status = 'Terdeteksi' AND created_at >= datetime('now', ?)`
      )
      .get(deviceId, windowExpr) as { cnt: number };

    return {
      filter,
      avgTemp: Number(stats?.avg_temp ?? 0),
      maxTemp: Number(stats?.max_temp ?? 0),
      maxTempTime: peakRow?.peak_time || '--:--',
      alertCount: Number(alertCountRow?.cnt ?? 0),
      rows: sampled,
      events,
    };
  }

  getPendingSyncBatch(limit = 50) {
    const telemetry = this.db
      .prepare(
        `SELECT m.id, m.device_id, d.device_uuid, d.device_name, m.cpu_temperature, m.gpu_temperature,
                m.cpu_usage, m.gpu_usage, m.ram_usage, m.sensor_source, m.created_at,
                p.prediction_result, p.prediction_probability, p.model_version, p.prediction_details
         FROM monitoring_data m
         JOIN device_information d ON d.id = m.device_id
         LEFT JOIN prediction_results p ON p.monitoring_id = m.id
         WHERE m.sync_status = 0
         ORDER BY m.id ASC
         LIMIT ?`
      )
      .all(limit) as Array<Record<string, any>>;

    const events = this.db
      .prepare(
        `SELECT e.id, e.device_id, d.device_uuid, e.event_type, e.description,
                e.temperature, e.event_status, e.created_at
         FROM event_history e
         JOIN device_information d ON d.id = e.device_id
         WHERE e.sync_status = 0
         ORDER BY e.id ASC
         LIMIT ?`
      )
      .all(limit) as Array<Record<string, any>>;

    return { telemetry, events };
  }

  markTelemetrySynced(ids: number[]): void {
    if (!ids.length) return;
    const placeholders = ids.map(() => '?').join(',');
    this.db
      .prepare(`UPDATE monitoring_data SET sync_status = 1 WHERE id IN (${placeholders})`)
      .run(...ids);
  }

  markEventsSynced(ids: number[]): void {
    if (!ids.length) return;
    const placeholders = ids.map(() => '?').join(',');
    this.db
      .prepare(`UPDATE event_history SET sync_status = 1 WHERE id IN (${placeholders})`)
      .run(...ids);
  }

  getPendingSyncCount(): number {
    const t = this.db.prepare('SELECT COUNT(*) AS cnt FROM monitoring_data WHERE sync_status = 0').get() as { cnt: number };
    const e = this.db.prepare('SELECT COUNT(*) AS cnt FROM event_history WHERE sync_status = 0').get() as { cnt: number };
    return Number(t.cnt) + Number(e.cnt);
  }

  pruneOldTelemetry(daysToKeep = 30): number {
    const res = this.db
      .prepare(`DELETE FROM monitoring_data WHERE created_at < datetime('now', ?)`)
      .run(`-${daysToKeep} days`);
    return res.changes;
  }

  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .run(key, value);
  }
}
