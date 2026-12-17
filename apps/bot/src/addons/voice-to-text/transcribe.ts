import fs from 'node:fs';
import configuration from '../../config/index.js';
import { openai } from './openai.js';

export async function transcribe(filePath: string): Promise<string> {
  const response = await openai.audio.transcriptions.create({
    file: fs.createReadStream(filePath),
    model: configuration.integrations.openai.model,
  });

  return response.text;
}
