import { ChatEvents } from "@lunareclipse/features/chat";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Muss einzeilig bleiben, da es als SSE-Data-Zeile gesendet wird
export const renderMessage = (m: ChatEvents["message.posted"]) =>
  `<div id="m-${m.id}"><strong>${esc(m.user)}:</strong> ${esc(m.text)}</div>`;

export const renderJoin = (e: ChatEvents["user.joined"]) =>
  `<div><em>${esc(e.user)} ist beigetreten</em></div>`;

export const renderTyping = (names: string[]) => {
  const label =
    names.length === 0 ? "" :
    names.length === 1 ? `${esc(names[0]!)} tippt ...` :
    names.length === 2 ? `${esc(names[0]!)} und ${esc(names[1]!)} tippen ...` :
    "Mehrere Personen tippen ...";
  return `<div id="typing">${label}</div>`;
};

export const renderChatPage = () => `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <script type="module"
    src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.0/bundles/datastar.js"></script>
</head>
<body data-signals="{channel: 'rooms/general', message: ''}"
      data-effect="@get('/chat/' + $channel + '/stream')">
  <button data-on:click="$channel = 'rooms/general'">General</button>
  <button data-on:click="$channel = 'dm/u2'">Anna</button>
  <div id="messages"></div>
  <input data-bind:message />
  <button data-on:click="@post('/chat/' + $channel + '/send'); $message = ''">Senden</button>
</body>
</html>`;
