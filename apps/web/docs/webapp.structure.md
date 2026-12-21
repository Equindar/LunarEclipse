# WebApp-Struktur (apps/web)

Stand: Konzeption. Dieses Dokument ersetzt die generische Vorlage "Vertical Slice Architecture mit Hono" und passt sie an die Clean Architecture, die Event-Driven-Ausrichtung und den Stack des Projekts an.

## 1. Rahmenbedingungen

- Sprache: TypeScript, Monorepo mit Turborepo, Entwicklung in VS Code.
- Architektur: Clean Architecture, Vertical Slice Architecture mit Colocation.
- Event-Driven: PubSub mit typisierten Events, Auslieferung per `hono/streaming` (SSE).
- Views: Hono JSX, Auslieferung über `c.render` (Seiten) und `c.html` (Fragmente). Das Design-System `@lunareclipse/design` liefert HTML-Strings, Datastar übernimmt die Interaktion im Browser.
- Validierung: `zValidator` mit Zod-Schemas.

## 2. Schichtenzuordnung

| Schicht | Ort |
| --- | --- |
| Presentation | `apps/web` (Hono, ausschließlich) |
| Application, Domain | `packages/features` |
| Persistence (Datenbank) | `packages/infrastructure/database` |
| Persistence (Cache, Backplane) | `packages/infrastructure/cache` |

Abhängigkeitsrichtung: `apps/web` -> `packages/features` <- `packages/infrastructure`. Die Application definiert Ports (Repository, EventBus, UnitOfWork, `UserEventPublisher`), Infrastructure implementiert sie. `apps/web/src/composition/container.ts` ist der einzige Ort in der WebApp, der Infrastructure importiert.

## 3. Ordnerstruktur unter apps/web/src

```text
apps/web/
├── public/                              # datastar.js, statische Assets
└── src/
    ├── index.ts                         # Server-Einstieg
    ├── app.ts                           # createApp(container): Middleware, onError, Mounts, AppType
    ├── composition/
    │   └── container.ts                 # Verdrahtung Infrastructure -> Features
    ├── templates/
    │   └── layout.tsx                   # <html>, Head, Datastar-Script, Stream-Init
    ├── shared/
    │   ├── http/
    │   │   ├── env.ts                   # Hono-Env, ContextRenderer-Augmentation
    │   │   ├── validator.ts             # zv(): zValidator mit einheitlichem Fehler-Hook
    │   │   └── error-handler.ts         # Domain-/Application-Fehler -> HTTP
    │   ├── middleware/
    │   │   └── auth.middleware.ts
    │   ├── realtime/
    │   │   ├── user-stream-hub.ts       # Registry userId -> Verbindungen
    │   │   ├── datastar.ts              # patchElements(), patchSignals()
    │   │   └── renderers.ts             # Typ Renderers: ClientEvents -> Patch
    │   └── ui/
    │       └── html.tsx                 # raw()-Brücke für @lunareclipse/design
    └── features/
        ├── chat/
        │   ├── chat.docs.md
        │   ├── chat.routes.ts           # Feature-Router, mountet die Slices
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
            ├── stream.route.ts          # der eine SSE-Endpoint pro User
            ├── stream.renderers.ts      # fasst chat/notification/account zusammen
            └── stream.route.test.ts
```

Weitere Layout-Varianten (z. B. für Authentifizierung) und eine Anpassung der Vercel-Build-Struktur sind aktuell nicht Teil des Konzepts.

## 4. Konventionen

- **Dateinamen:** `<slice>.<rolle>.<ext>` mit den Rollen `route`, `schema`, `view`, `realtime`, `test`, `docs`. Ordner sind kebab-case.
- **Seite oder Fragment:** Views auf Feature-Ebene (`chat.view.tsx`) liefern ganze Seiten über `c.render`. Views auf Slice-Ebene liefern Fragmente über `c.html`.
- **Handler inline in der Route:** Es gibt kein `handler.ts`. Nur so bleiben `c.req.valid()` und die RPC-Typen sauber inferiert. Wird ein Handler lang, wird eine Funktion in derselben Datei extrahiert.
- **Schemas am HTTP-Rand:** `*.schema.ts` prüft nur die Form der Eingabe. Danach mappt die Route auf das Command aus `packages/features`. Fachliche Invarianten liegen in der Domain.
- **Routen als Factories:** Ein Slice bekommt seine Use-Cases als Parameter (`createXRoute(deps)`), kein Service-Locator über `c.var`. Das hält die Typkette intakt und erlaubt Tests mit Fakes.
- **Abhängigkeiten:** `templates` und `shared` importieren keine Features. Features importieren einander nicht, nur `stream` aggregiert die Renderer der anderen Features. Durchgesetzt über `eslint-plugin-boundaries` oder `dependency-cruiser`.
- **Sharing:** Code wandert erst nach `features/<name>/shared` oder `shared/`, wenn mindestens zwei Slices ihn nutzen und dieselbe Regel teilen.
- **Namensschema Events:** `<feature>.<entity>.<vergangenheit>`, z. B. `chat.message.received`, `notification.order.created`, `account.verified`.

## 5. Event-Driven und SSE

### 5.1 Domain Events und Client Events

Domain Events bleiben intern. Was der Client erhält, ist ein eigener Vertrag pro Feature. Ein Subscriber-Slice im Feature übersetzt zwischen beiden.

```ts
// packages/features/src/chat/client-events.ts
export type ChatClientEvents = {
  "chat.message.received": { roomId: string; messageId: string; senderId: string; preview: string };
};

// Gesamtvertrag, zusammengesetzt an einer Stelle (Composition Root oder Contracts-Package)
export type ClientEvents = ChatClientEvents & NotificationClientEvents & AccountClientEvents;
```

### 5.2 Generischer Port

Damit kein Feature ein anderes importieren muss, ist der Port generisch über die Event-Map.

```ts
export interface ClientEnvelope<T extends string = string, P = unknown> {
  id: string;          // monoton, für Last-Event-ID und Deduplizierung
  userId: string;      // Ziel
  type: T;
  occurredAt: string;
  payload: P;
}

export interface UserEventPublisher<M extends Record<string, unknown>> {
  publish<K extends keyof M & string>(userId: string, type: K, payload: M[K]): Promise<void>;
}
```

Infrastructure implementiert den Port einmal (`RedisUserEventPublisher`), die Composition Root reicht dieselbe Instanz an alle Features.

### 5.3 Ein Stream pro User

- Fan-out beim Schreiben: Der Subscriber-Slice löst die Empfänger auf (z. B. Raummitglieder ohne den Absender) und adressiert immer einen User.
- Pro Instanz gibt es eine Backplane-Subscription (Redis) und eine lokale Registry `UserStreamHub` (`userId -> Set<Sink>`).
- Der Client kann keine Topics wählen. Die `userId` stammt aus der Authentifizierung.
- `templates/layout.tsx` öffnet den Stream (`data-init="@get('/stream')"`), kein Feature öffnet einen eigenen.

```ts
// shared/realtime/user-stream-hub.ts
type Sink = (e: ClientEnvelope) => void;

export class UserStreamHub {
  private sinks = new Map<string, Set<Sink>>();

  attach(userId: string, sink: Sink) {
    const set = this.sinks.get(userId) ?? new Set<Sink>();
    set.add(sink);
    this.sinks.set(userId, set);
    return () => {
      set.delete(sink);
      if (set.size === 0) this.sinks.delete(userId);
    };
  }

  dispatch(e: ClientEnvelope) {
    this.sinks.get(e.userId)?.forEach((s) => s(e));
  }
}
```

### 5.4 Renderer: Event-Typ zu Fragment

Jedes Feature liefert die Renderer für seine Events. Die Gesamttabelle ist so typisiert, dass der Compiler einen fehlenden Renderer für ein neues Event meldet.

```ts
// shared/realtime/renderers.ts
export type Renderers = {
  [K in keyof ClientEvents & string]: (payload: ClientEvents[K]) => DatastarPatch | Promise<DatastarPatch>;
};

// features/chat/chat.realtime.tsx
export const chatRenderers = {
  "chat.message.received": (p) =>
    patchElements(<MessageItem message={p} />, { selector: `#room-${p.roomId}-messages`, mode: "append" }),
} satisfies Partial<Renderers>;

// features/stream/stream.renderers.ts
export const renderers: Renderers = { ...chatRenderers, ...notificationRenderers, ...accountRenderers };
```

Die Payload enthält alles, was das Fragment braucht. Gerendert wird pro Empfänger.

### 5.5 Stream-Endpoint

```ts
// features/stream/stream.route.ts (vereinfacht)
export const createStreamRoute = (deps: { hub: UserStreamHub }) =>
  new Hono<Env>().get("/", (c) =>
    streamSSE(c, async (stream) => {
      const detach = deps.hub.attach(c.var.user.id, async (e) => {
        const patch = await renderers[e.type](e.payload as never);
        await stream.writeSSE({ id: e.id, event: patch.event, data: patch.data });
      });
      stream.onAbort(detach);

      while (!stream.aborted) {
        await stream.sleep(15_000);
        await stream.writeSSE({ event: "ping", data: "" });
      }
    }),
  );
```

### 5.6 Zustellung und Konsistenz

- Die Wahrheit liegt in der Datenbank. Chat-Nachrichten und Notifications sind persistent, der Stream ist ein Hinweis-Kanal. Nach einem Reconnect oder einer Seitennavigation lädt die Seite über einen Cursor nach.
- Ein Replay über `Last-Event-ID` mit Redis Streams ist nur nötig, wenn der Stream selbst verlässlich sein muss.
- Pub/Sub garantiert weder Reihenfolge noch Einmaligkeit. Clients deduplizieren über die Envelope-ID.
- Events werden erst nach dem Commit publiziert, bevorzugt über das Outbox-Pattern mit einer Unit of Work in Infrastructure.
- Ein In-Process-Bus erreicht nur Clients derselben Instanz. Ab mehreren Instanzen ist der Redis-Backplane nötig.
- Mehrere Tabs: Pro Tab entsteht eine Verbindung. Ein Stream über alle Tabs erfordert clientseitig einen SharedWorker oder ein Leader-Tab (Web Locks API und `BroadcastChannel`). Die Registry unterstützt mehrere Sinks pro User.
- Der Absender einer Chat-Nachricht erhält das Fragment als HTTP-Antwort und wird beim Fan-out ausgenommen.
- Große Chat-Räume: Fan-out beim Schreiben ist bei kleinen Räumen einfach. Bei sehr großen Räumen kommt ein Raum-Channel mit dynamischem Subscribe in Frage.

## 6. Validierung

```ts
// shared/http/validator.ts
import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodType } from "zod";

export const zv = <S extends ZodType, T extends keyof ValidationTargets>(target: T, schema: S) =>
  zValidator(target, schema, (result, c) => {
    if (result.success) return;
    return c.req.header("Datastar-Request")
      ? c.html(<FormErrors issues={result.error.issues} />, 422)
      : c.json({ error: "validation_failed", issues: result.error.issues }, 422);
  });
```

Datastar sendet Signals bei POST als JSON-Body, bei GET als Query-Parameter `datastar`. Mutierende Slices validieren deshalb mit `zv("json", ...)`.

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

```tsx
// templates/layout.tsx
export const Layout: FC<{ title: string }> = ({ title, children }) => (
  <html lang="de">
    <head>
      <title>{title}</title>
      <script type="module" src="/datastar.js" />
    </head>
    <body data-init="@get('/stream')">{children}</body>
  </html>
);
```

```tsx
// app.ts
app.use("/app/*", jsxRenderer(({ children, title }) => <Layout title={title}>{children}</Layout>));

// chat.routes.ts
.get("/", (c) => c.render(<ChatView user={c.var.user} />, { title: "Chat" }))
```

Der Typ von `title` wird in `shared/http/env.ts` über eine `ContextRenderer`-Augmentation deklariert.

Design-System-Komponenten sind HTML-Strings und werden über `shared/ui/html.tsx` eingebunden:

```tsx
import { raw } from "hono/html";
export const Html = ({ html }: { html: string }) => <>{raw(html)}</>;
```

`raw()` escaped nichts. Nutzereingaben müssen die Design-System-Funktionen intern über `escapeHtml` führen.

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

- Routen: `createXRoute(fakes).request(...)` oder der typisierte `testClient`.
- Views und Renderer: reine Funktionen, keine Mocks.
- Use-Case-Tests gehören in `packages/features`, nicht in die WebApp.

## 9. Abweichungen von der ursprünglichen VSA-Vorlage

| Vorlage | Korrektur |
| --- | --- |
| `defineHandler` aus `hono/handler` | Existiert nach aktuellem Kenntnisstand nicht. Typen laufen über `createFactory().createHandlers()` oder Inline-Handler mit `zValidator`. |
| Separates `handler.ts` mit gespreadetem Array | Verliert Pfad- und RPC-Typinferenz. Handler stehen inline in der Route. |
| Fehlender Domain-Router | Pro Feature ein `<feature>.routes.ts`, der die Slices mountet. |
| Use-Case mit direktem DB-Zugriff | Verletzt die Dependency Rule. Use-Cases nutzen Ports, Infrastructure implementiert sie. |
| Kein Domain-Layer | Domain (Entities, Value Objects, Domain Events) liegt in `packages/features`. |
| `shared/db`, `shared/errors` in der App | DB nach `packages/infrastructure/database`, Domain-Fehler nach `packages/features`, nur das HTTP-Mapping bleibt in `apps/web`. |
| Orchestrierung im Handler | Handler übersetzt nur HTTP in Command und Ergebnis in Response. Orchestrierung liegt in Application. |
| `test.ts` | `*.test.ts`, damit Vitest die Dateien findet. |
| Keine Events, kein SSE | Siehe Abschnitt 5. |

## 10. Vor der Umsetzung zu prüfen

- Wire-Format der Datastar-Events (`datastar-patch-elements`, `datastar-patch-signals`) und Signal-Transport (POST-Body, GET-Query `datastar`) gegen die Doku zu Version 1.0.4. Alternativ das offizielle TypeScript-SDK von Datastar verwenden.
- Hono-APIs (`createFactory`, `jsxRenderer`, `ContextRenderer`-Augmentation, `streamSSE`) gegen die installierte Hono-Version.
- Ob die Payload der Client Events ausreicht, um Fragmente ohne zusätzliche DB-Zugriffe zu rendern.
