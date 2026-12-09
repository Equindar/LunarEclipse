import type { Message } from 'discord.js';
import { AudioTooLargeError, EmptyTranscriptError, isRateLimitError } from './errors.js';
import { pendingRetries } from './pendingRetries.js';
import { processAudio } from './processAudio.js';

// Discord-Reaktionen brauchen ein Emoji; als Konstante an einer Stelle gehalten
export const RETRY_EMOJI = '🔄';

const DISCORD_LIMIT = 1900;

function chunk(text: string): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += DISCORD_LIMIT) {
    parts.push(text.slice(i, i + DISCORD_LIMIT));
  }
  return parts;
}

export async function analyzeAndReply(message: Message, audioUrl: string): Promise<void> {
  try {
    const result = await processAudio(audioUrl, message.id);

    for (const part of chunk(`**Zusammenfassung:**\n\n${result}`)) {
      await message.reply(part);
    }
  } catch (err) {
    if (isRateLimitError(err)) {
      const reply = await message.reply(
        `Rate-Limit erreicht.\nReagiere mit ${RETRY_EMOJI}, um die Analyse erneut zu starten.`,
      );
      await reply.react(RETRY_EMOJI);

      pendingRetries.set(reply.id, {
        channelId: message.channelId,
        messageId: message.id,
        userId: message.author.id,
      });
      return;
    }

    if (err instanceof AudioTooLargeError) {
      await message.reply('Die Sprachnachricht ist zu gross (maximal 25 MB).');
      return;
    }

    if (err instanceof EmptyTranscriptError) {
      await message.reply('In der Sprachnachricht wurde keine Sprache erkannt.');
      return;
    }

    // Unerwartete Fehler laufen ueber den zentralen ErrorHandler (Logging und Notifier)
    await message.client.errorHandler.handle(err, `Sprachnachricht ${message.id}: `);
    await message.reply('Fehler bei der Verarbeitung.');
  }
}
