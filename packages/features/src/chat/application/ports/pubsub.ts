export type Handler<T> = (payload: T) => void;

export interface PubSub<E extends Record<string, unknown>> {
  publish<K extends keyof E>(topic: K, payload: E[K]): void;
  subscribe<K extends keyof E>(topic: K, handler: Handler<E[K]>): () => void;
}
