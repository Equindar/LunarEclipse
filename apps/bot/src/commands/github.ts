import {
    ChannelType,
    InteractionContextType,
    MessageFlags,
    PermissionFlagsBits,
    SlashCommandBuilder,
    TextChannel,
} from 'discord.js';
import { Command } from '../types/Command.js';
import { botCache } from '../utils/botCache.js';
import { buildIssueContainer, fetchGithubIssue } from '../utils/githubIssueMessage.js';
import { isServerOwner } from '../utils/isServerOwner.js';

let command: Command = {
  scope: ['627529082246135808'],
  data: new SlashCommandBuilder()
    .setName('github')
    .setDescription('Führt Github Funktionen aus')
    .setContexts(InteractionContextType.Guild)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('issue')
        .setDescription('Github Issue als formatierte Nachricht senden')
        .addNumberOption((option) =>
          option.setName('id').setDescription('Nummer des Issues').setMinValue(0).setRequired(true),
        )
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Post, in den die Nachricht gesendet wird')
            .addChannelTypes([ChannelType.PublicThread, ChannelType.GuildText])
            .setRequired(true),
        ),
    ),

  async execute(interaction) {
    try {
      const channel = interaction.options.getChannel('channel', true) as TextChannel;
      const issueNumber = interaction.options.getNumber('id', true);

      if (!channel.isSendable())
        throw new Error(`Im Channel [ID: ${channel}] kann nicht gesendet werden.`);

      const issue = await fetchGithubIssue(issueNumber);

      const message = await channel.send({
        flags: MessageFlags.IsComponentsV2,
        components: [buildIssueContainer(issue, false)],
      });
      await message.pin();

      // Button ist initial aktiv (lastUpdated = null)
      botCache.setGithubIssueMessage(message.id, {
        channelId: channel.id,
        issueNumber: issue.number,
        lastUpdated: null,
        buttonDisabled: false,
      });

      await interaction.reply({ content: 'Erfolgreich ausgeführt', flags: MessageFlags.Ephemeral });
    } catch (error) {
      await interaction.reply({
        content: 'Embbed konnte nicht versendet werden',
        flags: MessageFlags.Ephemeral,
      });
      await interaction.client.errorHandler.handle(error, this.data.name);
    }
  },
};

// Mit Decorator wrappen
command = isServerOwner(command);

export default command;
