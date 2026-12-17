import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MediaGalleryBuilder,
    SectionBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    TextDisplayBuilder,
} from 'discord.js';
import formatDateTime from './formatDateTime.js';

export const GITHUB_REFRESH_PREFIX = 'github-issue-refresh';
export const REFRESH_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export const refreshCustomId = (issueNumber: number): string =>
  `${GITHUB_REFRESH_PREFIX}:${issueNumber}`;

export interface GithubIssue {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  comments: number;
  assignee: { login: string } | null;
  sub_issues_summary: { total: number; completed: number; percent_completed: number };
  milestone: {
    title: string;
    description: string | null;
    html_url: string;
    due_on: string | null;
    open_issues: number;
    closed_issues: number;
  } | null;
}

export async function fetchGithubIssue(issueNumber: number): Promise<GithubIssue> {
  const response = await fetch(
    `https://api.github.com/repos/Equindar/LunarEclipse/issues/${issueNumber}`,
    { headers: { Authorization: `Bearer ${process.env.GITHUB_PAT}` } },
  );
  if (!response.ok) throw new Error('Keine Daten von GitHub erhalten.');
  return (await response.json()) as GithubIssue;
}

export function buildIssueContainer(content: GithubIssue, refreshDisabled: boolean): ContainerBuilder {
  const body = content.body ?? '';
  const urls = [...body.matchAll(/src\s*=\s*"([^"]+)"/g)];
  const images = urls.map((item) => ({ media: { url: item[1] } }));
  const clearedContentBody = body.replace(/<img[^>]*src\s*=\s*['"][^'"]+['"][^>]*>/g, '');

  let subIssues: string | null = null;
  if (content.sub_issues_summary.total != 0)
    subIssues = `Teil-Aufgabe(n): ${content.sub_issues_summary.completed} / ${content.sub_issues_summary.total} (${content.sub_issues_summary.percent_completed}%)`;
  const assignee = content.assignee ? content.assignee.login : null;

  const containerComponent = new ContainerBuilder();
  containerComponent.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          [
            `# ${content.title}`,
            `-# __angelegt:__ ${formatDateTime(content.created_at)}            __abgeschlossen:__ ${formatDateTime(content.closed_at ?? '')}`,
          ].join('\n'),
        ),
      )
      .setButtonAccessory(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel(`GitHub Issue: #${content.number}`)
          .setURL(content.html_url),
      ),
  );
  containerComponent.addSeparatorComponents(
    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small),
  );
  containerComponent.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      [
        clearedContentBody.trim(),
        `### Details`,
        `__Bearbeiter:__ ${assignee ?? '---'}            Kommentare: ${content.comments}            ${subIssues ?? ''}`,
      ].join('\n'),
    ),
  );
  if (content.milestone) {
    containerComponent.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small),
    );
    const totalIssues = content.milestone.open_issues + content.milestone.closed_issues;
    containerComponent.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            [
              `### ${content.milestone.title}`,
              `${content.milestone.description ?? ''}`,
              `-# __Deadline:__ ${content.milestone.due_on ? formatDateTime(content.milestone.due_on) : 'noch nicht definiert'}            __abgeschlossen:__ ${content.milestone.closed_issues} / ${totalIssues} Ticket(s)`,
            ].join('\n'),
          ),
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel(`Meilenstein`)
            .setURL(content.milestone.html_url),
        ),
    );
  }
  if (images.length > 0) {
    containerComponent.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large),
    );
    containerComponent.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(images));
  }
  if (content.created_at != content.updated_at) {
    containerComponent.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small),
    );
    containerComponent.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# __Zuletzt geändert:__ ${formatDateTime(content.updated_at)}`,
      ),
    );
  }

  // Aktualisieren-Button am Ende
  containerComponent.addSeparatorComponents(
    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small),
  );
  containerComponent.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(refreshCustomId(content.number))
        .setStyle(ButtonStyle.Secondary)
        .setLabel('Aktualisieren')
        .setDisabled(refreshDisabled),
    ),
  );

  return containerComponent;
}
