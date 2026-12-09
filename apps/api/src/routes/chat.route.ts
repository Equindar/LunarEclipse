import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { PubSub } from "../application/pubsub.port";
import type { ChatEvents } from "../domain/chat.events";
import { renderChatPage, renderJoin, renderMessage } from "./chat.view";

export const chatRoutes = (bus: PubSub<ChatEvents>) => {
  const app = new Hono();

  app.get("/", (c) => c.html(renderChatPage()));

  app.get("/stream", (c) =>
    streamSSE(c, async (stream) => {
      // Schreibvorgaenge serialisieren, damit die Reihenfolge stimmt
      let chain: Promise<unknown> = Promise.resolve();
      const append = (html: string) => {
        chain = chain.then(() =>
          stream.writeSSE({
            event: "datastar-patch-elements",
            data: `mode append\nselector #messages\nelements ${html}`,
          }),
        );
      };

      const offMsg = bus.subscribe("message.posted", (m) => append(renderMessage(m)));
      const offJoin = bus.subscribe("user.joined", (e) => append(renderJoin(e)));
      stream.onAbort(() => { offMsg(); offJoin(); });

      while (!stream.aborted) {
        await stream.sleep(15_000);
        await stream.writeSSE({ event: "ping", data: "" }); // Keep-Alive
      }
    }),
  );

  app.post("/send", async (c) => {
    const { user, message } = await c.req.json<{ user?: string; message?: string }>();
    const text = message?.trim();
    if (!text) return c.body(null, 400);

    bus.publish("message.posted", {
      id: crypto.randomUUID(),
      user: user?.trim() || "Gast",
      text: text.slice(0, 500),
      at: Date.now(),
    });
    return c.body(null, 204);
  });

  return app;
};
