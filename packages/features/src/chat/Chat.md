# Feature: Chat

Echtzeit-Chat mit Räumen und 1:1-Chats, gebaut auf Hono (`hono/streaming`, SSE) und Datastar. Nachrichten laufen über einen typisierten PubSub-Bus, die Anzeige wird serverseitig als HTML-Fragment gerendert und per SSE an den Client gepusht.

Pfad: `apps/web/src/features/chat/`

## Inhalt

1. Überblick
2. Struktur und Schichten
3. Events
4. PubSub
5. Räume und Zugriff
6. HTTP-Schnittstelle
7. SSE- und Datastar-Protokoll
8. Validierung
9. Typing-Indikator
10. Frontend
11. Tests
12. Setup und Einbindung
13. Grenzen und offene Punkte

## 1. Überblick

| Aspekt | Entscheidung |
| --- | --- |
| Architektur | Vertical Slice mit Colocation, intern Clean Architecture |
| Transport Server zu Client | Server-Sent Events (SSE) über `streamSSE` |
| Transport Client zu Server | `POST` mit JSON (Datastar-Signale) |
| Typisierung | Event-Map `ChatEvents`, Generics im PubSub-Port |
| Rendering | Serverseitiges HTML, Datastar patcht das DOM |
| Validierung | Zod-Schema im Application-Layer |
| Tests | Vitest, neben dem Code abgelegt |

Grundprinzip: Der Client sendet nur Eingaben. Jede Anzeige, auch die eigene Nachricht des Absenders, kommt ausschließlich über den SSE-Stream.

## 2. Struktur und Schichten

```
features/chat/
  docs.md
  domain/
    chat.events.ts
    room.ts
  application/
    pubsub.port.ts
    room-access.port.ts
    send-message.schema.ts
    send-message.schema.test.ts
    typing-tracker.ts
    typing-tracker.test.ts
  infrastructure/
    in-memory-pubsub.ts
    in-memory-pubsub.test.ts
    room-access.ts
  presentation/
    chat.routes.ts
    chat.routes.test.ts
    chat.view.ts
    chat.view.test.ts
```

| Schicht | Verantwortung | Darf abhängen von |
| --- | --- | --- |
| `domain` | Event-Typen, Raum-IDs | nichts |
| `application` | Ports (Interfaces), Eingabe-Schema, Typing-Logik | `domain` |
| `infrastructure` | Adapter für die Ports (In-Memory-Bus, Zugriffsrichtlinie) | `application`, `domain` |
| `presentation` | Hono-Routes, HTML-Rendering | alle anderen |

Die Routes kennen nur die Interfaces `PubSub` und `RoomAccess`. Welche Implementierung läuft, entscheidet die Einbindung (Composition Root).

## 3. Events

Definiert in `domain/chat.events.ts` als Map von Topic zu Payload:

| Topic | Payload | Persistiert |
| --- | --- | --- |
| `message.posted` | `id`, `userId`, `user`, `text`, `at` | ja (geplant, siehe Abschnitt 13) |
| `user.joined` | `user` | nein |
| `user.typing` | `userId`, `user` | nein, flüchtig |

Neue Events entstehen durch einen weiteren Eintrag in der Map. Publisher und Subscriber werden dadurch automatisch typgeprüft.

## 4. PubSub

Port (`application/pubsub.port.ts`):

```ts
interface PubSub<E extends Record<string, unknown>> {
  publish<K extends keyof E>(room: RoomId, topic: K, payload: E[K]): void;
  subscribe<K extends keyof E>(room: RoomId, topic: K, handler: Handler<E[K]>): () => void;
}
```

- `subscribe` liefert eine Abmeldefunktion. Sie muss beim Verbindungsabbruch aufgerufen werden, sonst entstehen Memory Leaks.
- `InMemoryPubSub` hält pro Raum und Topic ein `Set` von Handlern. Leere Räume werden beim letzten Abmelden entfernt.
- Die In-Memory-Variante funktioniert nur innerhalb eines Prozesses. Für mehrere Instanzen wird nur der Adapter ersetzt (Redis Pub/Sub oder NATS, Kanalname z. B. `chat:${room}`).

## 5. Räume und Zugriff

Raum-IDs (`domain/room.ts`) sind Branded Strings:

| Raumtyp | Erzeugung | Beispiel |
| --- | --- | --- |
| Öffentlicher Raum | `publicRoom(slug)` | `room:general` |
| Direktnachricht (1:1) | `directRoom(a, b)` | `dm:u1:u2` |

- `directRoom` sortiert die beiden User-IDs. `directRoom(a, b)` und `directRoom(b, a)` ergeben denselben Raum.
- Die Präfixe `room:` und `dm:` trennen die Namensräume. Ein Client kann über eine öffentliche Route keine `dm:`-ID adressieren.
- User-IDs dürfen kein `:` enthalten (UUIDs sind unproblematisch).
- Bei DMs wird die Raum-ID serverseitig aus der eigenen User-ID (Session) und der Partner-ID (URL) gebildet.

Zugriffsprüfung über den Port `RoomAccess.canJoin(room, userId)`:

- `room:*`: für alle erlaubt
- `dm:*`: nur für die zwei beteiligten User
- sonst: verweigert

Die Prüfung läuft bei Stream, Senden und Typing. Ein Verstoß ergibt `403`. Für Gruppenräume mit Mitgliederliste ersetzt ein Datenbank-Lookup die Policy, ohne dass die Routes sich ändern.

## 6. HTTP-Schnittstelle

Eingehängt unter `/chat`. Alle Routes setzen eine Session-Middleware voraus, die `userId` und `userName` im Hono-Context bereitstellt.

| Methode | Pfad | Zweck | Antworten |
| --- | --- | --- | --- |
| `GET` | `/` | Chat-Seite (HTML) | 200 |
| `GET` | `/rooms/:slug/stream` | SSE-Stream eines öffentlichen Raums | 200, 403 |
| `POST` | `/rooms/:slug/send` | Nachricht senden | 204, 400, 403 |
| `POST` | `/rooms/:slug/typing` | Tippen melden | 204, 403 |
| `GET` | `/dm/:partnerId/stream` | SSE-Stream einer Direktnachricht | 200, 403 |
| `POST` | `/dm/:partnerId/send` | DM senden | 204, 400, 403 |
| `POST` | `/dm/:partnerId/typing` | Tippen melden | 204, 403 |

Die Handler `stream`, `send` und `announceTyping` sind raumunabhängig. Die Routes liefern ihnen nur die berechnete `RoomId`.

## 7. SSE- und Datastar-Protokoll

Der Server sendet zwei SSE-Eventtypen:

| SSE-Event | Zweck | Data |
| --- | --- | --- |
| `datastar-patch-elements` | DOM-Update | siehe unten |
| `ping` | Keep-Alive alle 15 s | leer |

Varianten von `datastar-patch-elements`:

```
mode append
selector #messages
elements <div id="m-...">...</div>
```
Hängt eine neue Nachricht an `#messages` an.

```
elements <div id="typing">Anna tippt ...</div>
```
Ersetzt das Element mit passender `id` per Morph (Typing-Anzeige).

Wichtige Regeln:

- HTML-Fragmente müssen einzeilig sein, weil jede Zeile als eigene `data:`-Zeile übertragen wird.
- Schreibvorgänge pro Verbindung werden über eine Promise-Kette serialisiert, damit die Reihenfolge stimmt.
- Nutzereingaben werden vor dem Rendern mit `esc` escaped (XSS-Schutz).

## 8. Validierung

`application/send-message.schema.ts` (Zod 4):

| Feld | Regel |
| --- | --- |
| `message` | String, getrimmt, 1 bis 500 Zeichen |

- Unbekannte Felder werden verworfen (Datastar sendet alle Signale mit).
- Der Anzeigename wird nicht vom Client übernommen, sondern kommt aus der Session.
- Zu lange Nachrichten werden abgelehnt, nicht abgeschnitten.
- Ungültiges Eingabeformat und kaputtes JSON ergeben `400` mit `{ errors: { <feld>: string[] } }`.

Bei Zod 3 heißt die Fehleraufbereitung `error.flatten().fieldErrors` statt `z.flattenError(error)`.

## 9. Typing-Indikator

Das Event `user.typing` ist ein Heartbeat. Der Sender meldet nur "ich tippe", das Ablaufen übernimmt der Empfänger.

- `TypingTracker` (`application/typing-tracker.ts`) existiert pro SSE-Verbindung und hält die aktuell tippenden User mit einem Timer (TTL 4 s).
- Neuer Tipper: Anzeige wird neu gerendert. Wiederholte Heartbeats verlängern nur den Timer.
- `message.posted` entfernt den Absender sofort aus der Liste.
- Der Stream filtert eigene Typing-Events heraus.
- `dispose()` beim Verbindungsabbruch stoppt alle Timer.
- Der Client throttelt auf höchstens ein Event alle 2 s. Die TTL sollte mindestens doppelt so lang sein, sonst flackert die Anzeige.

## 10. Frontend

Datastar 1.x, eingebunden über CDN-Bundle. Zentrale Signale:

| Signal | Bedeutung |
| --- | --- |
| `channel` | aktiver Kanal, z. B. `rooms/general` oder `dm/<partnerId>` |
| `message` | Eingabefeld |

Mechanik:

- `data-effect` baut den Stream-Request aus `$channel` auf und startet ihn beim Kanalwechsel neu.
- Senden: `@post('/chat/' + $channel + '/send')`.
- Tippen: `data-on:input__throttle.2s` ruft `/typing` auf.

Die Attributsyntax (`data-on:`, `data-effect`, `__throttle`) und der Eventname `datastar-patch-elements` gelten für Datastar 1.x. Bei anderen Versionen gegen die Doku prüfen.

## 11. Tests

Vitest, Dateien liegen neben dem Code (`*.test.ts`).

| Datei | Prüft |
| --- | --- |
| `in-memory-pubsub.test.ts` | Zustellung, Topic-Trennung, mehrere Subscriber, Abmelden, Typisierung (`@ts-expect-error`) |
| `send-message.schema.test.ts` | Trimmen, Grenzwerte (500 gültig, 501 ungültig), Typfehler, unbekannte Felder |
| `typing-tracker.test.ts` | Einmalige Meldung, TTL, Verlängerung, mehrere Tipper, `clear`, `dispose` (Fake-Timer) |
| `chat.view.test.ts` | Escaping, einzeilige Fragmente, Formulierungen des Typing-Texts |
| `chat.routes.test.ts` | POST-Validierung (400), Publish-Verhalten, SSE-Auslieferung, Abmelden bei Verbindungsabbruch |

Technik für SSE-Tests:

- `app.request()` ruft die App ohne Server auf.
- Der Response-Body wird per Reader gelesen, bis der erwartete Text auftaucht.
- Ein dekorierter Bus zählt aktive Subscriptions. Der Test wartet mit `vi.waitFor`, bis die Subscriber registriert sind, und prüft nach `reader.cancel()` auf 0.
- Für Routes mit Session wird eine Eltern-App mit Middleware verwendet, die `userId` und `userName` setzt.

Ausführung: `pnpm --filter web test` bzw. über Turborepo `turbo run test`.

## 12. Setup und Einbindung

Abhängigkeiten in `apps/web`: `hono`, `zod`, `vitest` (dev).

Einbindung (Composition Root, z. B. `apps/web/src/index.ts`):

```ts
const bus = new InMemoryPubSub<ChatEvents>();
const access = new RoomAccessPolicy();

app.use("/chat/*", sessionMiddleware); // setzt userId und userName
app.route("/chat", chatRoutes(bus, access));
```

`turbo.json` benötigt einen `test`-Task, `apps/web/package.json` das Script `"test": "vitest run"` und eine `vitest.config.ts` mit `include: ["src/**/*.test.ts"]`.

## 13. Grenzen und offene Punkte

| Thema | Stand |
| --- | --- |
| Session/Identität | Pflicht für DMs, `sessionMiddleware` ist noch zu implementieren |
| Verlauf | Fehlt. Vorgesehen ist ein `MessageStore`-Port: Beim Verbinden erst Historie senden, dann Live-Events |
| Skalierung | In-Memory-Bus gilt nur pro Prozess, Redis- oder NATS-Adapter wäre der nächste Schritt |
| Rate-Limiting | Typing-Events sind sehr häufig. Serverseitige Begrenzung pro User und Raum empfohlen (z. B. 1 Event pro Sekunde) |
| Fehleranzeige | Ein 400 erscheint nur in der Datastar-Konsole. Sichtbar würde es über ein `datastar-patch-elements` mit Fehlerelement |
| Tests für Räume | Isolation zwischen Räumen, `directRoom`, `RoomAccessPolicy` und der 403-Fall sind beschrieben, aber noch nicht ausgeschrieben |
| Mehrsprachigkeit | Texte stehen serverseitig im Template (`renderTyping`, `renderJoin`) und müssten ausgelagert werden |
| Keep-Alive | Der 15-s-Ping ist nicht getestet (bräuchte Fake-Timer im Stream-Test) |
| Hono-Version | Ob `reader.cancel()` den `onAbort`-Callback auslöst, hängt von der Version ab. Bei hängendem Abmelde-Test Hono aktualisieren oder ein `AbortController`-Signal nutzen |
