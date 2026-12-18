import type { Logger } from 'winston';

export function flushLogger(
  logger: Logger,
  timeoutMs = 3_000,
): Promise<void> {
  if (logger.writableFinished) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timeout);
      logger.off('finish', onFinish);
      logger.off('error', onError);
    };

    const settle = (error?: Error) => {
      if (settled) return;

      settled = true;
      cleanup();

      if (error) reject(error);
      else resolve();
    };

    const onFinish = () => settle();

    const onError = (error: Error) => {
      settle(error);
    };

    const timeout = setTimeout(() => {
      settle(new Error(`Logger flush timeout after ${timeoutMs}ms.`));
    }, timeoutMs);

    logger.once('finish', onFinish);
    logger.once('error', onError);

    try {
      logger.end();
    } catch (error) {
      settle(
        error instanceof Error ? error : new Error(String(error)),
      );
    }
  });
}
