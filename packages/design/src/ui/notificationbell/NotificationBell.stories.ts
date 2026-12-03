import type { Meta, StoryObj } from '@storybook/html-vite';
import { NotificationBell } from './NotificationBell';
import type { NotificationBellArgs } from './NotificationBell.types';

const items: NotificationBellArgs['items'] = [
  { id: 'n1', title: 'Neuer Kommentar', description: 'Anna hat deinen Beitrag kommentiert.', time: 'vor 5 Min.' },
  { id: 'n2', title: 'Deployment erfolgreich', description: 'apps/web wurde ausgeliefert.', time: 'vor 1 Std.' },
  { id: 'n3', title: 'Einladung', description: 'Du wurdest zum Projekt LunarEclipse eingeladen.', time: 'gestern' },
  { id: 'n4', title: 'Wartungsfenster', description: 'Samstag 02:00 bis 03:00 Uhr.', time: 'vor 2 Tagen', read: true },
];

const meta = {
  title: 'UI-Library/NotificationBell',
  render: (args) => `<div class="flex justify-end p-4">${NotificationBell(args)}</div>`,
  args: { items },
} satisfies Meta<NotificationBellArgs>;

export default meta;
type Story = StoryObj<NotificationBellArgs>;

export const Default: Story = {};

export const AlleGelesen: Story = {
  args: { items: items.map((item) => ({ ...item, read: true })) },
};

export const MehrAlsNeun: Story = {
  args: {
    items: Array.from({ length: 12 }, (_, i) => ({
      id: `n${i}`,
      title: `Benachrichtigung ${i + 1}`,
      time: 'vor 1 Std.',
    })),
  },
};

export const Leer: Story = { args: { items: [] } };
