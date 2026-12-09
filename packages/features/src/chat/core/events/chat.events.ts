export type ChatEvents = {
  "message.posted": { id: string; user: string; text: string; at: number };
  "user.joined": { user: string };
};
