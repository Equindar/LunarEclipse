import type { Client } from 'discord.js';
import { shutdown } from '../lifecycle/shutdown.js';

type ShutdownMonitoring = () => Promise<void>;

export function registerProcessHandlers(
  client: Client,
  shutdownMonitoring?: ShutdownMonitoring,
): void {
  const handleSignal = (signal: NodeJS.Signals) => {
    shutdown(client, signal, shutdownMonitoring).catch((error) => {
      console.error('Shutdown fehlgeschlagen:', error);
      process.exitCode = 1;
    });
  };

  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);
}
