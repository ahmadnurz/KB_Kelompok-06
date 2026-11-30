import { JSTPrediction } from '../jst/mlp';

export interface MetricPoint {
  id: string;
  timestamp: string; // e.g. "14:20"
  timeFull: string; // e.g. "2026-11-12 14:20:00"
  cpuTemperature: number;
  gpuTemperature: number;
  cpuUsage: number;
  gpuUsage: number;
  ramUsage: number;
  isPeak?: boolean;
}

export interface EventLog {
  id: string;
  time: string;
  title: string;
  description: string;
  temperature?: number;
  badgeText: string;
  badgeType: 'online' | 'warning' | 'mitigation' | 'success';
}

export interface MitigationStep {
  stepNumber: string;
  title: string;
  detail: string;
  iconType: 'sensor' | 'jst' | 'fan' | 'check';
  status: 'waiting' | 'processing' | 'success' | 'unsupported';
}
