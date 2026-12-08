import { createLogger as createWinstonLogger, type Logger } from 'winston';
import { baseFormat } from './format';
import { customLevels, registerLevelColors } from './levels';
import { createConsoleTransport, createRotateFileTransport } from './transports';

export interface LoggerOptions {
  service: string;
  level?: string;
  logDir?: string;
  enableFile?: boolean;
  /** Konsole an/aus, Default true */
  enableConsole?: boolean;
  /** Eigenes Mindestlevel der Konsole, Default: Level des Loggers */
  consoleLevel?: string;
  /** Mindestlevel der info-Datei, Default "info" */
  fileLevel?: 'debug' | 'info' | 'warn' | 'error';
  /** Retention für info-Logs, Default "14d" */
  infoRetention?: string;
  /** Retention für error-Logs, Default "30d" */
  errorRetention?: string;
}

export function createLogger(options: LoggerOptions): Logger {
  registerLevelColors();

  const level = options.level ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

  const logger = createWinstonLogger({
    levels: customLevels.levels,
    level,
    defaultMeta: { service: options.service },
    format: baseFormat(),
    transports: options.enableConsole === false ? [] : [createConsoleTransport({ level: options.consoleLevel })],
  });

  if (options.enableFile) {
    if (!options.logDir) {
      throw new Error('[@repo/logger] enableFile=true requires a logDir to be provided.');
    }

    logger.add(
      createRotateFileTransport({
        logDir: options.logDir,
        level: options.fileLevel ?? 'info',
        filenameSuffix: 'info',
        maxFiles: options.infoRetention ?? '14d',
      }),
    );

    logger.add(
      createRotateFileTransport({
        logDir: options.logDir,
        level: 'error',
        filenameSuffix: 'error',
        maxFiles: options.errorRetention ?? '30d',
        includeStack: true,
      }),
    );
  }

  // Ohne Transport würde winston bei jedem Aufruf warnen und isLevelEnabled() melden "aktiv"
  if (logger.transports.length === 0) logger.silent = true;

  return logger;
}

// Re-Export für App-seitige Erweiterungen (eigene Transports, Tests, etc.)
export { baseFormat, consoleFormat, fileJsonFormat } from './format';
export { customLevels } from "./levels";
export { createConsoleTransport, createRotateFileTransport } from './transports';
export type { Logger } from 'winston';
