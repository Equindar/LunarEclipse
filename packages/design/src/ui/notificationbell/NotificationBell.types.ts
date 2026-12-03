export interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  /** Bereits formatierte Zeitangabe, z. B. "vor 5 Min." */
  time: string;
  read?: boolean;
}

export interface NotificationBellArgs {
  items: NotificationItem[];
  title?: string;
  markAllReadLabel?: string;
  closeLabel?: string;
  emptyLabel?: string;
  /** Optionale Datastar-Action, die nach "Alle gelesen" ausgeführt wird, z. B. "@post('/notifications/read-all')" */
  markAllReadAction?: string;
  /** Optionale Datastar-Action pro Item, {id} wird ersetzt, z. B. "@post('/notifications/{id}/read')" */
  markReadAction?: string;
  class?: string;
}
