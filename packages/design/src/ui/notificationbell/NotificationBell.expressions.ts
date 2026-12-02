import type { NotificationItem } from './NotificationBell.types';

const ROOT = '$notifications';

export const notificationSignals = (items: NotificationItem[]): string =>
  JSON.stringify({
    notifications: {
      open: false,
      read: Object.fromEntries(items.map((item) => [item.id, item.read ?? false])),
    },
  });

export const unreadCount = `Object.values(${ROOT}.read).filter((r) => !r).length`;

export const badgeText = `(${unreadCount}) > 9 ? '9+' : (${unreadCount})`;

export const hasUnread = `(${unreadCount}) > 0`;

export const toggleOpen = `${ROOT}.open = !${ROOT}.open`;

export const close = `${ROOT}.open = false`;

export const closeOnEscape = `evt.key === 'Escape' && (${close})`;

const readKey = (id: string): string => `${ROOT}.read[${JSON.stringify(id)}]`;

export const isRead = (id: string): string => readKey(id);

export const isUnread = (id: string): string => `!${readKey(id)}`;

export const markItemRead = (id: string, action?: string): string =>
  [`${readKey(id)} = true`, action?.replace('{id}', id)].filter(Boolean).join('; ');

export const markAllRead = (action?: string): string =>
  [
    `${ROOT}.read = Object.fromEntries(Object.keys(${ROOT}.read).map((k) => [k, true]))`,
    action,
  ]
    .filter(Boolean)
    .join('; ');
