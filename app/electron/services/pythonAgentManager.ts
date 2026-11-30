import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import readline from 'readline';

export interface WorkerReadyEvent {
  type: 'ready';
  model_version: string;
  device: {
    hostname: string;
    operating_system: string;
    processor_name: string;
    gpu_name: string | null;
    cpu_cores: number;
    ram_total_gb: number;
  };
}

export interface WorkerTelemetryEvent {
  type: 'telemetry';
  timestamp: string;
  metrics: {
    cpu_temperature: number | null;
    gpu_temperature: number | null;
    cpu_usage: number;
    gpu_usage: number | null;
    ram_usage: number;
    gpu_name: string | null;
  };
  prediction: {
    status: 'NORMAL' | 'WASPADA' | 'OVERHEATING' | 'TIDAK TERSEDIA';
    confidence: number;
    probabilities: Record<string, number>;
    predicted_throttling_minutes?: number | null;
    recommendations?: string[];
    model_version: string;
    gpu_temperature_imputed?: boolean;
    note?: string;
  };
  sensor_status: {
    ok: boolean;
    source: string;
    message: string;
  };
}

export class PythonAgentManager extends EventEmitter {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private isStopping = false;
  private safeThreshold = 75;
  private interval = 2;
  private restartTimer: NodeJS.Timeout | null = null;

  constructor(private readonly appRoot: string, private readonly isPackaged: boolean) {
    super();
  }

  private resolveExecutable(): { command: string; args: string[]; cwd: string } {
    const packagedWorker = path.join(process.resourcesPath, 'agent', 'suhuin-sensor-worker.exe');
    const projectWorker = path.join(this.appRoot, 'python', 'dist', 'suhuin-sensor-worker.exe');
    const legacyWorker = path.join(this.appRoot, 'resources', 'agent', 'suhuin-sensor-worker.exe');
    const pythonScript = path.join(this.appRoot, 'python', 'desktop_worker.py');

    if (this.isPackaged) {
      if (!fs.existsSync(packagedWorker)) {
        throw new Error(`Worker sensor tidak ditemukan di paket aplikasi: ${packagedWorker}`);
      }
      return {
        command: packagedWorker,
        args: ['--safe-threshold', String(this.safeThreshold), '--interval', String(this.interval)],
        cwd: path.dirname(packagedWorker),
      };
    }

    // During development, use the already-built worker first so Python version differences
    // on the developer's computer cannot change the trained model runtime.
    const devWorker = [legacyWorker, projectWorker].find((candidate) => fs.existsSync(candidate));
    if (devWorker) {
      return {
        command: devWorker,
        args: ['--safe-threshold', String(this.safeThreshold), '--interval', String(this.interval)],
        cwd: path.dirname(devWorker),
      };
    }

    if (fs.existsSync(pythonScript)) {
      const command = process.platform === 'win32' ? 'py' : 'python3';
      const prefix = process.platform === 'win32' ? ['-3.14'] : [];
      return {
        command: process.env.SUHUIN_PYTHON_PATH || command,
        args: [...prefix, pythonScript, '--safe-threshold', String(this.safeThreshold), '--interval', String(this.interval)],
        cwd: path.dirname(pythonScript),
      };
    }

    throw new Error('Python Worker tidak ditemukan. Build worker terlebih dahulu.');
  }

  isRunning(): boolean {
    return this.proc !== null && !this.proc.killed;
  }

  start(safeThreshold = 75, interval = 2): void {
    this.safeThreshold = safeThreshold;
    this.interval = interval;
    this.isStopping = false;

    if (this.proc) return;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    let launch;
    try {
      launch = this.resolveExecutable();
    } catch (err) {
      this.emit('error', err instanceof Error ? err.message : String(err));
      return;
    }

    this.proc = spawn(launch.command, launch.args, {
      cwd: launch.cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });

    const rl = readline.createInterface({ input: this.proc.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) return;
      try {
        const msg = JSON.parse(trimmed);
        if (msg.type === 'ready') {
          this.emit('ready', msg as WorkerReadyEvent);
        } else if (msg.type === 'telemetry') {
          this.emit('telemetry', msg as WorkerTelemetryEvent);
        } else if (msg.type === 'error') {
          this.emit('error', msg.message || 'Kesalahan worker Python');
        }
      } catch {
        // Ignore malformed stdout lines
      }
    });

    this.proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8').trim();
      if (text && !text.includes('InconsistentVersionWarning')) {
        console.warn('[SUHUIN Worker]', text);
      }
    });

    this.proc.on('exit', (code) => {
      this.proc = null;
      this.emit('stopped', code);
      if (!this.isStopping) {
        this.restartTimer = setTimeout(() => {
          this.start(this.safeThreshold, this.interval);
        }, 3000);
      }
    });

    this.proc.on('error', (err) => {
      this.emit('error', `Gagal menjalankan worker sensor: ${err.message}`);
    });
  }

  sendCommand(cmd: Record<string, unknown>): void {
    if (!this.proc || !this.proc.stdin.writable) return;
    try {
      this.proc.stdin.write(JSON.stringify(cmd) + '\n');
    } catch {
      // Ignore write failures during shutdown
    }
  }

  updateConfig(safeThreshold: number, interval?: number): void {
    this.safeThreshold = safeThreshold;
    if (interval !== undefined) this.interval = interval;
    this.sendCommand({ cmd: 'set_config', safe_threshold: this.safeThreshold, interval: this.interval });
  }

  refresh(): void {
    this.sendCommand({ cmd: 'refresh' });
  }

  stop(): void {
    this.isStopping = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (!this.proc) return;
    this.sendCommand({ cmd: 'quit' });
    const target = this.proc;
    this.proc = null;
    setTimeout(() => {
      try {
        if (!target.killed) target.kill();
      } catch {
        // Ignore kill error
      }
    }, 800);
  }
}
