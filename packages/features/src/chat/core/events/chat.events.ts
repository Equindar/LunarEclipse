export type ChatEvents = {
  "message.posted": { id: string; userId: string; user: string; text: string; at: number };
  "user.joined": { user: string };
  "user.typing": { userId: string; user: string };
};
