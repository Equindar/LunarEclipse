# WebApp-Struktur (apps/web)

Stand: Konzeption, überarbeitet nach Review (19.12.2026). Dieses Dokument ersetzt die generische Vorlage "Vertical Slice Architecture mit Hono" und passt sie an die Clean Architecture, die Event-Driven-Ausrichtung und den Stack des Projekts an. Die Änderungen gegenüber der ersten Fassung stehen in Abschnitt 12.

## 1. Rahmenbedingungen

- Sprache: TypeScript, Monorepo mit Turborepo, Entwicklung in VS Code.
- Architektur: Clean Architecture, Vertical Slice Architecture mit Colocation.
- Event-Driven: PubSub mit typisierten Events, Auslieferung per `hono/streaming` (SSE).
- Views: Hono JSX, Auslieferung über `c.render` (Seiten) und `c.html` (Fragmente). Das Design-System `@lunareclipse/design` liefert HTML-Strings (Typ `SafeHtml`), Datastar übernimmt die Interaktion im Browser.
- Validierung: `zValidator` mit Zod-Schemas, ergänzt um einen Datastar-Validator für GET-Requests.
- Voraussetzung für Realtime: ein langlebiger Server-Prozess. Die In-Memory-Registry (`UserStreamHub`) und die dauerhafte Redis-Subscription funktionieren nicht auf kurzlebigen Serverless-Funktionen. Die Zielplattform ist deshalb vor der Umsetzung von Abschnitt 5 zu klären (siehe Abschnitt 10, Phase 0). Die konkrete Deployment-Struktur ist weiterhin nicht Teil dieses Konzepts.

## 2. Schichtenzuordnung

| Schicht | Ort |
| --- | --- |
| Presentation | `apps/web` (Hono, ausschließlich) |
| Application, Domain | `packages/features` |
| Persistence (Datenbank) | `packages/infrastructure/database` |
| Persistence (Cache, Backplane) | `packages/infrastructure/cache` |

Abhängigkeitsrichtung: `apps/web` -> `packages/features` <- `packages/infrastructure`. Die Application definiert Ports (Repository, EventBus, UnitOfWork, `UserEventPublisher`), Infrastructure implementiert sie.

- `apps/web/src/composition/` ist der einzige Ort im WebApp-Prozess, der Infrastructure importiert und Features miteinander verbindet.
- Infrastructure-eigene Prozesse (Worker, Outbox-Dispatcher) setzen ihre Adapter selbst zusammen. Entscheidend ist, dass Domain und Application keine Infrastructure-Implementierungen importieren.
- `shared/` und `templates/` importieren keine fachlichen Features.

## 3. Ordnerstruktur unter apps/web/src

```text
apps/web/
├── public/                              # datastar.js, statische Assets
└── src/
    ├── index.ts                         # Server-Einstieg
    ├── app.ts                           # createApp(deps): Middleware, onError, Mounts, AppType
    ├── composition/
    │   ├── container.ts                 # Verdrahtung Infrastructure -> Features
    │   ├── routes.ts                    # setzt Feature-Router verkettet zusammen
    │   └── realtime.ts                  # erzeugt Hub und Renderer-Registry, aggregiert Feature-Renderer
    ├── templates/
    │   └── layout.tsx                   # <html>, Head, Datastar-Script, Stream-Init
    ├── shared/
    │   ├── http/
    │   │   ├── env.ts                   # Hono-Env, ContextRenderer-Augmentation
    │   │   ├── validator.ts             # zv(), datastarSignals(): einheitlicher Fehler-Hook
    │   │   └── error-handler.ts         # Domain-/Application-Fehler -> HTTP
    │   ├── middleware/
    │   │   └── auth.middleware.ts
    │   ├── realtime/
    │   │   ├── user-stream-hub.ts       # Hub (userId -> Verbindungen) und StreamConnection (Queue)
    │   │   ├── datastar.ts              # patchElements(), patchSignals() (oder offizielles SDK)
    │   │   └── renderers.ts             # generische Typen RendererMap<M>, createRenderer()
    │   └── ui/
    │       └── html.tsx                 # SafeHtml-Brücke für @lunareclipse/design
    └── features/
        ├── chat/
        │   ├── chat.docs.md
        │   ├── chat.routes.ts           # Feature-Router, mountet die Slices (geschützt)
        │   ├── chat.view.tsx            # Seite
        │   ├── chat.realtime.tsx        # Renderer für chat.*-Events
        │   ├── send-message/
        │   │   ├── send-message.route.ts
        │   │   ├── send-message.schema.ts
        │   │   ├── send-message.view.tsx        # Fragment
        │   │   └── send-message.route.test.ts
        │   ├── get-messages/
        │   └── shared/                  # nur wenn mindestens zwei Slices es brauchen
        ├── notification/
        ├── account/
        └── stream/                      # eigenes Feature, reine Presentation, ohne Domain
            ├── stream.docs.md
            ├── stream.route.ts          # der eine SSE-Endpoint pro User (Tab)
            └── stream.route.test.ts
```

Weitere Layout-Varianten (z. B. für Authentifizierung) und eine Anpassung der Vercel-Build-Struktur sind aktuell nicht Teil des Konzepts.

Diese Struktur ist ein Zielbild. Dateien und Abstraktionen entstehen erst, wenn sie gebraucht werden.

## 4. Konventionen

- **Dateinamen:** `<slice>.<rolle>.<ext>` mit den Rollen `route`, `schema`, `view`, `realtime`, `test`, `docs`. Ordner sind kebab-case.
- **Seite oder Fragment:** Views auf Feature-Ebene (`chat.view.tsx`) liefern ganze Seiten über `c.render`. Views auf Slice-Ebene liefern Fragmente über `c.html`.
- **Handler inline in der Route:** Es gibt kein `handler.ts`. Nur so bleiben `c.req.valid()` und die RPC-Typen sauber inferiert. Wird ein Handler lang, wird eine Funktion in derselben Datei extrahiert.
- **Schemas am HTTP-Rand:** `*.schema.ts` prüft nur die Form der Eingabe. Danach mappt die Route auf das Command aus `packages/features`. Fachliche Invarianten liegen in der Domain.
- **Routen als Factories:** Ein Slice bekommt seine Use-Cases als Parameter (`createXRoute(deps)`), kein Service-Locator über `c.var`. Das hält die Typkette intakt und erlaubt Tests mit Fakes. Rein statische Routen ohne Abhängigkeiten brauchen keine Factory.
- **Router verkettet aufbauen:** Routen und Router werden als verkettete Ausdrücke definiert (`new Hono().get(...).post(...)`, `.route(...)`). Nur so bleiben Pfad- und RPC-Typen für `AppType` und `testClient` erhalten. Nachträgliche Mutation einer bereits typisierten Instanz wird vermieden.
- **Öffentlich und geschützt trennen:** Geschützte Router registrieren die Auth-Middleware explizit vor ihren Handlern. `c.var.user` allein garantiert nicht, dass die Middleware lief. Fachliche Berechtigungen (darf dieser User in diesen Raum schreiben?) prüft der Use-Case, nicht die Route.
- **Abhängigkeiten:** `templates` und `shared` importieren keine Features. Features importieren einander nicht. Die Verbindung konkreter Features (Router, Renderer) geschieht ausschließlich in `composition/`. Durchgesetzt über `eslint-plugin-boundaries` oder `dependency-cruiser`.
- **Sharing:** Code wandert erst nach `features/<name>/shared` oder `shared/`, wenn mindestens zwei Slices ihn nutzen und dieselbe Regel teilen.
- **Namensschema Events:** `<feature>.<entity>.<vergangenheit>`, z. B. `chat.message.received`, `notification.order.created`, `account.verified`. Bedeutung der Endungen: `created`, `updated`, `deleted` für Änderungen einer Ressource, `received` für den Eingang beim Empfänger, `verified` für das Erreichen eines Zustands. Domain Events und Client Events müssen weder Namen noch Payload teilen.

## 5. Event-Driven und SSE

### 5.1 Domain Events und Client Events

Domain Events bleiben intern. Was der Client erhält, ist ein eigener Vertrag pro Feature. Ein Subscriber-Slice (Application-Handler) im Feature übersetzt zwischen beiden, ermittelt die Empfänger und prüft Berechtigungen. Die Application kennt dabei weder Datastar noch HTML.

Die Client-Event-Typen sind Application-Verträge ("Benachrichtigung an einen User") und enthalten Daten, kein HTML. Sie liegen in `packages/features`, weil die Application sie über den Port veröffentlicht und `packages/features` nicht von `apps/web` abhängen darf. Das Rendering liegt vollständig in `apps/web`.

```ts
// packages/features/src/chat/client-events.ts
export type ChatClientEvents = {
  "chat.message.received": { roomId: string; messageId: string; senderId: string; preview: string };
};
```

Die Gesamt-Map wird nicht in einem Feature gebaut, sondern an einer neutralen Stelle zusammengesetzt (Composition Root oder ein kleines Contracts-Package, sobald mehr als eine App sie braucht):

```ts
// apps/web/src/composition/realtime.ts (oder Contracts-Package)
export type ClientEvents = ChatClientEvents & NotificationClientEvents & AccountClientEvents;
```

Felder wie `preview` sind eher Darstellung als Fachlichkeit. Das ist zu beobachten, aber kein Grund für einen Umbau.

### 5.2 Envelope und Port

Die Envelope ist aus der Event-Map abgeleitet. Dadurch bleibt die Korrelation von `type` und `payload` erhalten, und ein Chat-Event kann nicht mit einer Account-Payload erzeugt werden.

```ts
// packages/features/src/shared/client-envelope.ts (neutral, von Infrastructure und Web genutzt)
export type ClientEnvelope<M extends Record<string, unknown>> = {
  [K in keyof M & string]: {
    id: string;                      // eindeutig, für Deduplizierung
    userId: string;                  // Ziel
    type: K;
    occurredAt: string;
    payload: M[K];
    excludeConnectionId?: string;    // optional: sendende Verbindung beim Fan-out auslassen
  };
}[keyof M & string];

export interface UserEventPublisher<M extends Record<string, unknown>> {
  publish<K extends keyof M & string>(userId: string, type: K, payload: M[K]): Promise<void>;
}
```

Hinweise:

- Die `id` ist eindeutig, aber nicht automatisch monoton oder chronologisch. Für Deduplizierung genügt das. Geordnete Verarbeitung oder Replay brauchen eine eigene Strategie (siehe 5.7).
- Infrastructure implementiert den Port einmal (`RedisUserEventPublisher`), die Composition Root reicht dieselbe Instanz an alle Features.
- Alles, was über Redis hereinkommt, wird beim Eintritt mit Zod validiert. TypeScript-Typen prüfen keine Netzwerkdaten.

### 5.3 Ein Stream pro User (Tab)

- Fan-out beim Schreiben: Der Subscriber-Slice löst die Empfänger auf (z. B. Raummitglieder) und adressiert immer einen User.
- Pro Instanz gibt es eine Backplane-Subscription (Redis) und eine lokale Registry `UserStreamHub` (`userId -> Set<Verbindung>`).
- Der Client kann keine Topics wählen. Die `userId` stammt aus der Authentifizierung.
- `templates/layout.tsx` öffnet den Stream, kein Feature öffnet einen eigenen. Der Stream wird mit `openWhenHidden: true` geöffnet, weil Datastar bei `@get` die Verbindung sonst schließt, sobald der Tab im Hintergrund liegt.
- Pro User ist die Zahl gleichzeitiger Verbindungen begrenzt.

### 5.4 Hub und Verbindung

Der Hub verteilt nur. Er kennt weder Datastar noch Hono-Stream-Objekte. Jede Verbindung besitzt eine begrenzte, serielle Queue. `dispatch` legt Events synchron in die Queues und wartet auf nichts, ein langsamer Client bremst weder den Publisher noch andere Verbindungen.

```ts
// shared/realtime/user-stream-hub.ts (Skizze)
type Deliver<E> = (event: E) => Promise<void>;

export class StreamConnection<E> {
  private queue: E[] = [];
  private running = false;
  private closed = false;

  constructor(
    readonly id: string,
    private readonly deliver: Deliver<E>,
    private readonly opts: {
      maxQueue: number;
      onOverflow: () => void;               // Verbindung schließen, Client synchronisiert sich neu
      onError: (err: unknown) => void;      // Logging, Cleanup
    },
  ) {}

  enqueue(event: E): void {
    if (this.closed) return;
    if (this.queue.length >= this.opts.maxQueue) {
      this.close();
      this.opts.onOverflow();
      return;
    }
    this.queue.push(event);
    void this.drain();
  }

  close(): void {
    this.closed = true;
    this.queue.length = 0;
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (!this.closed) {
        const next = this.queue.shift();
        if (next === undefined) break;
        try {
          await this.deliver(next);
        } catch (err) {
          this.opts.onError(err);
          this.close();
        }
      }
    } finally {
      this.running = false;
    }
  }
}

export class UserStreamHub<E extends { userId: string; excludeConnectionId?: string }> {
  private connections = new Map<string, Set<StreamConnection<E>>>();

  constructor(private readonly maxConnectionsPerUser = 5) {}

  /** Liefert eine Detach-Funktion oder null, wenn das Limit erreicht ist. */
  attach(userId: string, connection: StreamConnection<E>): (() => void) | null {
    const set = this.connections.get(userId) ?? new Set<StreamConnection<E>>();
    if (set.size >= this.maxConnectionsPerUser) return null;
    set.add(connection);
    this.connections.set(userId, set);
    return () => {
      connection.close();
      set.delete(connection);
      if (set.size === 0) this.connections.delete(userId);
    };
  }

  dispatch(event: E): void {
    for (const connection of this.connections.get(event.userId) ?? []) {
      if (connection.id !== event.excludeConnectionId) connection.enqueue(event);
    }
  }
}
```

Festzulegen sind: maximale Queue-Größe und Verhalten bei Überlauf (hier: schließen und neu synchronisieren). Eine unbegrenzte Ansammlung von Events oder Promises ist nicht zulässig.

### 5.5 Renderer: Event-Typ zu Fragment

Jedes Feature liefert die Renderer für seine Events. Die Gesamttabelle ist so typisiert, dass der Compiler einen fehlenden Renderer für ein neues Event meldet. Die Aggregation geschieht in `composition/realtime.ts`, nicht im Stream-Feature.

```ts
// shared/realtime/renderers.ts (generisch, importiert kein Feature)
export type RendererMap<M extends Record<string, unknown>> = {
  [K in keyof M & string]: (payload: M[K]) => DatastarPatch | Promise<DatastarPatch>;
};

// Der einzige unvermeidbare Cast (korrelierte Union) sitzt gekapselt hier, nicht an der Aufrufstelle.
export const createRenderer =
  <M extends Record<string, unknown>>(map: RendererMap<M>, onUnknown: (type: string) => void) =>
  async (event: ClientEnvelope<M>): Promise<DatastarPatch | null> => {
    const render = (map as Record<string, ((p: unknown) => DatastarPatch | Promise<DatastarPatch>) | undefined>)[event.type];
    if (!render) {
      onUnknown(event.type);   // unbekannter Typ (z. B. Versionsversatz): überspringen und loggen
      return null;
    }
    return render(event.payload);
  };

// features/chat/chat.realtime.tsx
export const chatRenderers = {
  "chat.message.received": (p) =>
    patchElements(<MessageItem message={p} />, { selector: `#room-${p.roomId}-messages`, mode: "append" }),
} satisfies Partial<RendererMap<ClientEvents>>;

// composition/realtime.ts
const renderers: RendererMap<ClientEvents> = { ...chatRenderers, ...notificationRenderers, ...accountRenderers };
export const render = createRenderer(renderers, (type) => logger.warn("unknown client event", { type }));
```

Die Payload enthält alles, was das Fragment braucht. Gerendert wird pro Empfänger.

### 5.6 Stream-Endpoint

Die Route ist generisch über den Envelope-Typ und importiert keine Fachfeatures. Hub und `render` werden injiziert.

```ts
// features/stream/stream.route.ts (vereinfacht)
export const createStreamRoute = <E extends { id: string; userId: string; excludeConnectionId?: string }>(deps: {
  hub: UserStreamHub<E>;
  render: (event: E) => Promise<DatastarPatch | null>;
  logger: Logger;
}) =>
  new Hono<Env>().get("/", (c) => {
    const userId = c.var.user.id;   // ausschließlich aus dem Auth-Kontext
    return streamSSE(
      c,
      async (stream) => {
        let end!: () => void;
        const ended = new Promise<void>((resolve) => (end = resolve));

        const connection = new StreamConnection<E>(
          crypto.randomUUID(),
          async (event) => {
            const patch = await deps.render(event);
            if (patch) await stream.writeSSE({ id: event.id, event: patch.event, data: patch.data });
          },
          {
            maxQueue: 100,
            onOverflow: end,
            onError: (err) => { deps.logger.error("stream delivery failed", { err }); end(); },
          },
        );

        const detach = deps.hub.attach(userId, connection);
        if (!detach) { end(); return ended; }

        stream.onAbort(() => { detach(); end(); });

        // Resync beim Verbinden: Client gleicht seinen Stand per Cursor ab (Umsetzung im Spike festlegen)
        // Heartbeat: bevorzugt SSE-Kommentar (": keepalive"), im Spike gegen Datastar prüfen
        const heartbeat = setInterval(() => void stream.write(": keepalive\n\n"), 15_000);
        try { await ended; } finally { clearInterval(heartbeat); detach(); }
      },
      async (err) => { deps.logger.error("sse stream error", { err }); },   // Fehler nach Beginn der Response
    );
  });
```

Hinweise:

- Nach Beginn der Response erreicht ein Fehler `app.onError` nicht mehr. Der Error-Callback von `streamSSE` übernimmt Logging und Cleanup.
- `onAbort` und der Fehlerpfad entfernen die Verbindung zuverlässig aus der Registry.
- Das Wire-Format der Datastar-Events (Eventnamen, zeilenweise Präfixe in `data`) wird nicht selbst abgeleitet. Bevorzugt wird das offizielle TypeScript-SDK.

### 5.7 Zustellung und Konsistenz

- Die Wahrheit liegt in der Datenbank. Chat-Nachrichten und Notifications sind persistent, der Stream ist ein Hinweis-Kanal. Nach einem Reconnect, einem Tab-Wechsel oder einer Seitennavigation lädt die Seite über einen Cursor nach. Der Server signalisiert beim Verbinden, dass ein Abgleich nötig ist.
- Events werden erst nach dem Commit publiziert (Hook nach Transaktionsende). Das verhindert Events für nicht committete Daten.
- Outbox: Ein Outbox-Eintrag in derselben Transaktion plus ein separater Dispatcher-Worker ist dort sinnvoll, wo der Verlust eines Events Folgen hätte (E-Mail-Versand, Integrationen). Für reine Stream-Hinweise genügt zunächst Publish nach Commit, weil ein verlorener Hinweis beim nächsten Cursor-Abgleich nachgeholt wird. Wo eine Outbox eingesetzt wird, gehört der Dispatcher in einen Infrastructure-Worker, nicht in Handler oder Stream-Route.
- Zustellsemantik: Backplane und Dispatcher können Events mehrfach zustellen. Clients und Konsumenten deduplizieren über die Envelope-ID. Pub/Sub garantiert weder Reihenfolge noch Einmaligkeit noch Historie.
- Replay: `Last-Event-ID` allein implementiert kein Replay. Replay braucht einen persistenten Verlauf (z. B. Redis Streams) und eine Cursor-Auswertung. Er wird nur gebaut, wenn der Stream selbst verlässlich sein muss.
- Ein In-Process-Bus erreicht nur Clients derselben Instanz. Ab mehreren Instanzen ist der Redis-Backplane nötig.
- Mehrere Tabs: Pro Tab entsteht eine Verbindung, die Registry unterstützt mehrere Verbindungen pro User. SharedWorker, Leader-Tab (Web Locks, `BroadcastChannel`) sind spätere Optimierungen.
- Absender: Der sendende Tab erhält das Fragment als HTTP-Antwort. Beim Fan-out wird die sendende Verbindung ausgelassen (`excludeConnectionId`), nicht der ganze User, damit weitere Tabs und Geräte des Absenders die Nachricht erhalten.
- Große Chat-Räume: Fan-out beim Schreiben ist bei kleinen Räumen einfach. Bei sehr großen Räumen kommt ein Raum-Channel mit dynamischem Subscribe in Frage.

### 5.8 Betrieb

- Authentifizierung vor dem Stream-Aufbau, Verbindungslimit pro User (und ggf. pro IP).
- Antwort-Header `Cache-Control: no-cache`, Proxy-Buffering für den Stream-Pfad deaktivieren.
- Heartbeat-Intervall und Client-Reconnect abstimmen.
- Redis-Reconnect mit erneuter Subscription, Graceful Shutdown mit Schließen aller Verbindungen.
- Logs und Metriken (aktive Verbindungen, Queue-Länge, Zustellfehler, Reconnects) ergänzen, sobald der Betrieb es verlangt.
- Laufzeit- und Verbindungslimits der Zielplattform sind vor der Umsetzung zu verifizieren.

## 6. Validierung

```ts
// shared/http/validator.ts
import { zValidator } from "@hono/zod-validator";
import { validator } from "hono/validator";
import type { ValidationTargets } from "hono";
import type { ZodType, output } from "zod";

const fail = (c: Context, issues: unknown[]) =>
  c.req.header("Datastar-Request")
    ? c.html(<FormErrors issues={issues} />, 422)
    : c.json({ error: "validation_failed", issues }, 422);

export const zv = <S extends ZodType, T extends keyof ValidationTargets>(target: T, schema: S) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) return fail(c, result.error.issues);
  });

// Für Datastar-GET (und DELETE): Signals stehen JSON-kodiert im Query-Parameter "datastar".
export const datastarSignals = <S extends ZodType>(schema: S) =>
  validator("query", (value, c) => {
    let raw: unknown;
    try {
      raw = JSON.parse(String(value.datastar ?? ""));
    } catch {
      return fail(c, [{ message: "invalid_datastar_signals" }]);
    }
    const result = schema.safeParse(raw);
    return result.success ? (result.data as output<S>) : fail(c, result.error.issues);
  });
```

Regeln:

- Datastar sendet Signals bei GET als JSON im Query-Parameter `datastar`, bei POST als JSON-Body. Mutierende Slices validieren mit `zv("json", ...)`. Lesende Slices mit `@get` verwenden `datastarSignals(...)`, denn `zValidator("query", ...)` parst den JSON-String nicht.
- Ob `DELETE` die Signals wie GET im Query-Parameter trägt, ist gegen die eingesetzte Datastar-Version zu prüfen. Die SDKs behandeln es so, die Doku-Seite nennt nur GET.
- Fehlerantworten für Datastar-Requests sind HTML-Fragmente, für alle anderen JSON. Fehlerdetails geben keine internen Informationen oder Secrets preis.
- `defineHandler` aus `hono/handler` (Hono v5, in der Dokumentation als experimentell geführt) ist ein Kandidat für einen Spike, kein Standard. Solange es experimentell ist, bleibt `zValidator` mit `zv` die Basis.

## 7. Routen, Templates und Views

```ts
// features/chat/send-message/send-message.route.ts
export const createSendMessageRoute = (deps: { sendMessage: SendMessage }) =>
  new Hono<Env>().post("/", zv("json", sendMessageSchema), async (c) => {
    const { roomId, text } = c.req.valid("json");
    const message = await deps.sendMessage({ roomId, text, senderId: c.var.user.id });
    return c.html(<MessageItem message={message} />, 201);
  });
```

```ts
// features/chat/chat.routes.ts: geschützter Feature-Router, verkettet
export const createChatRoutes = (deps: ChatDeps) =>
  new Hono<Env>()
    .use("*", authMiddleware)
    .get("/", (c) => c.render(<ChatView user={c.var.user} />, { title: "Chat" }))
    .route("/messages", createSendMessageRoute({ sendMessage: deps.sendMessage }));
```

```tsx
// templates/layout.tsx: fachlich neutral, Daten kommen explizit von der Route
type LayoutProps = { title: string; user?: { displayName: string }; notificationsCount?: number };

export const Layout: FC<LayoutProps> = ({ title, user, notificationsCount, children }) => (
  <html lang="de">
    <head>
      <title>{title}</title>
      <script type="module" src="/datastar.js" />
    </head>
    <body data-init="@get('/stream', {openWhenHidden: true})">{children}</body>
  </html>
);
```

```tsx
// app.ts
app.use("/app/*", jsxRenderer(({ children, title }) => <Layout title={title}>{children}</Layout>));
```

Der Typ von `title` wird in `shared/http/env.ts` über eine `ContextRenderer`-Augmentation deklariert. Die Augmentation bleibt schmal und deklariert nur die tatsächlich benötigten Render-Optionen. Views bleiben Presentation: kein Datenbankzugriff, keine Use-Case-Orchestrierung.

Design-System-Komponenten liefern HTML-Strings vom gebrandeten Typ `SafeHtml`. Die Brücke akzeptiert nur diesen Typ:

```ts
// packages/design: gebrandeter Typ, Tagged Template escaped Interpolationen standardmäßig
declare const safeBrand: unique symbol;
export type SafeHtml = string & { readonly [safeBrand]: true };
export const html = (strings: TemplateStringsArray, ...values: unknown[]): SafeHtml => { /* escapeHtml je Wert */ };
export const unsafeRaw = (s: string): SafeHtml => s as SafeHtml;   // explizit, auffällig, selten
```

```tsx
// shared/ui/html.tsx
import { raw } from "hono/html";
import type { SafeHtml } from "@lunareclipse/design";
export const Html = ({ html }: { html: SafeHtml }) => <>{raw(html)}</>;
```

`raw()` escaped nichts. Der Typ `SafeHtml` verhindert die versehentliche Übergabe beliebiger Strings, ersetzt aber keine Prüfung. Deshalb gilt zusätzlich: Text- und Attributwerte werden kontextgerecht escaped, URL-Attribute (`href`, `src`) werden gegen gefährliche Protokolle geprüft, und Tests sichern das Escaping der Design-System-Funktionen ab.

## 8. Docs und Tests

`<feature>.docs.md` liegt im Feature-Root, mit festem Gerüst:

```markdown
# <feature>
## Zweck
## Routen          (Pfad, Methode, Schema, Use-Case)
## Events          (publiziert / konsumiert, mit Typnamen aus ClientEvents)
## Views           (Seiten und Fragmente)
## Abhängigkeiten  (packages/features, Ports)
## Entscheidungen
```

Tests liegen im Slice als `*.test.ts(x)`:

- Routen: `createXRoute(fakes).request(...)` oder der typisierte `testClient` (setzt verkettete Router voraus). Dazu gehören Validierung, Fehlerabbildung, Authentifizierung und Autorisierung.
- Views und Renderer: reine Funktionen, keine Mocks. Das Escaping der Design-System-Funktionen wird eigens getestet.
- Use-Case-Tests gehören in `packages/features`, nicht in die WebApp.
- Realtime: mehrere Verbindungen pro User, Detach bei Abbruch, keine Zustellung an andere User, serielle Reihenfolge pro Verbindung, Isolierung einer fehlerhaften Verbindung, Queue-Limit und Überlauf, Renderer- und Schreibfehler, unbekannter Event-Typ, Verbindungslimit, Ausnahme der sendenden Verbindung.
- Composition: `createApp()` mit Fake-Dependencies als Ganzes (Router-Mounting, Middleware-Reihenfolge, Auth, Dependency Injection).
- Integration mit echter Testdatenbank und Redis nur für Backplane (und Outbox, falls eingesetzt), nicht für jede Suite.
- Event-Map und Envelope-Typen werden zusätzlich per Compile-Time-Test abgesichert.

## 9. Abweichungen von der ursprünglichen VSA-Vorlage

| Vorlage | Korrektur |
| --- | --- |
| `defineHandler` aus `hono/handler` | Existiert (Hono v5), ist aber als experimentell geführt. Standard bleibt `zValidator` mit `zv`, `defineHandler` ist Spike-Kandidat. Handler stehen inline in der Route. |
| Separates `handler.ts` mit gespreadetem Array | Verliert Pfad- und RPC-Typinferenz. Handler stehen inline in der Route. |
| Fehlender Domain-Router | Pro Feature ein `<feature>.routes.ts`, der die Slices mountet. |
| Use-Case mit direktem DB-Zugriff | Verletzt die Dependency Rule. Use-Cases nutzen Ports, Infrastructure implementiert sie. |
| Kein Domain-Layer | Domain (Entities, Value Objects, Domain Events) liegt in `packages/features`. |
| `shared/db`, `shared/errors` in der App | DB nach `packages/infrastructure/database`, Domain-Fehler nach `packages/features`, nur das HTTP-Mapping bleibt in `apps/web`. |
| Orchestrierung im Handler | Handler übersetzt nur HTTP in Command und Ergebnis in Response. Orchestrierung liegt in Application. |
| `test.ts` | `*.test.ts`, damit Vitest die Dateien findet. |
| Keine Events, kein SSE | Siehe Abschnitt 5. |

## 10. Umsetzungsreihenfolge

Zuerst werden Annahmen und Verträge abgesichert, dann die Feature-Integration ausgebaut.

1. **Phase 0, Plattform und Versionen:** Zielplattform klären (langlebiger Prozess nötig), installierte Hono- und Datastar-Version feststellen (bei Hono v5 die ausgelagerten `@hono/*`-Runtime-Adapter beachten). Einen minimalen SSE-Endpoint auf der Zielplattform deployen und testen (Laufzeit-, Verbindungslimits, Proxy-Buffering).
2. **Phase 1, Spikes:** Datastar-Wire-Format und offizielles TypeScript-SDK, GET-Signals (und DELETE), `openWhenHidden`, Heartbeat als SSE-Kommentar, Resync-Mechanismus beim Verbinden. `zv` gegen `defineHandler` für die JSON- und Datastar-Fehlerfälle. RPC-Typinferenz mit verketteten Routern, `c.render` und `ContextRenderer`-Augmentation kompilieren.
3. **Phase 2, App-Gerüst:** `createApp(deps)` als testbare Factory, Middleware-Reihenfolge, öffentliche und geschützte Router, verkettete Komposition in `composition/routes.ts`, erste `app.request()`-Tests mit Fakes.
4. **Phase 3, ein vollständiger Slice ohne Realtime:** `send-message` mit Schema, Route-Factory, Authentifizierung und Autorisierung, View, Fehler-Mapping, Route- und Use-Case-Tests.
5. **Phase 4, Realtime lokal:** Envelope-Union, Renderer pro Feature, Registry in `composition/realtime.ts`, Hub mit begrenzter Queue, Stream-Endpoint mit Auth, Heartbeat, Fehlerpfad und Cleanup, Publish nach Commit, Resync beim Verbinden. Tests für mehrere Verbindungen, Reihenfolge und Überlauf.
6. **Phase 5, Skalierung:** Redis-Backplane mit Laufzeitvalidierung der Payloads, Reconnect, Deduplizierung. Outbox und Replay nur dort, wo der Bedarf nachgewiesen ist.
7. **Phase 6, Betrieb:** Graceful Shutdown, Metriken und Logs, Multi-Instance-Tests.

## 11. Vor der Umsetzung zu prüfen

- Zielplattform: Sind dauerhafte SSE-Verbindungen und eine dauerhafte Redis-Subscription dort möglich?
- Installierte Hono-Version (v4 oder v5) und die Verfügbarkeit von `createFactory`, `jsxRenderer`, `ContextRenderer`-Augmentation, `streamSSE` (inklusive Error-Callback) sowie der Runtime-Adapter.
- Wire-Format der Datastar-Events (`datastar-patch-elements`, `datastar-patch-signals`) und Signal-Transport (POST-Body, GET-Query `datastar`, Verhalten bei `DELETE`) gegen die Doku zu Version 1.0.4, oder Einsatz des offiziellen TypeScript-SDK.
- Datastar-Verhalten bei verborgenem Tab (`openWhenHidden`) und beim Reconnect, sowie der konkrete Resync-Mechanismus.
- Ob die Payload der Client Events ausreicht, um Fragmente ohne zusätzliche DB-Zugriffe zu rendern.
- Ob `AppType` und RPC überhaupt gebraucht werden, da die Antworten überwiegend HTML-Fragmente sind (Nutzen vor allem für `testClient`).

## 12. Änderungen gegenüber der ersten Fassung

| Bereich | Änderung |
| --- | --- |
| Renderer-Aggregation | Von `stream.renderers.ts` nach `composition/realtime.ts`. `stream` importiert keine Fachfeatures mehr, die Boundaries-Regel gilt ohne Ausnahme. |
| Hub | Queue pro Verbindung (begrenzt, seriell), synchroner Enqueue, Verbindungslimit, Fehler- und Überlaufpfad. Ersetzt den unawaited `forEach` mit async-Sink. |
| Envelope | Aus der Event-Map abgeleitete diskriminierte Union statt `ClientEnvelope<string, unknown>`. `as never` am Aufrufort entfällt, der verbleibende Cast ist in `createRenderer` gekapselt. Unbekannte Typen werden übersprungen und geloggt. |
| Client-Events | Bleiben in `packages/features` (Application-Verträge), Gesamt-Map in der Composition oder einem Contracts-Package. |
| Event-ID | "eindeutig" statt "monoton". Replay braucht persistenten Verlauf. |
| Validierung | `datastarSignals()` für GET (JSON im Query-Parameter), Verhalten bei DELETE zu prüfen. `defineHandler` korrigiert: existiert, experimentell, Spike-Kandidat. |
| HTML-Brücke | `SafeHtml`-Brand und escapendes Tagged Template statt Konvention. Design-System bleibt bei HTML-Strings. |
| Auth | Öffentliche und geschützte Router getrennt, Autorisierung im Use-Case. |
| Stream-Betrieb | `openWhenHidden`, Heartbeat als SSE-Kommentar (zu prüfen), Resync beim Verbinden, Error-Callback von `streamSSE`, Absender-Ausnahme pro Verbindung statt pro User. |
| Zustellung | Publish nach Commit als Standard. Outbox nur bei Bedarf, Dispatcher als Infrastructure-Worker. |
| Plattform | Zielplattform als Voraussetzung und Phase 0 statt Prüfung am Ende. |
