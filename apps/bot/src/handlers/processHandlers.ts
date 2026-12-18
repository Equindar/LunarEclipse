import type { Client } from 'discord.js';
import { shutdown, ShutdownMonitoring } from '../lifecycle/shutdown.js';
import logger from '../utils/logger.js';

export function registerProcessHandlers(
  client: Client,
  shutdownMonitoring?: ShutdownMonitoring,
): void {
  const handleSignal = async (signal: NodeJS.Signals): Promise<void> => {
    try {
      await shutdown(client, signal, shutdownMonitoring);

      logger.info('Prozess wurde erfolgreich heruntergefahren.');
      process.exitCode = 0;
    }
    catch (error) {
      logger.error('Shutdown fehlgeschlagen:', error);
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);
}
