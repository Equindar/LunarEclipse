import { ChatEvents } from "@lunareclipse/features/chat";
import { describe, expect, it, vi } from "vitest";
import { InMemoryPubSub } from "./pubsub";

describe("InMemoryPubSub", () => {
  it("liefert das Payload an Subscriber des Topics", () => {
    const bus = new InMemoryPubSub<ChatEvents>();
    const handler = vi.fn<(p: ChatEvents["user.joined"]) => void>();
    bus.subscribe("user.joined", handler);

    bus.publish("user.joined", { user: "Anna" });

    expect(handler).toHaveBeenCalledExactlyOnceWith({ user: "Anna" });
  });

  it("ruft keine Subscriber anderer Topics auf", () => {
    const bus = new InMemoryPubSub<ChatEvents>();
    const handler = vi.fn();
    bus.subscribe("message.posted", handler);

    bus.publish("user.joined", { user: "Anna" });

    expect(handler).not.toHaveBeenCalled();
  });

  it("beliefert mehrere Subscriber desselben Topics", () => {
    const bus = new InMemoryPubSub<ChatEvents>();
    const a = vi.fn();
    const b = vi.fn();
    bus.subscribe("user.joined", a);
    bus.subscribe("user.joined", b);

    bus.publish("user.joined", { user: "Anna" });

    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("stoppt die Zustellung nach unsubscribe", () => {
    const bus = new InMemoryPubSub<ChatEvents>();
    const handler = vi.fn();
    const off = bus.subscribe("user.joined", handler);

    off();
    bus.publish("user.joined", { user: "Anna" });

    expect(handler).not.toHaveBeenCalled();
  });

  it("wirft nicht, wenn es keine Subscriber gibt", () => {
    const bus = new InMemoryPubSub<ChatEvents>();
    expect(() => bus.publish("user.joined", { user: "Anna" })).not.toThrow();
  });

  it("erzwingt typisierte Payloads (prueft tsc, nicht die Laufzeit)", () => {
    const bus = new InMemoryPubSub<ChatEvents>();

    // @ts-expect-error falsches Payload fuer dieses Topic
    bus.publish("user.joined", { text: "hallo" });
    // @ts-expect-error unbekanntes Topic
    bus.publish("unknown.topic", {});
  });
});
