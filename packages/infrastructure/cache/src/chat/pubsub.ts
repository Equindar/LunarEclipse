import { Handler, PubSub, RoomId } from "@lunareclipse/features/chat";

export class InMemoryPubSub<E extends Record<string, unknown>> implements PubSub<E> {
  private rooms = new Map<RoomId, { [K in keyof E]?: Set<Handler<E[K]>> }>();

  publish<K extends keyof E>(room: RoomId, topic: K, payload: E[K]): void {
    this.rooms.get(room)?.[topic]?.forEach((h) => h(payload));
  }

  subscribe<K extends keyof E>(room: RoomId, topic: K, handler: Handler<E[K]>): () => void {
    const handlers = this.rooms.get(room) ?? {};
    this.rooms.set(room, handlers);
    (handlers[topic] ??= new Set()).add(handler);

    return () => {
      const set = handlers[topic];
      set?.delete(handler);
      if (set?.size === 0) delete handlers[topic];
      // Leere Raeume entfernen, sonst wachsen DM-Raeume unbegrenzt
      if (this.rooms.get(room) === handlers && Object.keys(handlers).length === 0) {
        this.rooms.delete(room);
      }
    };
  }
}
