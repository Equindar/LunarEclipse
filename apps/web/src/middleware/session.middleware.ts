import { Context } from "hono";
import { getSignedCookie, setSignedCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import { ChatEnv } from "../routes/chat.route";

const sessionSchema = z.object({
  userId: z.string().min(1),
  userName: z.string().min(1),
});

export const sessionMiddleware = (secret: string) =>
  createMiddleware<ChatEnv>(async (c, next) => {
    const raw = await getSignedCookie(c, secret, "session"); // false bei ungültiger Signatur
    if (!raw) return c.body(null, 401);

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return c.body(null, 401);
    }
    const session = sessionSchema.safeParse(json);
    if (!session.success) return c.body(null, 401);

    c.set("userId", session.data.userId);
    c.set("userName", session.data.userName);
    await next();
  });

// Nur für die Entwicklung: Anmeldung mit frei gewähltem Namen
export const devLogin = (secret: string) => async (c: Context) => {
  const { name } = await c.req.json<{ name?: string }>().catch(() => ({}) as { name?: string });
  const userName = name?.trim().slice(0, 32) || "Gast";

  await setSignedCookie(
    c,
    "session",
    JSON.stringify({ userId: crypto.randomUUID(), userName }),
    secret,
    { httpOnly: true, sameSite: "Lax", path: "/" },
  );
  return c.body(null, 204);
};
