import { ChatEvents } from "@lunareclipse/features/chat";


const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Muss einzeilig bleiben, da es als SSE-Data-Zeile gesendet wird
export const renderMessage = (m: ChatEvents["message.posted"]) =>
  `<div id="m-${m.id}"><strong>${esc(m.user)}:</strong> ${esc(m.text)}</div>`;

export const renderJoin = (e: ChatEvents["user.joined"]) =>
  `<div><em>${esc(e.user)} ist beigetreten</em></div>`;

export const renderChatPage = () => `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <script type="module"
    src="https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.0/bundles/datastar.js"></script>
</head>
<body data-signals="{user: 'Gast', message: ''}"
      data-init="@get('/chat/stream')">
  <input data-bind:user placeholder="Name" />
  <div id="messages"></div>
  <input data-bind:message placeholder="Nachricht" />
  <button data-on:click="@post('/chat/send'); $message = ''">Senden</button>
</body>
</html>`;
