# WebApp-Struktur (apps/web)

Stand: Konzeption, Version 3 (21.12.2026), überarbeitet nach dem Review vom 21.12.2026 zu Version 2 (19.12.2026). Dieses Dokument ersetzt die generische Vorlage "Vertical Slice Architecture mit Hono" und passt sie an die Clean Architecture, die Event-Driven-Ausrichtung und den Stack des Projekts an. Die Änderungen gegenüber Version 2 stehen in Abschnitt 12.

## 1. Rahmenbedingungen

- Sprache: TypeScript, Monorepo mit Turborepo, Entwicklung in VS Code.
- Architektur: Clean Architecture, Vertical Slice Architecture mit Colocation.
- Event-Driven: PubSub mit typisierten Events, Auslieferung per `hono/streaming` (SSE).
- Hono: Version 4.x, Mindestversion 4.6.0. Die SSE-Grundmuster (`streamSSE`, `writeSSE`, `onAbort`, `aborted`, `sleep`) sind mit Hono 4.13 belegt. Alles darüber hinaus (roher `stream.write`, Error-Callback von `streamSSE`, gesetzte Response-Header) wird gegen die installierte Version im Spike geprüft. Aussagen zu Hono v5 sind nicht Teil dieses Konzepts.
- Datastar: Version 1.0.4.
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
    ├── index.ts                         # Server-Einstieg, Graceful Shutdown
    ├── app.ts                           # createApp(deps): Middleware, onError, Mounts, AppType
    ├── composition/
    │   ├── container.ts                 # Verdrahtung Infrastructure -> Features
    │   ├── routes.ts                    # setzt Feature-Router verkettet zusammen
    │   └── realtime.ts                  # erzeugt Hub und Renderer-Registry, aggregiert Feature-Renderer
    ├── templates/
    │   └── layout.tsx                   # <html>, Head, Datastar-Script, optionale Stream-Init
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
        │   ├── get-messages/            # liefert auch den Resync-Abgleich (Cursor)
        │   └── shared/                  # nur wenn mindestens zwei Slices es brauchen
        ├── notification/
        ├── account/
        └── stream/                      # eigenes Feature, reine Presentation, ohne Domain
            ├── stream.docs.md
            ├── stream.route.ts          # der eine SSE-Endpoint pro User (Tab)
            └── stream.route.test.ts
```

Weitere Layout-Varianten (z. B. für Authentifizierung) und eine Anpassung der Vercel-Build-Struktur sind aktuell nicht Teil des Konzepts. Das Layout kennt bis dahin nur den Schalter `stream` (Abschnitt 7).

Diese Struktur ist ein Zielbild. Dateien und Abstraktionen entstehen erst, wenn sie gebraucht werden. Das generische Realtime-Gerüst wird aus dem ersten konkreten Anwendungsfall (Chat) heraus stabilisiert (Abschnitt 10).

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
- **Renderer eng typisieren:** Jedes Feature typisiert seine Renderer-Map exakt auf die eigenen Client Events (`RendererMap<ChatClientEvents>`), nicht auf die Gesamt-Map. Ein Feature kann so keine fremden Events registrieren.
- **Namensschema Events:** `<feature>.<entity>.<vergangenheit>`, z. B. `chat.message.received`, `notification.order.created`, `account.verified`. Bedeutung der Endungen: `created`, `updated`, `deleted` für Änderungen einer Ressource, `received` für den Eingang beim Empfänger, `verified` für das Erreichen eines Zustands. Domain Events und Client Events müssen weder Namen noch Payload teilen.

## 5. Event-Driven und SSE

### 5.1 Domain Events und Client Events

Domain Events bleiben intern. Was der Client erhält, ist ein eigener Vertrag pro Feature. Ein Subscriber-Slice (Application-Handler) im Feature übersetzt zwischen beiden, ermittelt die Empfänger und prüft Berechtigungen. Die Application kennt dabei weder Datastar noch HTML. Die Redis-Subscription und die technische Zustellung bleiben in Infrastructure.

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

Neben Client Events gibt es serverseitig erzeugte Steuernachrichten (`hello`, `resync`, `ping`). Sie sind keine Fachereignisse, gehören nicht in `ClientEvents` und werden nur vom Hub und der Stream-Route erzeugt (Abschnitt 5.4).

### 5.2 Envelope, Port und Origin-Kontext

Die Envelope ist aus der Event-Map abgeleitet. Dadurch bleibt die Korrelation von `type` und `payload` erhalten, und ein Chat-Event kann nicht mit einer Account-Payload erzeugt werden. Als Einschränkung der Map genügt `object`. `Record<string, unknown>` lehnt Interfaces ohne Index-Signatur ab.

```ts
// packages/features/src/shared/client-envelope.ts (neutral, von Infrastructure und Web genutzt)
export type ClientEnvelope<M extends object> = {
  [K in keyof M & string]: {
    id: string;                      // eindeutig, für Deduplizierung
    userId: string;                  // Ziel
    type: K;
    occurredAt: string;
    payload: M[K];
    excludeConnectionId?: string;    // technische Zustelloption, nicht Teil der Fach-Payload
  };
}[keyof M & string];

export interface PublishOptions {
  /** Verbindung, die beim Fan-out ausgelassen wird (typischerweise die sendende). */
  excludeConnectionId?: string;
}

export interface UserEventPublisher<M extends object> {
  publish<K extends keyof M & string>(
    userId: string,
    type: K,
    payload: M[K],
    options?: PublishOptions,
  ): Promise<void>;
}
```

Hinweise:

- Die `id` ist eindeutig, aber nicht automatisch monoton oder chronologisch. Für Deduplizierung genügt das. Geordnete Verarbeitung oder Replay brauchen eine eigene Strategie (siehe 5.8).
- Infrastructure implementiert den Port einmal (`RedisUserEventPublisher`), die Composition Root reicht dieselbe Instanz an alle Features.
- Alles, was über Redis hereinkommt, wird beim Eintritt mit Zod validiert. TypeScript-Typen prüfen keine Netzwerkdaten.
- Publish-Fehler brechen den Request nicht ab. Der Publisher loggt sie. Ein verlorener Hinweis wird über die Resync-Auslöser aus 5.7 ausgeglichen, nicht durch Wiederholung im Request-Pfad.

**Origin-Kontext für die Absender-Ausnahme.** Die Connection-ID ist nur in der HTTP-Route bekannt, publiziert wird aber im Application-Subscriber. Der Weg:

1. Der Server vergibt die Connection-ID beim Öffnen des Streams und schickt sie per `hello` als Signal `connectionId` an den Client (5.4). Das Signal darf keinen Unterstrich als Präfix tragen, weil Datastar Signale mit Unterstrich standardmäßig nicht an den Server sendet.
2. Mutierende Requests tragen `connectionId` damit automatisch im Signal-Body. Die Route validiert die Form (`z.string().uuid().optional()`) und prüft über `isOwnConnection(userId, connectionId)` (aus der Composition, implementiert vom Hub), dass die Verbindung zum eigenen User gehört. Ein Wert, der nicht passt, wird verworfen, nicht als Fehler behandelt.
3. Die Route übergibt `origin: { connectionId }` als technischen Kontext am Command. Das Domain Event trägt ihn als Metadatum, der Subscriber reicht ihn als `excludeConnectionId` an `publish` weiter. Er ist kein Fachfeld und erscheint nicht in der Client-Event-Payload.

### 5.3 Ein Stream pro User (Tab)

- Fan-out beim Schreiben: Der Subscriber-Slice löst die Empfänger auf (z. B. Raummitglieder) und adressiert immer einen User.
- Pro Instanz gibt es eine Backplane-Subscription (Redis) und eine lokale Registry `UserStreamHub` (`userId -> Set<Verbindung>`).
- Der Client kann keine Topics wählen. Die `userId` stammt aus der Authentifizierung.
- `templates/layout.tsx` öffnet den Stream nur auf authentifizierten Seiten, kein Feature öffnet einen eigenen.
- Optionen des Clients: `openWhenHidden: true`, weil Datastar bei `@get` die Verbindung sonst schließt, sobald der Tab im Hintergrund liegt. Außerdem `retry: 'always'`. Datastars Default `'auto'` wiederholt nur bei Netzwerkfehlern. Ein sauberes Serverende (Shutdown, absichtliches Schließen) führt damit zu keinem Reconnect. `'always'` wiederholt bei allen Antworten außer 204 und Weiterleitungen, also auch bei 401. Wiederholungsgrenzen (`retryMaxCount`, `retryInterval`) und das Verhalten bei abgelaufener Session sind im Spike festzulegen.
- Das Verbindungslimit pro User (`maxConnectionsPerUser`) gilt pro Prozessinstanz, nicht global. Bei mehreren Instanzen kann ein User das Limit mehrfach ausschöpfen. Ein globales Limit bräuchte verteilte Koordination (Redis) und wird nur bei nachgewiesenem Bedarf eingeführt.

### 5.4 Hub, Verbindung und Steuernachrichten

Der Hub verteilt nur. Er kennt weder Datastar noch Hono-Stream-Objekte. Jede Verbindung besitzt eine begrenzte, serielle Queue. `dispatch` legt Items synchron in die Queues und wartet auf nichts, ein langsamer Client bremst weder den Publisher noch andere Verbindungen.

Alle Schreibvorgänge einer Verbindung laufen durch dieselbe Queue: Fachevents, `hello`, `resync` und der Heartbeat (`ping`). Es gibt keinen zweiten Schreibpfad. Ein hängender Schreibvorgang blockiert die Queue, und ein Schreib-Timeout schließt die Verbindung. Dadurch erkennt der Heartbeat hängende Clients ebenfalls.

Überlauf: Läuft die Queue voll, wird sie geleert und genau ein `resync` eingereiht. Die Verbindung bleibt bestehen, der Client gleicht seinen Stand ab. Geschlossen wird nur bei Schreibfehler, Timeout oder Abbruch.

```ts
// shared/realtime/user-stream-hub.ts (Skizze)
export type ResyncReason = "connect" | "overflow" | "backplane" | "visibility";

export type ControlItem =
  | { kind: "hello"; connectionId: string }
  | { kind: "resync"; reason: ResyncReason }
  | { kind: "ping" };

export type StreamItem<E> = { kind: "event"; event: E } | ControlItem;

type Deliver<E> = (item: StreamItem<E>) => Promise<void>;

export class StreamConnection<E> {
  private queue: StreamItem<E>[] = [];
  private draining = false;
  private closed = false;

  constructor(
    readonly id: string,
    private readonly deliver: Deliver<E>,
    private readonly opts: {
      maxQueue: number;
      writeTimeoutMs: number;
      onClose: () => void;                  // Cleanup in der Route (idempotent)
      onError: (err: unknown) => void;      // Logging
    },
  ) {}

  enqueue(item: StreamItem<E>): void {
    if (this.closed) return;
    if (this.queue.length >= this.opts.maxQueue) {
      // Überlauf: verwerfen und einmalig neu synchronisieren
      this.queue = [{ kind: "resync", reason: "overflow" }];
    } else if (item.kind === "resync" && this.queue.some((i) => i.kind === "resync")) {
      return;                               // ein ausstehendes resync genügt
    } else {
      this.queue.push(item);
    }
    void this.drain();
  }

  /** Idempotent. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.queue.length = 0;
    this.opts.onClose();
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (!this.closed) {
        const next = this.queue.shift();
        if (next === undefined) break;
        try {
          await this.withTimeout(this.deliver(next));
        } catch (err) {
          if (!this.closed) this.opts.onError(err);   // Fehler nach Abbruch sind erwartbar
          this.close();
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private async withTimeout(p: Promise<void>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("write_timeout")), this.opts.writeTimeoutMs);
    });
    try {
      await Promise.race([p, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

export class UserStreamHub<E extends { userId: string; excludeConnectionId?: string }> {
  private connections = new Map<string, Set<StreamConnection<E>>>();

  /** Limit gilt pro Prozessinstanz. */
  constructor(private readonly maxConnectionsPerUser = 5) {}

  /** Liefert eine idempotente Detach-Funktion oder null, wenn das Limit erreicht ist. */
  attach(userId: string, connection: StreamConnection<E>): (() => void) | null {
    const set = this.connections.get(userId) ?? new Set<StreamConnection<E>>();
    if (set.size >= this.maxConnectionsPerUser) return null;
    set.add(connection);
    this.connections.set(userId, set);

    let detached = false;
    return () => {
      if (detached) return;
      detached = true;
      connection.close();
      set.delete(connection);
      // Nur den eigenen Eintrag entfernen, nicht ein inzwischen neu angelegtes Set
      if (set.size === 0 && this.connections.get(userId) === set) {
        this.connections.delete(userId);
      }
    };
  }

  /** Gehört die Verbindung zu diesem User (Prüfung der vom Client gemeldeten connectionId)? */
  isOwnConnection(userId: string, connectionId: string): boolean {
    for (const c of this.connections.get(userId) ?? []) if (c.id === connectionId) return true;
    return false;
  }

  dispatch(event: E): void {
    for (const connection of this.connections.get(event.userId) ?? []) {
      if (connection.id !== event.excludeConnectionId) {
        connection.enqueue({ kind: "event", event });
      }
    }
  }

  /** Nach Backplane-Unterbrechung: alle lokalen Verbindungen zum Abgleich auffordern. */
  broadcastResync(reason: ResyncReason): void {
    for (const set of this.connections.values()) {
      for (const connection of set) connection.enqueue({ kind: "resync", reason });
    }
  }
}
```

Hinweise:

- Der frühere Fehler (doppeltes `detach` löschte den Map-Eintrag einer inzwischen neu verbundenen Verbindung) ist durch das Idempotenz-Flag und den Identitätsvergleich des Sets behoben. Dafür gibt es einen Regressionstest (Abschnitt 8).
- `close()` bricht einen bereits laufenden Schreibvorgang nicht aktiv ab. Er endet durch Timeout oder durch den Abbruch des Streams. Ein Fehler nach `close()` wird nicht mehr als Fehler geloggt. Ein `AbortController` ist nur nötig, falls sich im Spike zeigt, dass Schreibvorgänge nach Abbruch nicht von selbst enden.
- Festzulegen sind: maximale Queue-Größe, Schreib-Timeout, Heartbeat-Intervall. Eine unbegrenzte Ansammlung von Events oder Promises ist nicht zulässig.
- Die Queue garantiert FIFO in Empfangsreihenfolge, keine fachliche Ereignisreihenfolge (siehe 5.8).

### 5.5 Renderer: Event-Typ zu Fragment

Jedes Feature liefert die Renderer für seine Events. Die Gesamttabelle ist so typisiert, dass der Compiler einen fehlenden Renderer für ein neues Event meldet. Die Aggregation geschieht in `composition/realtime.ts`, nicht im Stream-Feature.

```ts
// shared/realtime/renderers.ts (generisch, importiert kein Feature)
export type RendererMap<M extends object> = {
  [K in keyof M & string]: (payload: M[K]) => DatastarPatch | Promise<DatastarPatch>;
};

// Der einzige unvermeidbare Cast (korrelierte Union) sitzt gekapselt hier, nicht an der Aufrufstelle.
export const createRenderer =
  <M extends object>(map: RendererMap<M>, onUnknown: (type: string) => void) =>
  async (event: ClientEnvelope<M>): Promise<DatastarPatch | null> => {
    const render = (map as Record<string, ((p: unknown) => DatastarPatch | Promise<DatastarPatch>) | undefined>)[event.type];
    if (!render) {
      onUnknown(event.type);   // unbekannter Typ (z. B. Versionsversatz): überspringen und loggen
      return null;
    }
    return render(event.payload);
  };

// Objekt-Spread überschreibt doppelte Schlüssel still. Diese Prüfung läuft beim Start.
export const assertDisjointRenderers = (...maps: object[]): void => {
  const seen = new Set<string>();
  for (const map of maps) {
    for (const key of Object.keys(map)) {
      if (seen.has(key)) throw new Error(`duplicate renderer registration: ${key}`);
      seen.add(key);
    }
  }
};

// features/chat/chat.realtime.tsx: exakt auf die eigenen Events typisiert
export const chatRenderers = {
  "chat.message.received": (p) =>
    patchElements(<MessageItem message={p} />, { selector: `#room-${p.roomId}-messages`, mode: "append" }),
} satisfies RendererMap<ChatClientEvents>;

// composition/realtime.ts
assertDisjointRenderers(chatRenderers, notificationRenderers, accountRenderers);
const renderers: RendererMap<ClientEvents> = { ...chatRenderers, ...notificationRenderers, ...accountRenderers };
export const render = createRenderer(renderers, (type) => logger.warn("unknown client event", { type }));
```

Die Spread-Zuweisung an `RendererMap<ClientEvents>` prüft die Vollständigkeit zur Compile-Zeit. Die Laufzeitprüfung ergänzt, was der Compiler bei überlappenden Schlüsseln nicht meldet.

Die Payload enthält alles, was das Fragment braucht. Gerendert wird pro Empfänger.

Steuernachrichten rendert `composition/realtime.ts` ebenfalls, über eine kleine Funktion `renderControl`:

- `hello`: setzt das Signal `connectionId` und löst den ersten Abgleich aus.
- `resync`: ändert das Signal `_resyncToken` (neuer Wert pro Auslösung). Das Signal trägt Unterstrich, weil es nur clientseitig gebraucht wird.
- `ping`: wird nicht gerendert, sondern als SSE-Kommentar geschrieben (5.6).

Die Views der Features reagieren auf `_resyncToken` mit ihren eigenen `@get`-Requests (5.8). Der Stream-Endpoint bleibt dadurch generisch und kennt keine Fachlichkeit.

### 5.6 Stream-Endpoint

Die Route ist generisch über den Envelope-Typ und importiert keine Fachfeatures. Hub, `renderEvent` und `renderControl` werden injiziert. Aufräumen läuft über genau eine idempotente Funktion, die von Abbruch, Fehler, Timeout und normalem Ende gleichermaßen aufgerufen wird.

```ts
// features/stream/stream.route.ts (vereinfacht)
export const createStreamRoute = <E extends { id: string; userId: string; excludeConnectionId?: string }>(deps: {
  hub: UserStreamHub<E>;
  renderEvent: (event: E) => Promise<DatastarPatch | null>;
  renderControl: (item: Exclude<ControlItem, { kind: "ping" }>) => DatastarPatch;
  logger: Logger;
  config: { maxQueue: number; writeTimeoutMs: number; heartbeatMs: number };
}) =>
  new Hono<Env>().get("/", (c) => {
    const userId = c.var.user.id;   // ausschließlich aus dem Auth-Kontext
    return streamSSE(
      c,
      async (stream) => {
        let end!: () => void;
        const ended = new Promise<void>((resolve) => (end = resolve));

        let cleaned = false;
        let detach: (() => void) | null = null;
        let heartbeat: ReturnType<typeof setInterval> | undefined;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          clearInterval(heartbeat);
          detach?.();
          end();
        };

        const connection = new StreamConnection<E>(
          crypto.randomUUID(),
          async (item) => {
            if (item.kind === "ping") {
              await stream.write(": keepalive\n\n");          // SSE-Kommentar, im Spike gegen Datastar prüfen
              return;
            }
            const patch = item.kind === "event" ? await deps.renderEvent(item.event) : deps.renderControl(item);
            if (!patch) return;
            await stream.writeSSE({
              id: item.kind === "event" ? item.event.id : undefined,
              event: patch.event,
              data: patch.data,
            });
          },
          {
            maxQueue: deps.config.maxQueue,
            writeTimeoutMs: deps.config.writeTimeoutMs,
            onClose: cleanup,
            onError: (err) => deps.logger.error("stream delivery failed", { err }),
          },
        );

        detach = deps.hub.attach(userId, connection);
        if (!detach) { cleanup(); return ended; }            // Limit erreicht

        stream.onAbort(cleanup);

        // Erst registrieren, dann hello senden. hello löst den Abgleich aus, Events ab hier landen in der Queue.
        connection.enqueue({ kind: "hello", connectionId: connection.id });
        heartbeat = setInterval(() => connection.enqueue({ kind: "ping" }), deps.config.heartbeatMs);

        try { await ended; } finally { cleanup(); }
      },
      async (err) => { deps.logger.error("sse stream error", { err }); },   // Fehler nach Beginn der Response
    );
  });
```

Hinweise:

- Nach Beginn der Response erreicht ein Fehler `app.onError` nicht mehr. Der Error-Callback von `streamSSE` übernimmt Logging. Das Aufräumen übernimmt `cleanup`.
- Der Heartbeat läuft durch die Queue und teilt sich den Schreibpfad mit den Events. Ein Timer-Aufruf ohne Fehlerbehandlung existiert nicht mehr.
- Das Wire-Format der Datastar-Events (Eventnamen, zeilenweise Präfixe in `data`) wird nicht selbst abgeleitet. Bevorzugt wird das offizielle TypeScript-SDK.
- Aus der Hono-Dokumentation und Beispielen belegt sind `streamSSE`, `writeSSE`, `onAbort`. Ob der rohe `stream.write` für Kommentare und der dritte Parameter von `streamSSE` in der installierten 4.x-Version wie skizziert funktionieren, ist im Spike zu prüfen. Dort auch festhalten, welche Response-Header Hono selbst setzt.

### 5.7 Zustellung und Konsistenz

- Die Wahrheit liegt in der Datenbank. Chat-Nachrichten und Notifications sind persistent, der Stream ist ein Hinweis-Kanal. Der Client gleicht seinen Stand per Cursor ab (5.8).
- Events werden erst nach dem Commit publiziert (Hook nach Transaktionsende). Das verhindert Events für nicht committete Daten.
- Zustellsemantik: Backplane und Dispatcher können Events mehrfach zustellen. Clients und Konsumenten deduplizieren über die Envelope-ID. Pub/Sub garantiert weder Reihenfolge noch Einmaligkeit noch Historie.
- Replay: `Last-Event-ID` allein implementiert kein Replay. Replay braucht einen persistenten Verlauf (z. B. Redis Streams) und eine Cursor-Auswertung. Er wird nur gebaut, wenn der Stream selbst verlässlich sein muss.
- Ein In-Process-Bus erreicht nur Clients derselben Instanz. Ab mehreren Instanzen ist der Redis-Backplane nötig.
- Mehrere Tabs: Pro Tab entsteht eine Verbindung, die Registry unterstützt mehrere Verbindungen pro User. SharedWorker, Leader-Tab (Web Locks, `BroadcastChannel`) sind spätere Optimierungen.
- Absender: Der sendende Tab erhält das Fragment als HTTP-Antwort. Beim Fan-out wird die sendende Verbindung ausgelassen (`excludeConnectionId`), nicht der ganze User, damit weitere Tabs und Geräte des Absenders die Nachricht erhalten. Der Transportweg der ID steht in 5.2.
- Große Chat-Räume: Fan-out beim Schreiben ist bei kleinen Räumen einfach. Bei sehr großen Räumen kommt ein Raum-Channel mit dynamischem Subscribe in Frage.

**Verlorene Hinweise bei offener Verbindung.** Ein Hinweis kann verloren gehen, während die Verbindung offen bleibt: Publish nach Commit schlägt fehl, oder die Redis-Subscription war kurz getrennt (Pub/Sub puffert nichts). Der Client merkt das nicht. Deshalb reicht "beim nächsten Reconnect nachladen" nicht. Der Abgleich wird aus diesen Gründen ausgelöst:

| Auslöser | Quelle | `reason` |
| --- | --- | --- |
| Verbindungsaufbau (auch nach Reconnect) | `hello` unmittelbar nach dem Registrieren | `connect` |
| Redis-Subscription nach Unterbrechung wieder aktiv | Infrastructure-Callback ruft `hub.broadcastResync("backplane")` | `backplane` |
| Queue-Überlauf einer Verbindung | `StreamConnection` | `overflow` |
| Tab wird wieder sichtbar | Clientseitiges `visibilitychange` (Datastar-Ausdruck am Layout), setzt `_resyncToken` lokal | `visibility` |

Ein zeitgesteuerter Abgleich kommt nur dazu, wenn diese vier Auslöser im Betrieb nicht genügen.

**Zustellgarantie pro Kategorie.** Nicht jedes Event braucht dieselbe Garantie:

| Kategorie | Beispiel | Garantie |
| --- | --- | --- |
| UI-Hinweis | `chat.message.received` | Best Effort, Ausgleich über Resync |
| Persistenter Zähler/Liste | Notifications, Badge-Zähler | Datenbank ist Wahrheit, Resync lädt neu |
| Folgenreich bei Verlust | E-Mail-Versand, Integrationen | Outbox in derselben Transaktion plus Dispatcher-Worker (Infrastructure) |

Wo eine Outbox eingesetzt wird, gehört der Dispatcher in einen Infrastructure-Worker, nicht in Handler oder Stream-Route.

### 5.8 Resync- und Cursor-Vertrag

Der Stream selbst liefert beim Resync keine Fachdaten. Er sendet nur das Signal. Jedes Feature gleicht seinen Teil über einen eigenen Slice ab.

Ablauf beim Verbindungsaufbau:

1. Die Verbindung wird im Hub registriert. Ab hier landen Events in der Queue.
2. `hello` setzt `connectionId` und `_resyncToken`.
3. Die Views der Features reagieren auf die Änderung von `_resyncToken` mit einem `@get` an ihren Abgleich-Slice (z. B. `get-messages`) und senden dabei ihren letzten bekannten Cursor.
4. Der Slice liefert alles nach dem Cursor, als Fragment, sortiert nach dem Cursor.

Dadurch kann zwischen Abfrage und Registrierung kein Event verloren gehen. Die genaue Datastar-Syntax für "auf Signaländerung mit `@get` reagieren" ist im Spike festzulegen.

Festzulegen pro Feature:

- **Scope des Cursors:** Chat pro Raum, Notifications pro User.
- **Ordnung:** Ein Cursor ist keine UUID. UUIDs sind eindeutig, aber nicht chronologisch. Für Chat ist eine Sequenz pro Raum nötig. Sequenzen aus der Datenbank werden nicht in Commit-Reihenfolge sichtbar, eine spät committende Transaktion mit kleinerer Nummer würde von `WHERE seq > cursor` übersprungen. Zwei Lösungen stehen zur Wahl: Vergabe der Nummer unter Zeilensperre des Raums (serialisiert die Schreiber pro Raum), oder ein Überlappungsfenster beim Abgleich mit Deduplizierung. Die Entscheidung fällt im Spike mit Chat.
- **Deduplizierung:** Fragmente tragen stabile Element-IDs (z. B. `msg-<messageId>`). Ein Event, das während des Abgleichs eintrifft, kann eine Nachricht betreffen, die der Abgleich schon geliefert hat. Der Modus `append` ist nicht idempotent. Die Strategie (Prüfung per stabiler ID, oder Abgleich ersetzt die ganze Liste) wird im Spike festgelegt. Das mögliche Duplikatfenster ist als bekanntes Risiko vermerkt.
- **Anzeigereihenfolge:** Die Reihenfolge im Hub ist FIFO in Empfangsreihenfolge, nicht fachlich. Maßgeblich ist die Sortierung nach Cursor. Nach einem Abgleich zählt der Datenbankstand, nicht die Event-Reihenfolge.

### 5.9 Betrieb

- Authentifizierung vor dem Stream-Aufbau, Verbindungslimit pro User und Instanz (und ggf. pro IP).
- Antwort-Header `Cache-Control: no-cache`, Proxy-Buffering für den Stream-Pfad deaktivieren (z. B. `X-Accel-Buffering: no`). Welche Header Hono selbst setzt, wird im Spike geprüft, fehlende werden ergänzt.
- Heartbeat-Intervall, Schreib-Timeout und Client-Reconnect (`retry`-Optionen) aufeinander abstimmen.
- Redis-Reconnect mit erneuter Subscription, danach `hub.broadcastResync("backplane")`.
- Graceful Shutdown: Verbindungen schließen. Clients verbinden sich dank `retry: 'always'` neu und gleichen per `hello` ab. Ohne diese Option bliebe der Client nach dem Close dauerhaft getrennt.
- Logs und Metriken (aktive Verbindungen, Queue-Länge, Zustellfehler, Timeouts, Resyncs nach Grund, Reconnects) ergänzen, sobald der Betrieb es verlangt.
- Laufzeit- und Verbindungslimits der Zielplattform sind vor der Umsetzung zu verifizieren.

## 6. Validierung

```tsx
// shared/http/validator.ts
import { zValidator } from "@hono/zod-validator";
import { validator } from "hono/validator";
import type { Context, ValidationTargets } from "hono";
import type { ZodType, output } from "zod";

// Statuscode für Validierungsfehler bei Datastar-Requests. Ob Datastar den HTML-Body einer
// Antwort mit Status >= 400 in die Seite patcht, ist im Spike zu prüfen. Falls nicht: 200 verwenden.
const DATASTAR_ERROR_STATUS = 422;

type FailOptions = { errorTarget?: string };

const fail = (c: Context, issues: unknown[], opts: FailOptions = {}) =>
  c.req.header("Datastar-Request")
    ? c.html(<FormErrors id={opts.errorTarget ?? "form-errors"} issues={issues} />, DATASTAR_ERROR_STATUS)
    : c.json({ error: "validation_failed", issues }, 422);

export const zv = <S extends ZodType, T extends keyof ValidationTargets>(
  target: T,
  schema: S,
  opts: FailOptions = {},
) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) return fail(c, result.error.issues, opts);
  });

// Für Datastar-GET (und DELETE): Signals stehen JSON-kodiert im Query-Parameter "datastar".
export const datastarSignals = <S extends ZodType>(schema: S, opts: FailOptions = {}) =>
  validator("query", (value, c) => {
    let raw: unknown;
    try {
      raw = JSON.parse(String(value.datastar ?? ""));
    } catch {
      return fail(c, [{ message: "invalid_datastar_signals" }], opts);
    }
    const result = schema.safeParse(raw);
    return result.success ? (result.data as output<S>) : fail(c, result.error.issues, opts);
  });
```

Regeln:

- Datastar sendet Signals bei GET als JSON im Query-Parameter `datastar`, bei POST als JSON-Body. Mutierende Slices validieren mit `zv("json", ...)`. Lesende Slices mit `@get` verwenden `datastarSignals(...)`, denn `zValidator("query", ...)` parst den JSON-String nicht.
- Ob `DELETE` die Signals wie GET im Query-Parameter trägt, wird mit der eingesetzten Datastar-Version separat getestet (GET und DELETE getrennt) und die Transportregeln stehen in `validator.ts` als Kommentar. Die SDKs behandeln es so, die Doku-Seite nennt nur GET.
- **Fehlerziel pro Formular:** `FormErrors` rendert ein Element mit der übergebenen `id`. Datastar ersetzt das Element mit gleicher ID. Jedes Formular legt dafür einen eigenen Fehlerbereich fest (`errorTarget`), damit Fehler mehrerer Formulare auf derselben Seite nicht im falschen Bereich erscheinen. Der Patch-Modus ist pro Slice festzulegen.
- Fehlerantworten für Datastar-Requests sind HTML-Fragmente, für alle anderen JSON. Fehlerdetails geben keine internen Informationen oder Secrets preis.
- `defineHandler` gehört nach aktuellem Stand nicht zu Hono 4.x und ist daher kein Bestandteil dieses Konzepts. Basis bleibt `zValidator` mit `zv`. Bei einem späteren Hono-Upgrade wird das neu bewertet.

## 7. Routen, Templates und Views

```ts
// features/chat/send-message/send-message.route.ts
export const createSendMessageRoute = (deps: {
  sendMessage: SendMessage;
  isOwnConnection: (userId: string, connectionId: string) => boolean;
}) =>
  new Hono<Env>().post("/", zv("json", sendMessageSchema, { errorTarget: "send-message-errors" }), async (c) => {
    const { roomId, text, connectionId } = c.req.valid("json");
    const userId = c.var.user.id;
    const origin = connectionId && deps.isOwnConnection(userId, connectionId) ? { connectionId } : undefined;
    const message = await deps.sendMessage({ roomId, text, senderId: userId, origin });
    return c.html(<MessageItem message={message} />, 201);
  });
```

```ts
// features/chat/chat.routes.ts: geschützter Feature-Router, verkettet
export const createChatRoutes = (deps: ChatDeps) =>
  new Hono<Env>()
    .use("*", authMiddleware)
    .get("/", (c) => c.render(<ChatView user={c.var.user} />, { title: "Chat" }))
    .route("/messages", createSendMessageRoute({
      sendMessage: deps.sendMessage,
      isOwnConnection: deps.isOwnConnection,
    }));
```

```tsx
// templates/layout.tsx: fachlich neutral, Daten kommen explizit von der Route
// Der Stream wird nur geöffnet, wenn die Seite authentifiziert ist.
type LayoutProps = { title: string; stream: boolean };

const STREAM_INIT = "@get('/stream', {openWhenHidden: true, retry: 'always'})";  // Optionen im Spike festlegen

export const Layout: FC<LayoutProps> = ({ title, stream, children }) => (
  <html lang="de">
    <head>
      <title>{title}</title>
      <script type="module" src="/datastar.js" />
    </head>
    <body data-init={stream ? STREAM_INIT : undefined}>{children}</body>
  </html>
);
```

```tsx
// app.ts: der Renderer für /app/* gehört zu den geschützten Seiten
app.use("/app/*", jsxRenderer(({ children, title }) => <Layout title={title} stream>{children}</Layout>));
```

Die bedingte Attributausgabe (`undefined` lässt das Attribut weg) ist mit der eingesetzten Hono-JSX-Version zu testen. Öffentliche Seiten bekommen ein eigenes Layout oder `stream={false}`, sobald Layout-Varianten Teil des Konzepts sind.

Der Typ von `title` wird in `shared/http/env.ts` über eine `ContextRenderer`-Augmentation deklariert. Die Augmentation bleibt schmal und deklariert nur die tatsächlich benötigten Render-Optionen. Views bleiben Presentation: kein Datenbankzugriff, keine Use-Case-Orchestrierung.

Design-System-Komponenten liefern HTML-Strings vom gebrandeten Typ `SafeHtml`. Die Brücke akzeptiert nur diesen Typ:

```ts
// packages/design: gebrandeter Typ, Tagged Template escaped Interpolationen standardmäßig
declare const safeBrand: unique symbol;
export type SafeHtml = string & { readonly [safeBrand]: true };
export const html = (strings: TemplateStringsArray, ...values: unknown[]): SafeHtml => { /* escapeHtml je Wert (Textkontext) */ };
export const attr = (value: unknown): string => { /* Attributkontext: Anführungszeichen und Sonderzeichen escapen */ };
export const safeUrl = (value: string): string => { /* nur erlaubte Protokolle (https, http, mailto, relative Pfade) */ };
export const unsafeRaw = (s: string): SafeHtml => s as SafeHtml;   // explizit, auffällig, selten
```

```tsx
// shared/ui/html.tsx
import { raw } from "hono/html";
import type { SafeHtml } from "@lunareclipse/design";
export const Html = ({ html }: { html: SafeHtml }) => <>{raw(html)}</>;
```

`SafeHtml` ist eine Compile-Time-Konvention und keine Laufzeitgarantie. Der Typ verhindert die versehentliche Übergabe beliebiger Strings, ersetzt aber keine Prüfung. Deshalb gilt zusätzlich:

- Text- und Attributkontext werden getrennt behandelt (`html` und `attr`). Ein einzelnes `escapeHtml()` genügt nicht für alle Kontexte.
- URL-Attribute (`href`, `src`) laufen über `safeUrl` und werden gegen gefährliche Protokolle geprüft.
- Dynamische Werte werden nicht in JavaScript- oder CSS-Kontexte eingesetzt.
- `unsafeRaw()` ist streng begrenzt (Lint-Regel oder Review-Pflicht) und gezielt getestet.
- Tests sichern Escaping für Text, Attribute, URLs und gefährliche Eingaben ab.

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

- Routen: `createXRoute(fakes).request(...)` oder der typisierte `testClient` (setzt verkettete Router voraus). Dazu gehören Validierung, Fehlerabbildung, Authentifizierung und Autorisierung, sowie die Behandlung einer fremden oder ungültigen `connectionId`.
- Views und Renderer: reine Funktionen, keine Mocks. Das Escaping der Design-System-Funktionen wird eigens getestet.
- Layout: mit `stream` wird das Init-Attribut ausgegeben, ohne `stream` nicht.
- Use-Case-Tests gehören in `packages/features`, nicht in die WebApp.
- Realtime:
  - mehrere Verbindungen pro User, Detach bei Abbruch, keine Zustellung an andere User
  - serielle Reihenfolge pro Verbindung, Isolierung einer fehlerhaften Verbindung
  - Queue-Limit: Überlauf leert die Queue und reiht genau ein `resync` ein
  - Schreib-Timeout schließt die Verbindung
  - Renderer- und Schreibfehler, unbekannter Event-Typ
  - Verbindungslimit, Ausnahme der sendenden Verbindung
  - `hello` kommt vor allen Events und enthält die Connection-ID
  - `broadcastResync` erreicht alle lokalen Verbindungen
  - Regression: doppeltes `detach()` entfernt eine inzwischen neu verbundene Verbindung nicht
  - `close()` ist idempotent, ein Fehler nach `close()` wird nicht als Fehler geloggt
  - doppelte Renderer-Registrierung bricht beim Start ab
- Composition: `createApp()` mit Fake-Dependencies als Ganzes (Router-Mounting, Middleware-Reihenfolge, Auth, Dependency Injection).
- Integration mit echter Testdatenbank und Redis nur für Backplane (und Outbox, falls eingesetzt), nicht für jede Suite. Dazu gehören Redis-Ausfall, doppelte Events und Reconnect mit Resync.
- Event-Map und Envelope-Typen werden zusätzlich per Compile-Time-Test abgesichert, auch mit `interface`-basierten Event-Typen.

## 9. Abweichungen von der ursprünglichen VSA-Vorlage

| Vorlage | Korrektur |
| --- | --- |
| `defineHandler` aus `hono/handler` | Nach aktuellem Stand nicht Teil von Hono 4.x. Typen laufen über `zValidator` mit `zv` und Inline-Handler, alternativ über `createFactory().createHandlers()`. |
| Separates `handler.ts` mit gespreadetem Array | Verliert Pfad- und RPC-Typinferenz. Handler stehen inline in der Route. |
| Fehlender Domain-Router | Pro Feature ein `<feature>.routes.ts`, der die Slices mountet. |
| Use-Case mit direktem DB-Zugriff | Verletzt die Dependency Rule. Use-Cases nutzen Ports, Infrastructure implementiert sie. |
| Kein Domain-Layer | Domain (Entities, Value Objects, Domain Events) liegt in `packages/features`. |
| `shared/db`, `shared/errors` in der App | DB nach `packages/infrastructure/database`, Domain-Fehler nach `packages/features`, nur das HTTP-Mapping bleibt in `apps/web`. |
| Orchestrierung im Handler | Handler übersetzt nur HTTP in Command und Ergebnis in Response. Orchestrierung liegt in Application. |
| `test.ts` | `*.test.ts`, damit Vitest die Dateien findet. |
| Keine Events, kein SSE | Siehe Abschnitt 5. |

## 10. Umsetzungsreihenfolge

Zuerst werden Annahmen und Verträge abgesichert, dann die Feature-Integration ausgebaut. Es wird zunächst nur ein vollständiger Realtime-Anwendungsfall (Chat) umgesetzt. Das generische Gerüst (Hub, Envelope, Renderer-Registry) wird aus diesem Fall heraus stabilisiert, nicht vorab vollständig ausgebaut.

1. **Phase 0, Plattform und Versionen:** Zielplattform klären (langlebiger Prozess nötig), installierte Hono- und Datastar-Version feststellen. Einen minimalen SSE-Endpoint auf der Zielplattform deployen und testen: Laufzeit- und Verbindungslimits, Proxy-Buffering und -Timeouts, regulärer Close, Abbruch und Graceful Shutdown.
2. **Phase 1, Spikes:**
   - Datastar-Wire-Format und offizielles TypeScript-SDK
   - Reconnect-Verhalten (`retry`-Optionen, `retryMaxCount`, `retryInterval`), Verhalten nach regulärem Close und bei 401
   - `openWhenHidden`, Heartbeat als SSE-Kommentar, roher `stream.write` in der installierten Hono-Version, Error-Callback von `streamSSE`, gesetzte Response-Header
   - GET- und DELETE-Signale getrennt, Verhalten bei Fehlerantworten (Status >= 400, wird der Body gepatcht?), Fehlerziel pro Formular
   - Signalmechanik für `connectionId` und `_resyncToken`, Reaktion der Views auf Signaländerung
   - RPC-Typinferenz mit verketteten Routern, `c.render` und `ContextRenderer`-Augmentation, bedingte Attributausgabe im Layout
3. **Phase 2, App-Gerüst:** `createApp(deps)` als testbare Factory, Middleware-Reihenfolge, öffentliche und geschützte Router, verkettete Komposition in `composition/routes.ts`, erste `app.request()`-Tests mit Fakes. Layout mit und ohne Stream testen.
4. **Phase 3, ein vollständiger Slice ohne Realtime:** `send-message` mit Schema, Route-Factory, Authentifizierung und Autorisierung, View, vollständigem Fehlerpfad (HTTP und Application), Route- und Use-Case-Tests.
5. **Phase 4, Realtime lokal (Chat):** Envelope-Union, Renderer pro Feature, Registry in `composition/realtime.ts`, Hub mit Queue und Lebenszyklus, Stream-Endpoint mit Auth, `hello`, Heartbeat über die Queue und zentralem Cleanup, Publish nach Commit, Absender-Ausnahme mit Origin-Kontext, Resync- und Cursor-Vertrag (inklusive Race beim Verbindungsaufbau und Duplikatfenster). Tests für Reihenfolge, Überlauf und Lebenszyklus.
6. **Phase 5, Skalierung:** Redis-Backplane mit Laufzeitvalidierung der Payloads, Reconnect mit `broadcastResync`, Deduplizierung, Redis-Ausfälle und doppelte Events. Outbox und Replay nur dort, wo der Bedarf nachgewiesen ist.
7. **Phase 6, Betrieb:** Graceful Shutdown, Metriken und Logs, Lasttests, Multi-Instance-Verhalten.

## 11. Vor der Umsetzung zu prüfen

- Zielplattform: Sind dauerhafte SSE-Verbindungen und eine dauerhafte Redis-Subscription dort möglich? Wie verhalten sich Proxy-Timeouts und Deployments?
- Installierte Hono-Version (4.x) und die Verfügbarkeit von `createFactory`, `jsxRenderer`, `ContextRenderer`-Augmentation, `streamSSE` (inklusive Error-Callback, rohem `write` und gesetzten Headern).
- Wire-Format der Datastar-Events (`datastar-patch-elements`, `datastar-patch-signals`) und Signal-Transport (POST-Body, GET-Query `datastar`, Verhalten bei `DELETE`) gegen die Doku zu Version 1.0.4, oder Einsatz des offiziellen TypeScript-SDK.
- Datastar-Reconnect: Defaults von `retry`, `retryInterval`, `retryMaxCount`, Verhalten bei sauberem Serverende und bei Fehlerantworten.
- Verarbeitet Datastar den HTML-Body einer Antwort mit Status >= 400?
- Konkreter Resync-Mechanismus, Cursor-Strategie für Chat (Sequenz unter Zeilensperre oder Überlappung), Strategie gegen Duplikate im Abgleichsfenster.
- Ob die Payload der Client Events ausreicht, um Fragmente ohne zusätzliche DB-Zugriffe zu rendern.
- Ob `AppType` und RPC überhaupt gebraucht werden, da die Antworten überwiegend HTML-Fragmente sind (Nutzen vor allem für `testClient`).

## 12. Änderungen gegenüber Version 2

| Bereich | Änderung |
| --- | --- |
| Versionen | Hono 4.x (ab 4.6.0) als Basis, SSE-Muster mit 4.13 belegt, nicht belegte Details als Spike geführt. Hono-v5-Hinweise und `defineHandler` entfallen. |
| Verlorene Hinweise | Resync-Auslöser definiert: Verbindungsaufbau, Backplane-Wiederherstellung, Überlauf, Sichtbarkeitswechsel. Zustellgarantie pro Event-Kategorie als Tabelle. |
| Reconnect | `retry: 'always'` für den Stream. Überlauf schließt die Verbindung nicht mehr, sondern leert die Queue und reiht ein `resync` ein. Graceful Shutdown und regulärer Close berücksichtigt. |
| Resync-Vertrag | Neuer Abschnitt 5.8. Stream sendet nur das Signal, die Features gleichen per eigenem Slice ab. Damit bleibt `stream` generisch. Cursor-Scope, Ordnung, Deduplizierung und Race beim Verbindungsaufbau beschrieben. |
| Publisher-Port | `PublishOptions` mit `excludeConnectionId`. Origin-Kontext von der Route über Command und Domain-Event-Metadaten bis zum Publish. Connection-ID wird per Signal übertragen und im Hub gegen den User geprüft. |
| Event-Map | `M extends object` statt `Record<string, unknown>`. |
| Renderer | Feature-Maps exakt typisiert. Laufzeitprüfung auf doppelte Registrierungen. |
| Hub | Idempotentes `detach` mit Set-Identitätsvergleich (behebt den Fehler, dass ein doppeltes `detach` eine neu verbundene Verbindung aus der Registry löschte). Idempotentes `close`, Schreib-Timeout, Steuernachrichten (`hello`, `resync`, `ping`), `isOwnConnection`, `broadcastResync`. Limit pro Instanz ausdrücklich benannt. |
| Heartbeat | Läuft durch die Queue und teilt sich den Schreibpfad mit den Events. Hängende Clients werden damit ebenfalls erkannt. |
| Cleanup | Eine zentrale idempotente `cleanup`-Funktion in der Stream-Route. |
| Layout | Stream-Init nur mit `stream`-Prop. Ungenutzte optionale Props entfernt. |
| Validierung | Fehlerziel pro Formular (`errorTarget`), Statuscode für Datastar-Fehlerantworten als Konstante mit Spike-Vorbehalt. GET und DELETE getrennt zu testen. |
| HTML-Brücke | Text- und Attributkontext getrennt, `safeUrl`, Regeln für `unsafeRaw`. |
| Tests | Ergänzt um Resync, `hello`, Überlauf, Timeout, Regression für `detach`, Renderer-Duplikate, Layout mit und ohne Stream, ungültige `connectionId`. |
| Phasen | Phase 0 bis 6 um die Review-Ergänzungen erweitert. Zuerst nur Chat als Realtime-Anwendungsfall, das Gerüst wird daraus stabilisiert. |

Änderungen von Version 1 zu Version 2 (Stand 19.12.2026) in Kurzform: Renderer-Aggregation nach `composition/realtime.ts`, Hub mit begrenzter Queue pro Verbindung, aus der Event-Map abgeleitete Envelope, `datastarSignals()` für GET, `SafeHtml`-Brand, Trennung öffentlicher und geschützter Router, Publish nach Commit mit Outbox nur bei Bedarf, Zielplattform als Phase 0.
