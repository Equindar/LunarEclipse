import {
    ButtonInteraction,
    Client,
    DiscordAPIError,
    MessageFlags,
    RESTJSONErrorCodes,
} from 'discord.js';
import { botCache } from './botCache.js';
import {
    buildIssueContainer,
    fetchGithubIssue,
    REFRESH_COOLDOWN_MS,
    refreshCustomId,
} from './githubIssueMessage.js';
import { scheduleAt } from './scheduleAt.js';

/** Plant das Entsperren des Buttons zum Ablauf des Cooldowns. */
function scheduleEnable(client: Client, msgId: string): void {
  const entry = botCache.getGithubIssueMessage(msgId);
  if (!entry || entry.lastUpdated === null) return;
  scheduleAt(msgId, entry.lastUpdated + REFRESH_COOLDOWN_MS, () =>
    enableRefreshButton(client, msgId),
  );
}

/** Setzt disabled auf allen Komponenten mit passender custom_id (rekursiv im Nachrichten-JSON). */
function setButtonDisabled(node: unknown, customId: string, disabled: boolean): void {
  if (typeof node !== 'object' || node === null) return;
  const obj = node as { custom_id?: string; disabled?: boolean; components?: unknown[] };
  if (obj.custom_id === customId) obj.disabled = disabled;
  obj.components?.forEach((child) => setButtonDisabled(child, customId, disabled));
}

/** Entsperrt den Button, ohne den restlichen Inhalt anzufassen (kein GitHub-Call nötig). */
export async function enableRefreshButton(client: Client, msgId: string): Promise<void> {
  const entry = botCache.getGithubIssueMessage(msgId);
  if (!entry) return;

  try {
    const channel = await client.channels.fetch(entry.channelId);
    if (!channel?.isTextBased()) throw new Error(`Channel ${entry.channelId} nicht textbasiert.`);

    const message = await channel.messages.fetch(msgId);
    const components = message.components.map((component) => component.toJSON());
    components.forEach((component) =>
      setButtonDisabled(component, refreshCustomId(entry.issueNumber), false),
    );

    await message.edit({ flags: MessageFlags.IsComponentsV2, components });
    botCache.setGithubIssueMessage(msgId, { ...entry, buttonDisabled: false });
  } catch (error) {
    // Nachricht wurde gelöscht -> Eintrag aufräumen
    if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) {
      botCache.deleteGithubIssueMessage(msgId);
      return;
    }
    await client.errorHandler.handle(error, 'github-refresh-enable');
  }
}

/** Beim Bot-Start aufrufen (nach botCache.load()): plant alle noch offenen Cooldowns neu. */
export function restoreRefreshSchedules(client: Client): void {
  for (const [msgId, entry] of botCache.githubIssueMessages()) {
    if (entry.buttonDisabled) scheduleEnable(client, msgId);
  }
}

export async function handleGithubRefreshButton(interaction: ButtonInteraction): Promise<void> {
  const msgId = interaction.message.id;
  const entry = botCache.getGithubIssueMessage(msgId);

  if (!entry) {
    await interaction.reply({
      content: 'Zu dieser Nachricht sind keine Daten hinterlegt.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // Cooldown serverseitig prüfen - der disabled-Status am Button ist nicht vertrauenswürdig
  const now = Date.now();
  if (entry.lastUpdated !== null && now - entry.lastUpdated < REFRESH_COOLDOWN_MS) {
    const readyAt = Math.floor((entry.lastUpdated + REFRESH_COOLDOWN_MS) / 1000);
    await interaction.reply({
      content: `Bereits aktualisiert. Nächste Aktualisierung möglich <t:${readyAt}:R>.`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // Cooldown sofort reservieren (synchron vor jedem await), damit zwei gleichzeitige Klicks nicht beide durchkommen
  botCache.setGithubIssueMessage(msgId, { ...entry, lastUpdated: now, buttonDisabled: true });

  try {
    await interaction.deferUpdate();
    const issue = await fetchGithubIssue(entry.issueNumber);
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [buildIssueContainer(issue, true)],
    });
    scheduleEnable(interaction.client, msgId);
  } catch (error) {
    // Rollback, damit ein Fehler keinen 12h-Cooldown auslöst
    botCache.setGithubIssueMessage(msgId, entry);
    await interaction.client.errorHandler.handle(error, 'github-refresh');
    await interaction
      .followUp({ content: 'Aktualisierung fehlgeschlagen.', flags: MessageFlags.Ephemeral })
      .catch(() => undefined);
  }
}
