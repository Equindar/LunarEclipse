import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export interface GithubIssueMessageEntry {
  channelId: string;
  issueNumber: number;
  /** Zeitpunkt der letzten Aktualisierung (ms seit Epoch), null = noch nie aktualisiert */
  lastUpdated: number | null;
  /** true, solange der Aktualisieren-Button gesperrt ist */
  buttonDisabled: boolean;
}

interface BotCacheData {
  /** Key = Nachrichten-ID (msgId) */
  githubIssueMessages: Record<string, GithubIssueMessageEntry>;
}

const CACHE_FILE = resolve(process.cwd(), 'cache', 'botCache.json');

class BotCache {
  private data: BotCacheData = { githubIssueMessages: {} };
  private writeQueue: Promise<void> = Promise.resolve();

  /** Einmalig beim Start aufrufen, bevor Interaktionen verarbeitet werden. */
  async load(): Promise<void> {
    try {
      const raw = await readFile(CACHE_FILE, 'utf8');
      this.data = { githubIssueMessages: {}, ...JSON.parse(raw) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  getGithubIssueMessage(msgId: string): GithubIssueMessageEntry | undefined {
    return this.data.githubIssueMessages[msgId];
  }

  setGithubIssueMessage(msgId: string, entry: GithubIssueMessageEntry): void {
    this.data.githubIssueMessages[msgId] = entry;
    this.save();
  }

  deleteGithubIssueMessage(msgId: string): void {
    delete this.data.githubIssueMessages[msgId];
    this.save();
  }

  githubIssueMessages(): [string, GithubIssueMessageEntry][] {
    return Object.entries(this.data.githubIssueMessages);
  }

  /** Mutationen sind synchron im Speicher, das Schreiben wird serialisiert und atomar (tmp + rename). */
  private save(): void {
    this.writeQueue = this.writeQueue
      .then(async () => {
        await mkdir(dirname(CACHE_FILE), { recursive: true });
        const tmpFile = `${CACHE_FILE}.tmp`;
        await writeFile(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
        await rename(tmpFile, CACHE_FILE);
      })
      .catch((error) => console.error('[BotCache] Speichern fehlgeschlagen:', error));
  }
}

export const botCache = new BotCache();
