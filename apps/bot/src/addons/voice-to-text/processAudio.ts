import fs from 'node:fs';
import { downloadAudio } from './downloadAudio.js';
import { EmptyTranscriptError } from './errors.js';
import { summarize } from './summarize.js';
import { transcribe } from './transcribe.js';

export async function processAudio(url: string, messageId: string): Promise<string> {
  // Pfad kommt aus downloadAudio und ist pro Nachricht eindeutig (kein gemeinsames temp.ogg mehr)
  const filePath = await downloadAudio(url, messageId);

  try {
    const transcript = await transcribe(filePath);
    if (!transcript.trim()) throw new EmptyTranscriptError();

    return await summarize(transcript);
  } finally {
    await fs.promises.rm(filePath, { force: true });
  }
}
