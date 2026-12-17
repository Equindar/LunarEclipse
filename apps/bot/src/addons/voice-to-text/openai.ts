import OpenAI from 'openai';
import configuration from '../../config/index.js';

// Ein gemeinsamer Client statt je einer Instanz in transcribe.ts und summarize.ts
export const openai = new OpenAI({
  apiKey: configuration.integrations.openai.key,
});
