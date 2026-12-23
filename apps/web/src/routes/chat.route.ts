import { ChatEvents, directRoom, publicRoom, PubSub, RoomAccess, type RoomId } from "@lunareclipse/features/chat";
import { Context, Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { renderChatPage, renderJoin, renderMessage, renderTyping } from "../features/chat/chat.view";
import { sendMessageSchema } from "../features/chat/sendMessage.schema";
import { TypingTracker } from "../features/chat/TypingTracker";

// Wird von der Session-Middleware gesetzt (siehe Einbindung)
export type ChatEnv = { Variables: { userId: string; userName: string } };

export const chatRoutes = (bus: PubSub<ChatEvents>, access: RoomAccess) => {
  const app = new Hono<ChatEnv>();

  // --- Raumunabhängige Handler -------------------------------------------

  const stream = async (c: Context<ChatEnv>, room: RoomId) => {
    const userId = c.get("userId");
    if (!(await access.canJoin(room, userId))) return c.body(null, 403);

    return streamSSE(c, async (s) => {
      // Schreibvorgänge serialisieren, damit die Reihenfolge stimmt
      let chain: Promise<unknown> = Promise.resolve();
      const patch = (data: string) => {
        chain = chain.then(() => s.writeSSE({ event: "datastar-patch-elements", data }));
      };
      const append = (html: string) =>
        patch(`mode append\nselector #messages\nelements ${html}`);

      const typing = new TypingTracker((names) =>
        patch(`elements ${renderTyping(names)}`),
      );

      const offs = [
        bus.subscribe(room, "message.posted", (m) => {
          typing.clear(m.userId); // Indikator beim Absenden sofort entfernen
          append(renderMessage(m));
        }),
        bus.subscribe(room, "user.joined", (e) => append(renderJoin(e))),
        bus.subscribe(room, "user.typing", (e) => {
          if (e.userId !== userId) typing.touch(e.userId, e.user); // nicht sich selbst anzeigen
        }),
      ];

      s.onAbort(() => {
        offs.forEach((off) => off());
        typing.dispose();
      });

      while (!s.aborted) {
        await s.sleep(15_000);
        await s.writeSSE({ event: "ping", data: "" }); // Keep-Alive
      }
    });
  };

  const send = async (c: Context<ChatEnv>, room: RoomId) => {
    if (!(await access.canJoin(room, c.get("userId")))) return c.body(null, 403);

    // Kaputtes JSON wird zu null und scheitert dann am Schema
    const body = await c.req.json().catch(() => null);
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ errors: z.flattenError(parsed.error).fieldErrors }, 400);
    }

    bus.publish(room, "message.posted", {
      id: crypto.randomUUID(),
      userId: c.get("userId"),
      user: c.get("userName"), // aus der Session, nicht aus dem Signal
      text: parsed.data.message,
      at: Date.now(),
    });
    return c.body(null, 204);
  };

  const announceTyping = async (c: Context<ChatEnv>, room: RoomId) => {
    const userId = c.get("userId");
    if (!(await access.canJoin(room, userId))) return c.body(null, 403);

    bus.publish(room, "user.typing", { userId, user: c.get("userName") });
    return c.body(null, 204);
  };

  // --- Raumauflösung ------------------------------------------------------

  const pub = (c: Context<ChatEnv>) => publicRoom(c.req.param("slug")!);
  const dm = (c: Context<ChatEnv>) =>
    directRoom(c.get("userId"), c.req.param("partnerId")!);

  // --- Routes -------------------------------------------------------------

  app.get("/", (c) => c.html(renderChatPage()));

  app.get("/rooms/:slug/stream", (c) => stream(c, pub(c)));
  app.post("/rooms/:slug/send", (c) => send(c, pub(c)));
  app.post("/rooms/:slug/typing", (c) => announceTyping(c, pub(c)));

  app.get("/dm/:partnerId/stream", (c) => stream(c, dm(c)));
  app.post("/dm/:partnerId/send", (c) => send(c, dm(c)));
  app.post("/dm/:partnerId/typing", (c) => announceTyping(c, dm(c)));

  return app;
};
