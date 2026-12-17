import OpenAI from 'openai';

export class AudioTooLargeError extends Error {
  constructor(public readonly maxBytes: number) {
    super(`Audiodatei ueberschreitet das Limit von ${maxBytes} Bytes`);
    this.name = 'AudioTooLargeError';
  }
}

export class EmptyTranscriptError extends Error {
  constructor() {
    super('Transkript ist leer');
    this.name = 'EmptyTranscriptError';
  }
}

/**
 * Nur echte Rate-Limits (429) sind per Retry behebbar.
 * "insufficient_quota" ist ebenfalls ein 429, geht aber nicht von selbst weg.
 */
export function isRateLimitError(err: unknown): boolean {
  return err instanceof OpenAI.RateLimitError && err.code !== 'insufficient_quota';
}
