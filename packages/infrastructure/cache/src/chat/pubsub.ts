import { Handler, PubSub } from "@lunareclipse/features/chat";

export class InMemoryPubSub<E extends Record<string, unknown>> implements PubSub<E> {
  private handlers: { [K in keyof E]?: Set<Handler<E[K]>> } = {};

  publish<K extends keyof E>(topic: K, payload: E[K]): void {
    this.handlers[topic]?.forEach((h) => h(payload));
  }

  subscribe<K extends keyof E>(topic: K, handler: Handler<E[K]>): () => void {
    (this.handlers[topic] ??= new Set()).add(handler);
    return () => this.handlers[topic]?.delete(handler);
  }
}
