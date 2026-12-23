import { describe, expect, it } from "vitest";
import { renderChatPage, renderJoin, renderMessage } from "./chat.view";

describe("chat.view", () => {
  const message = { id: "1", user: "Anna", text: "Hallo", at: 0 };

  it("rendert eine Nachricht mit stabiler ID", () => {
    expect(renderMessage(message)).toContain('id="m-1"');
  });

  it("escaped Nutzereingaben gegen XSS", () => {
    const html = renderMessage({
      ...message,
      user: "<b>x</b>",
      text: '<img src=x onerror="alert(1)">',
    });

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>");
    expect(html).toContain("&#60;img");
  });

  it("liefert einzeilige Fragmente (Voraussetzung fuer SSE-Data)", () => {
    expect(renderMessage(message)).not.toContain("\n");
    expect(renderJoin({ user: "Anna" })).not.toContain("\n");
  });

  it("rendert die Beitrittsmeldung", () => {
    expect(renderJoin({ user: "Anna" })).toContain("Anna ist beigetreten");
  });

  it("verbindet die Seite mit dem Stream", () => {
    expect(renderChatPage()).toContain(`data-init="@get('/chat/stream')"`);
  });
});
