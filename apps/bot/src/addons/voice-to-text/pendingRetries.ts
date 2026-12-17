const TTL_MS = 30 * 60 * 1000;

export interface PendingRetry {
  channelId: string;
  /** ID der urspruenglichen Nachricht mit der Sprachnachricht */
  messageId: string;
  /** Nur dieser User darf den Retry ausloesen */
  userId: string;
  expiresAt: number;
}

const store = new Map<string, PendingRetry>();

function purgeExpired() {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
}

export const pendingRetries = {
  /** key = ID der Bot-Antwort, an der die Reaktion haengt */
  set(replyId: string, entry: Omit<PendingRetry, 'expiresAt'>) {
    purgeExpired();
    store.set(replyId, { ...entry, expiresAt: Date.now() + TTL_MS });
  },

  get(replyId: string): PendingRetry | undefined {
    const entry = store.get(replyId);
    if (entry && entry.expiresAt <= Date.now()) {
      store.delete(replyId);
      return undefined;
    }
    return entry;
  },

  delete(replyId: string) {
    store.delete(replyId);
  },
};
