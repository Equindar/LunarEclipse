import {
    ChannelType,
    ContainerBuilder,
    InteractionContextType,
    MediaGalleryBuilder,
    MessageFlags,
    PermissionFlagsBits,
    SectionBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SlashCommandBuilder,
    TextChannel,
    TextDisplayBuilder,
    ThumbnailBuilder,
} from 'discord.js';
import { Command } from '../types/Command.js';
import { isServerOwner } from '../utils/isServerOwner.js';

let command: Command = {
  scope: ['627529082246135808'],
  data: new SlashCommandBuilder()
    .setName('news')
    .setDescription('Führt Github Funktionen aus')
    .setContexts(InteractionContextType.Guild)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('new')
        .setDescription('Neuigkeit als formatierte Nachricht senden')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Nachrichten-Ziel Kanal')
            .addChannelTypes([ChannelType.GuildAnnouncement, ChannelType.GuildText])
            .setRequired(true),
        ),
    ),

  async execute(interaction) {
    try {
      const channel = interaction.options.getChannel('channel') as TextChannel;

      if (!channel.isSendable())
        throw new Error(`Im Channel [ID: ${channel}] kann nicht gesendet werden.`);

      // DisplayComponent - Setup
      const containerComponent = new ContainerBuilder();
      const thumbNail = new ThumbnailBuilder({
        media: {
          url: 'https://images.pexels.com/photos/235970/pexels-photo-235970.jpeg',
        },
      });
      // .setAccentColor(0xff0000);
      containerComponent.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              [
                `# Adventszeitwünsche 2026`,
                `Die Adventszeit ist bereits in vollem Gange und Weihnachten rückt langsam näher. Auch wenn das Wetter momentan noch nicht so recht zur Jahreszeit passen möchte, hoffe ich, dass ihr die Gelegenheit findet, ein wenig zur Ruhe zu kommen und die Vorweihnachtszeit zu genießen.

*Ich werde abends wieder häufiger im Voice-Kanal „Getuschel“ anzutreffen sein. Schaut gerne vorbei, wenn ihr Lust habt oder einfach etwas quatschen möchtet. Falls ihr Fragen habt, bin ich natürlich auch gerne für euch da.*

Ich wünsche euch eine schöne und besinnliche Adventszeit, möglichst wenig Stress bei den letzten Weihnachtsvorbereitungen und natürlich viel Gesundheit. Genießt die Zeit mit euren Lieben und lasst es euch gut gehen!`,
                `-# ~Equindar`,
              ].join('\n'),
            ),
          )
          .setThumbnailAccessory(thumbNail),
      );
      containerComponent.addSeparatorComponents(
        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large),
      );
      containerComponent.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({
          media: {
            url: 'https://img.magnific.com/fotos-kostenlos/weihnachtshintergrund-mit-dekorativem-tannenbaum-auf-verschwommenem-hintergrund-mit-bokeh_169016-25802.jpg',
          },
        }),
      );

      // DisplayComponent - Send
      const message = await channel!.send({
        flags: MessageFlags.IsComponentsV2,
        components: [containerComponent],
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
