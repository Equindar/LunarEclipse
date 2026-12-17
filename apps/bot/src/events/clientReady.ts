import { Client, Events } from 'discord.js';
import { Event } from '../types/Event.js';
import { botCache } from '../utils/botCache.js';
import { restoreRefreshSchedules } from '../utils/githubRefreshButton.js';
import logger from '../utils/logger.js';
import { startServerStatusWatcher } from '../utils/serverStatusWatcher.js';

const event: Event<typeof Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(client: Client) {
    logger.info(`Client '${client.user?.tag}' eingeloggt.`);

    await botCache.load();
    restoreRefreshSchedules(client);

    logger.debug('Client-Cache (Server):');
    client.guilds.cache.forEach((guild) => {
      logger.debug(`- ${guild.name} (ID: ${guild.id})`);
    });

    startServerStatusWatcher(client);
  },
};

export default event;
