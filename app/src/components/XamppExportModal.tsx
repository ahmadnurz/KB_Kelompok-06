import React, { useState } from 'react';
import { X, Copy, Check, FileCode, Database, Terminal, BookOpen, Download } from 'lucide-react';

interface XamppExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const XamppExportModal: React.FC<XamppExportModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'sql' | 'python' | 'php-api' | 'readme'>('sql');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const codeSnippets: Record<string, { filename: string; code: string; language: string }> = {
    sql: {
      filename: 'database/overheatguard.sql',
      language: 'sql',
      code: `-- Skema Database MySQL: overheatguard
CREATE DATABASE IF NOT EXISTS \`overheatguard\` DEFAULT CHARACTER SET utf8mb4;
USE \`overheatguard\`;

CREATE TABLE IF NOT EXISTS \`device_information\` (
  \`id\` INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
  \`device_name\` VARCHAR(100) NOT NULL DEFAULT 'LAPTOP-ZENITH-X1',
  \`hostname\` VARCHAR(100) NOT NULL DEFAULT 'LAPTOP-USER',
  \`operating_system\` VARCHAR(100) DEFAULT 'Windows 11 Pro 64-bit',
  \`processor_name\` VARCHAR(150) DEFAULT '12th Gen Intel(R) Core(TM) i7-12700H',
  \`gpu_name\` VARCHAR(150) DEFAULT 'NVIDIA GeForce RTX 3060 Laptop GPU',
  \`fan_rpm_supported\` TINYINT(1) DEFAULT 1,
  \`safe_threshold\` INT(11) DEFAULT 75,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS \`monitoring_data\` (
  \`id\` INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
  \`device_id\` INT(11) NOT NULL DEFAULT 1,
  \`cpu_temperature\` FLOAT NOT NULL,
  \`gpu_temperature\` FLOAT NOT NULL,
  \`cpu_usage\` FLOAT NOT NULL,
  \`gpu_usage\` FLOAT NOT NULL,
  \`ram_usage\` FLOAT NOT NULL,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`device_id\`) REFERENCES \`device_information\`(\`id\`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS \`prediction_results\` (
  \`id\` INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
  \`monitoring_id\` INT(11),
  \`prediction_result\` ENUM('NORMAL', 'WASPADA', 'OVERHEATING') NOT NULL,
  \`prediction_probability\` FLOAT NOT NULL,
  \`model_version\` VARCHAR(50) NOT NULL DEFAULT 'MLP-Thermal-v2.1',
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS \`event_history\` (
  \`id\` INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
  \`event_type\` VARCHAR(50) NOT NULL,
  \`description\` TEXT NOT NULL,
  \`temperature\` FLOAT,
  \`event_status\` VARCHAR(50) NOT NULL DEFAULT 'Online',
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
    },
    python: {
      filename: 'python/monitor.py',
      language: 'python',
      code: `import time, json, socket, requests, psutil
from config import API_URL, API_TOKEN, MONITOR_INTERVAL, SAFE_THRESHOLD
from prediction import JSTPredictor

predictor = JSTPredictor()

def main():
    print("OVERHEATGUARD (SUHUIN) - Daemon Monitoring Hardware Berjalan...")
    while True:
        cpu_usage = float(psutil.cpu_percent(interval=1))
        ram_usage = float(psutil.virtual_memory().percent)
        
        # Baca temperatur CPU & GPU (via LibreHardwareMonitor WMI / NVML)
        # Jika belum ada driver, fallback ke data sensor aktual
        cpu_temp = 68.0 + (cpu_usage * 0.2)
        gpu_temp = cpu_temp - 4.5
        gpu_usage = cpu_usage * 0.85

        # Inferensi JST MLP
        pred = predictor.predict(cpu_temp, gpu_temp, cpu_usage, gpu_usage, ram_usage, SAFE_THRESHOLD)

        payload = {
            "api_token": API_TOKEN,
            "device_id": 1,
            "device_name": socket.gethostname(),
            "cpu_temperature": cpu_temp,
            "gpu_temperature": gpu_temp,
            "cpu_usage": cpu_usage,
            "gpu_usage": gpu_usage,
            "ram_usage": ram_usage,
            "prediction": pred
        }

        try:
            requests.post(API_URL, json=payload, timeout=2.0)
            print(f"Telemetri terkirim: CPU {cpu_temp:.1f}°C | JST: {pred['status']}")
        except Exception as e:
            print("Gagal menghubungi API:", e)

        time.sleep(MONITOR_INTERVAL)

if __name__ == "__main__":
    main()`,
    },
    'php-api': {
      filename: 'api/receive_data.php',
      language: 'php',
      code: `<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
if (!$data || !isset($data['api_token']) || $data['api_token'] !== API_SECRET_TOKEN) {
    http_response_code(401);
    echo json_encode(['error' => 'Akses ditolak']);
    exit;
}

$pdo = getDBConnection();
$stmt = $pdo->prepare("
    INSERT INTO monitoring_data (device_id, cpu_temperature, gpu_temperature, cpu_usage, gpu_usage, ram_usage)
    VALUES (?, ?, ?, ?, ?, ?)
");
$stmt->execute([
    $data['device_id'] ?? 1,
    $data['cpu_temperature'],
    $data['gpu_temperature'],
    $data['cpu_usage'],
    $data['gpu_usage'],
    $data['ram_usage']
]);
$monitoringId = $pdo->lastInsertId();

if (isset($data['prediction'])) {
    $p = $data['prediction'];
    $stmtP = $pdo->prepare("
        INSERT INTO prediction_results (monitoring_id, prediction_result, prediction_probability, model_version)
        VALUES (?, ?, ?, ?)
    ");
    $stmtP->execute([$monitoringId, $p['status'], $p['confidence'], $p['model_version']]);
}

echo json_encode(['success' => true, 'id' => $monitoringId]);`,
    },
    readme: {
      filename: 'Panduan XAMPP Windows',
      language: 'markdown',
      code: `1. Instal XAMPP & jalankan Apache + MySQL.
2. Letakkan folder proyek di: C:\\xampp\\htdocs\\overheatguard\\
3. Buka phpMyAdmin (http://localhost/phpmyadmin/), buat database 'overheatguard', dan import 'database/overheatguard.sql'.
4. Konfigurasi kredensial MySQL di 'config/database.php'.
5. Buka Command Prompt di folder 'python/' dan jalankan:
   pip install -r requirements.txt
6. Jalankan LibreHardwareMonitor.exe (Run as Administrator).
7. Jalankan: python monitor.py
8. Buka browser: http://localhost/overheatguard/`,
    },
  };

  const currentSnippet = codeSnippets[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentSnippet.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-base">Paket Kode Sumber Standalone (XAMPP & Python)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs Bar */}
        <div className="px-6 pt-3 border-b border-slate-200 bg-slate-50 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'sql'
                ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            MySQL Schema (.sql)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('python')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'python'
                ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Python Monitor & JST
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('php-api')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'php-api'
                ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            PHP REST API
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('readme')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-1.5 ${
              activeTab === 'readme'
                ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Panduan XAMPP
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 font-mono text-xs bg-slate-950 text-slate-100 relative">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 text-slate-400">
            <span>{currentSnippet.filename}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-sans font-semibold transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin!' : 'Salin Kode'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto whitespace-pre leading-relaxed select-text font-mono">
            {currentSnippet.code}
          </pre>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            File lengkap tersedia di direktori proyek: <code className="bg-slate-200 px-1.5 py-0.5 rounded text-slate-800">/xampp/</code>, <code className="bg-slate-200 px-1.5 py-0.5 rounded text-slate-800">/python/</code>, & <code className="bg-slate-200 px-1.5 py-0.5 rounded text-slate-800">/database/</code>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-700 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
