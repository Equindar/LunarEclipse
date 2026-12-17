import { Events, MessageReaction, PartialMessageReaction, PartialUser, User } from 'discord.js';
import { handleRetryReaction } from '../addons/voice-to-text/retryReactionHandler.js';
import { Event } from '../types/Event.js';
import logger from '../utils/logger.js';

const event: Event<typeof Events.MessageReactionAdd> = {
  name: Events.MessageReactionAdd,
  once: false,
  async execute(
    client,
    reaction: MessageReaction | PartialMessageReaction,
    user: User | PartialUser,
  ): Promise<void> {
    // ignore Bot Reactions
    if (user.bot) return;

    try {
      if (reaction.partial) {
        // If the message this reaction belongs to was removed, the fetching might result in an API error which should be handled
        reaction = await reaction.fetch();
      }
      if (reaction.emoji.name === '💩') {
        logger.debug('💩 reaction detected');
      }

      // Retry der Sprachnachrichten-Analyse
      await handleRetryReaction(reaction, user);
    } catch (error) {
      await client.errorHandler.handle(error, 'Fehler in MessageReactionAdd');
    }
  },
};

export default event;
