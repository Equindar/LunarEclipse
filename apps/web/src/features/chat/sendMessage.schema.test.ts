import { describe, expect, it } from "vitest";
import { sendMessageSchema } from "./sendMessage.schema";

describe("sendMessageSchema", () => {
  it("trimmt Name und Nachricht", () => {
    expect(sendMessageSchema.parse({ user: " Anna ", message: " Hallo " })).toEqual({
      user: "Anna",
      message: "Hallo",
    });
  });

  it.each([undefined, "", "   "])("nutzt 'Gast' bei Name %j", (user) => {
    expect(sendMessageSchema.parse({ user, message: "Hallo" }).user).toBe("Gast");
  });

  it.each([undefined, "", "   ", 123, null])("lehnt die Nachricht %j ab", (message) => {
    expect(sendMessageSchema.safeParse({ user: "Anna", message }).success).toBe(false);
  });

  it("akzeptiert genau 500 Zeichen und lehnt 501 ab", () => {
    expect(sendMessageSchema.safeParse({ message: "a".repeat(500) }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ message: "a".repeat(501) }).success).toBe(false);
  });

  it("lehnt Namen über 32 Zeichen ab", () => {
    const result = sendMessageSchema.safeParse({ user: "x".repeat(33), message: "Hallo" });
    expect(result.success).toBe(false);
  });

  it("ignoriert unbekannte Felder (Datastar sendet alle Signale mit)", () => {
    expect(sendMessageSchema.parse({ message: "Hallo", extra: 1 })).toEqual({
      user: "Gast",
      message: "Hallo",
    });
  });
});
