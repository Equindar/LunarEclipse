import type { MessageReaction, PartialUser, User } from 'discord.js';
import logger from '../../utils/logger.js';
import { analyzeAndReply, RETRY_EMOJI } from './analyzeAndReply.js';
import { pendingRetries } from './pendingRetries.js';

const log = logger.child({ module: 'VoiceToText' });

/**
 * Wird aus events/messageReactionAdd.ts aufgerufen. Bot-Filter und Partial-Fetch
 * passieren dort bereits. Fehler duerfen nach oben durchgereicht werden, sie landen
 * im try/catch des Events beziehungsweise im Wrapper von registerEvents.
 */
export async function handleRetryReaction(
  reaction: MessageReaction,
  user: User | PartialUser,
): Promise<void> {
  if (reaction.emoji.name !== RETRY_EMOJI) return;

  const pending = pendingRetries.get(reaction.message.id);
  if (!pending) return;
  if (pending.userId !== user.id) return;

  // Sofort entfernen, damit doppelte Klicks keine zweite Analyse starten
  pendingRetries.delete(reaction.message.id);

  const channel = await reaction.client.channels.fetch(pending.channelId);
  if (!channel || !('messages' in channel)) return;

  // Original neu laden: Discord-CDN-URLs sind signiert und laufen ab
  const original = await channel.messages.fetch(pending.messageId);
  const attachment = original.attachments.first();
  if (!attachment) return;

  try {
    await reaction.users.remove(reaction.client.user.id);
  } catch (error) {
    log.debug('Bot-Reaktion konnte nicht entfernt werden', error);
  }

  await analyzeAndReply(original, attachment.url);
}
