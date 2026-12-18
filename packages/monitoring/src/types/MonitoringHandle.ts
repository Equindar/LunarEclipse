export interface MonitoringHandle {
  readonly status: 'active';
  readonly endpoint: string;
  readonly shutdown: () => Promise<void>;
}
