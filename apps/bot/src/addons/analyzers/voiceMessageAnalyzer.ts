import { MessageAnalyzer } from '../../types/MessageAnalyzer.js';
import logger from '../../utils/logger.js';
import { analyzeAndReply } from '../voice-to-text/analyzeAndReply.js';

export const voiceMessageAnalyzer: MessageAnalyzer = {
  name: 'voiceMessageAnalyzer',
  async analyze(message) {
    if (message.author.bot) return;

    const attachment = message.attachments.first();
    if (!attachment) return;
    if (!attachment.contentType?.startsWith('audio')) return;

    logger.debug(
      `Sprachnachricht "${attachment.id}" erkannt in Server "${message.guild?.name}" (${message.guildId}) von User ${message.author.tag}`,
    );

    await analyzeAndReply(message, attachment.url);
  },
};
