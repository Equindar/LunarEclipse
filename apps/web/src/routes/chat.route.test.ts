import { InMemoryPubSub } from "@lunareclipse/cache";
import { ChatEvents, PubSub } from "@lunareclipse/features/chat";
import { describe, expect, it, vi } from "vitest";
import { chatRoutes } from "./chat.route";

// Dekoriert den echten Bus und zaehlt aktive Subscriptions
const createCountingBus = () => {
  const inner = new InMemoryPubSub<ChatEvents>();
  let active = 0;
  const bus: PubSub<ChatEvents> = {
    publish: (topic, payload) => inner.publish(topic, payload),
    subscribe: (topic, handler) => {
      active++;
      const off = inner.subscribe(topic, handler);
      return () => {
        active--;
        off();
      };
    },
  };
  return { bus, active: () => active };
};

const readUntil = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  needle: string,
) => {
  const decoder = new TextDecoder();
  let buffer = "";
  while (!buffer.includes(needle)) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
  }
  return buffer;
};

const post = (app: ReturnType<typeof chatRoutes>, body: unknown) =>
  app.request("/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("chatRoutes", () => {
  describe("GET /", () => {
    it("liefert die Chat-Seite als HTML", async () => {
      const app = chatRoutes(new InMemoryPubSub<ChatEvents>());

      const res = await app.request("/");

      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/html");
      expect(await res.text()).toContain("data-signals");
    });
  });

  describe("POST /send", () => {
    it("publiziert message.posted und antwortet mit 204", async () => {
      const bus = new InMemoryPubSub<ChatEvents>();
      const publish = vi.spyOn(bus, "publish");

      const res = await post(chatRoutes(bus), { user: " Anna ", message: " Hallo " });

      expect(res.status).toBe(204);
      expect(publish).toHaveBeenCalledWith(
        "message.posted",
        expect.objectContaining({ user: "Anna", text: "Hallo" }),
      );
    });

    it("nutzt 'Gast', wenn kein Name gesetzt ist", async () => {
      const bus = new InMemoryPubSub<ChatEvents>();
      const publish = vi.spyOn(bus, "publish");

      await post(chatRoutes(bus), { user: "  ", message: "Hallo" });

      expect(publish).toHaveBeenCalledWith(
        "message.posted",
        expect.objectContaining({ user: "Gast" }),
      );
    });

    it.each([
      ["leerer Nachricht", { user: "Anna", message: "   " }],
      ["fehlender Nachricht", { user: "Anna" }],
      ["zu langer Nachricht", { user: "Anna", message: "a".repeat(501) }],
      ["zu langem Namen", { user: "x".repeat(33), message: "Hallo" }],
      ["falschem Typ", { message: 123 }],
    ])("antwortet bei %s mit 400 und publiziert nichts", async (_label, body) => {
      const bus = new InMemoryPubSub<ChatEvents>();
      const publish = vi.spyOn(bus, "publish");

      const res = await post(chatRoutes(bus), body);

      expect(res.status).toBe(400);
      expect(publish).not.toHaveBeenCalled();
    });

    it("liefert Feldfehler im Response-Body", async () => {
      const res = await post(chatRoutes(new InMemoryPubSub<ChatEvents>()), { user: "Anna" });

      expect(await res.json()).toEqual({ errors: { message: expect.any(Array) } });
    });

    it("antwortet bei kaputtem JSON mit 400 statt 500", async () => {
      const bus = new InMemoryPubSub<ChatEvents>();
      const publish = vi.spyOn(bus, "publish");

      const res = await chatRoutes(bus).request("/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{kaputt",
      });

      expect(res.status).toBe(400);
      expect(publish).not.toHaveBeenCalled();
    });
  });

  describe("GET /stream", () => {
    it("sendet publizierte Nachrichten als datastar-patch-elements", async () => {
      const { bus, active } = createCountingBus();
      const app = chatRoutes(bus);

      const res = await app.request("/stream");
      expect(res.headers.get("content-type")).toContain("text/event-stream");
      const reader = res.body!.getReader();

      // Die Subscriber werden erst im Stream-Callback registriert
      await vi.waitFor(() => expect(active()).toBe(2));

      bus.publish("message.posted", {
        id: "42",
        user: "Anna",
        text: "<b>Hallo</b>",
        at: 0,
      });

      const output = await readUntil(reader, "Hallo");
      expect(output).toContain("event: datastar-patch-elements");
      expect(output).toContain("data: mode append");
      expect(output).toContain("data: selector #messages");
      expect(output).toContain('id="m-42"');
      expect(output).toContain("&#60;b&#62;Hallo"); // escaped

      await reader.cancel();
    });

    it("sendet Beitrittsmeldungen", async () => {
      const { bus, active } = createCountingBus();
      const res = await chatRoutes(bus).request("/stream");
      const reader = res.body!.getReader();
      await vi.waitFor(() => expect(active()).toBe(2));

      bus.publish("user.joined", { user: "Berta" });

      expect(await readUntil(reader, "beigetreten")).toContain("Berta ist beigetreten");
      await reader.cancel();
    });

    it("meldet Subscriber ab, wenn der Client die Verbindung trennt", async () => {
      const { bus, active } = createCountingBus();
      const res = await chatRoutes(bus).request("/stream");
      const reader = res.body!.getReader();
      await vi.waitFor(() => expect(active()).toBe(2));

      await reader.cancel();

      await vi.waitFor(() => expect(active()).toBe(0));
    });
  });
});
