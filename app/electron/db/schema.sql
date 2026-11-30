-- Skema Database SQLite Lokal: SUHUIN Agent (Offline-First)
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
  sync_status INTEGER NOT NULL DEFAULT 0, -- 0: pending, 1: synced, 2: skipped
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
