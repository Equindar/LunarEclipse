import { flushLogger } from '@lunareclipse/logging';
import type { Client } from 'discord.js';
import logger from '../utils/logger.js';

export type ShutdownMonitoring = () => Promise<void>;

let shutdownPromise: Promise<void> | undefined;

export function shutdown(
  client: Client | undefined,
  reason: string,
  shutdownMonitoring?: ShutdownMonitoring,
): Promise<void> {
  // Bereits laufenden Shutdown wiederverwenden
  if (shutdownPromise) {
    return shutdownPromise;
  }

  shutdownPromise = (async () => {
    const errors: unknown[] = [];

    logger.info(`Bot wird heruntergefahren. Grund: ${reason}`);

    // 1. Discord-Verbindung schließen
    if (client) {
      try {
        client.destroy();
        logger.info('Discord-Client erfolgreich abgemeldet.');
      } catch (error) {
        errors.push(error);
        logger.error('Fehler beim Abmelden des Discord-Clients:', error);
      }
    }

    // 2. OpenTelemetry beenden und Traces exportieren
    if (shutdownMonitoring) {
      try {
        await shutdownMonitoring();
        logger.info('Monitoring erfolgreich beendet.');
      } catch (error) {
        errors.push(error);
        logger.error('Fehler beim Beenden des Monitorings:', error);
      }
    }

    // 3. Logging beenden
    try {
      logger.info('Logging wird beendet...');
      await flushLogger(logger);
    } catch (error) {
      errors.push(error);

      process.stderr.write(
        `[Bot] Logger konnte nicht sauber beendet werden: ${String(error)}\n`,
      );
    }

    const now = new Date();
    console.log(
      `[${new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().replace('T', ' ').replace('Z', ' +01:00')}] ` +
      "[Bot] Shutdown abgeschlossen."
    );

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        'Fehler während des Shutdowns.',
      );
    }
  })();

  return shutdownPromise;
}
