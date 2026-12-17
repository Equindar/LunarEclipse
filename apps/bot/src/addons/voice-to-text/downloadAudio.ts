import fs from 'node:fs';
import path from 'node:path';
import { getFileName } from '../../utils/getFileName.js';
import { AudioTooLargeError } from './errors.js';

// Limit der OpenAI-Transkription
const MAX_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

export async function downloadAudio(url: string, messageId: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Download fehlgeschlagen (HTTP ${res.status})`);

  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) throw new AudioTooLargeError(MAX_BYTES);

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength > MAX_BYTES) throw new AudioTooLargeError(MAX_BYTES);

  const filePath = getFileName(messageId);

  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await fs.promises.writeFile(filePath, buffer);

  return filePath;
}
