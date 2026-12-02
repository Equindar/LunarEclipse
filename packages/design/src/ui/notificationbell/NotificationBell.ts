import { cn } from '../../utils/cn';
import { escapeHtml } from '../../utils/escapeHtml';
import { renderIcon } from '../../utils/renderIcon';
import {
    badgeText,
    close,
    closeOnEscape,
    hasUnread,
    isRead,
    isUnread,
    markAllRead,
    markItemRead,
    notificationSignals,
    toggleOpen
} from './NotificationBell.expressions';
import type { NotificationBellArgs, NotificationItem } from './NotificationBell.types';

export const notificationBellTw = {
  root: 'relative inline-block',
  trigger:
    'relative inline-flex size-9 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  badge:
    'absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium leading-none text-white',
  popover: 'absolute right-0 top-full z-50 mt-2 w-96 max-w-[calc(100vw-2rem)]',
  card: 'overflow-hidden rounded-xl border bg-card text-card-foreground shadow-lg',
  header: 'flex items-center justify-between border-b px-4 py-3',
  title: 'text-sm font-semibold',
  iconButton:
    'inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  list: 'max-h-80 divide-y overflow-y-auto',
  item: 'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent',
  dot: 'mt-1.5 size-2 shrink-0 rounded-full bg-primary',
  itemTitle: 'text-sm font-medium',
  itemDescription: 'text-sm text-muted-foreground',
  itemTime: 'mt-1 text-xs text-muted-foreground',
  empty: 'px-4 py-8 text-center text-sm text-muted-foreground',
  footer: 'flex justify-end border-t px-4 py-3',
  footerButton:
    'inline-flex h-8 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50',
};

const attr = (name: string, value: string): string => `${name}="${escapeHtml(value)}"`;

function renderItem(item: NotificationItem, markReadAction?: string): string {
  return `<li>
  <button type="button" class="${notificationBellTw.item}"
    ${attr('data-on:click', markItemRead(item.id, markReadAction))}
    ${attr('data-class', `{'opacity-60': ${isRead(item.id)}}`)}>
    <span class="${notificationBellTw.dot}" aria-hidden="true"
      ${attr('data-class', `{'invisible': ${isRead(item.id)}}`)}></span>
    <span class="min-w-0 flex-1">
      <span class="${notificationBellTw.itemTitle} block">${escapeHtml(item.title)}</span>
      ${
        item.description
          ? `<span class="${notificationBellTw.itemDescription} block">${escapeHtml(item.description)}</span>`
          : ''
      }
      <span class="${notificationBellTw.itemTime} block">${escapeHtml(item.time)}</span>
    </span>
    <span class="sr-only" ${attr('data-show', isUnread(item.id))}>Ungelesen</span>
  </button>
</li>`;
}

export function NotificationBell(args: NotificationBellArgs): string {
  const {
    items,
    title = 'Benachrichtigungen',
    markAllReadLabel = 'Alle gelesen',
    closeLabel = 'Schließen',
    emptyLabel = 'Keine Benachrichtigungen',
    markAllReadAction,
    markReadAction,
    class: className,
  } = args;

  const initialUnread = items.filter((item) => !item.read).length;

  return `<div class="${cn(notificationBellTw.root, className)}"
  ${attr('data-signals', notificationSignals(items))}
  ${attr('data-on:click__outside', close)}
  ${attr('data-on:keydown__window', closeOnEscape)}>
  <button type="button" class="${notificationBellTw.trigger}"
    aria-label="${escapeHtml(title)}" aria-haspopup="dialog"
    ${attr('data-attr:aria-expanded', '$notifications.open')}
    ${attr('data-on:click', toggleOpen)}>
    ${renderIcon('bell', { class: 'size-5' })}
    <span class="${notificationBellTw.badge}"
      ${initialUnread === 0 ? 'style="display:none"' : ''}
      ${attr('data-show', hasUnread)}
      ${attr('data-text', badgeText)}>${initialUnread > 9 ? '9+' : initialUnread}</span>
  </button>
  <div class="${notificationBellTw.popover}" role="dialog" aria-label="${escapeHtml(title)}"
    style="display:none" ${attr('data-show', '$notifications.open')}>
    <div class="${notificationBellTw.card}">
      <div class="${notificationBellTw.header}">
        <h2 class="${notificationBellTw.title}">${escapeHtml(title)}</h2>
        <button type="button" class="${notificationBellTw.iconButton}"
          aria-label="${escapeHtml(closeLabel)}" ${attr('data-on:click', close)}>
          ${renderIcon('x', { class: 'size-4' })}
        </button>
      </div>
      ${
        items.length === 0
          ? `<p class="${notificationBellTw.empty}">${escapeHtml(emptyLabel)}</p>`
          : `<ul class="${notificationBellTw.list}">${items
              .map((item) => renderItem(item, markReadAction))
              .join('')}</ul>`
      }
      <div class="${notificationBellTw.footer}">
        <button type="button" class="${notificationBellTw.footerButton}"
          ${initialUnread === 0 ? 'disabled' : ''}
          ${attr('data-attr:disabled', `!(${hasUnread})`)}
          ${attr('data-on:click', markAllRead(markAllReadAction))}>
          ${escapeHtml(markAllReadLabel)}
        </button>
      </div>
    </div>
  </div>
</div>`;
}
