# WebApp-Struktur – Architektur-Review

**Datei:** `webapp.structure.review.md`  
**Bezug:** Review von `webapp.structure.md`  
**Stand:** 18.12.2026  
**Ziel:** Konsolidierte Bewertung, Fehlerquellen, Lösungsvorschläge, Dokumentation und empfohlene Umsetzungsschritte.

---

## 1. Zusammenfassung

Die geplante WebApp-Architektur ist eine gute Grundlage. Die Kombination aus **Clean Architecture**, **Vertical Slice Architecture**, **Colocation** und **Event-Driven Communication** passt zum Projekt und sollte grundsätzlich beibehalten werden.

Besonders gelungen sind:

- Die Dependency Rule: `apps/web` hängt von den Features ab; Infrastructure wird am Composition Root verdrahtet.
- Die Trennung von HTTP-Validierung und fachlichen Invarianten.
- Feature- und Slice-Colocation.
- Route-Factories mit expliziten Dependencies statt Service Locator.
- Die Trennung von Domain Events und Browser-/Client-Kommunikation als Grundidee.
- Ein gemeinsamer SSE-Endpunkt statt einer Verbindung pro Feature.
- Die Erkenntnis, dass Persistenz die Wahrheit bleibt und SSE primär ein Benachrichtigungskanal ist.

Vor der Implementierung sollten jedoch einige Punkte präzisiert oder korrigiert werden. Die größten Risiken liegen in der asynchronen SSE-Zustellung, der Event-Typisierung, der Platzierung der Client-Event-Verträge, der Datastar-GET-Validierung und der Vertrauensgrenze bei `raw()`.

**Leitentscheidung:** Die WebApp soll ein dünner HTTP-/Presentation-Adapter bleiben. Fachliche Entscheidungen und Empfängerermittlung gehören in die Application; HTML-/Datastar-Rendering und SSE-Transport gehören in `apps/web`.

---

## 2. Schichten und Abhängigkeitsregeln

### 2.1 Beibehalten

Die vorgesehene Abhängigkeitsrichtung ist sinnvoll:

```text
apps/web ───────────────► packages/features
                                ▲
                                │
packages/infrastructure ────────┘
```

- `packages/features` enthält Domain und Application sowie die benötigten Ports.
- `packages/infrastructure` implementiert diese Ports.
- `apps/web/src/composition` verdrahtet die konkreten Implementierungen mit den Features.
- HTTP-spezifische Fehlerabbildung, Middleware, Templates, HTML-Rendering und SSE bleiben in `apps/web`.

### 2.2 Präzisieren

Die Aussage „Composition Root ist der einzige Ort, der Infrastructure importiert“ sollte für den WebApp-Prozess gelten. Infrastructure-eigene Worker oder Bootstrap-Prozesse dürfen selbstverständlich ihre Adapter direkt zusammensetzen. Entscheidend ist, dass Application- und Domain-Code keine Infrastructure-Implementierungen importieren.

`shared` darf keine fachlichen Features importieren. Features dürfen gemeinsame, fachlich neutrale Presentation-Bausteine verwenden. Die Verbindung konkreter Features untereinander erfolgt ausschließlich im Composition Root.

### 2.3 Keine unnötige Abstraktion

Nicht jede Route benötigt eine eigene komplexe Dependency-Struktur. Route-Factories sind sinnvoll, wenn ein Slice Use-Cases, Ports oder andere externe Abhängigkeiten benötigt. Triviale, rein statische Handler dürfen einfach bleiben.

---

## 3. Hono: Handler, Routing und Typinferenz

### 3.1 Korrektur: `defineHandler` existiert

Die ursprüngliche Dokumentation enthält die Aussage, `defineHandler` aus `hono/handler` existiere nach aktuellem Kenntnisstand nicht. Diese Aussage ist überholt.

Die aktuelle offizielle Hono-Dokumentation führt `defineHandler` als Best Practice. Es kann Standard-Schema-kompatible Validatoren (unter anderem Zod) für `param`, `query`, `json` und weitere Request-Ziele entgegennehmen. Validierte Werte werden als zweites Argument an den Handler übergeben. Außerdem kann ein Response-Schema angegeben werden.

Beispiel:

```ts
import { defineHandler } from 'hono/handler';

const route = new Hono().post(
  '/',
  defineHandler({
    json: createMessageSchema,
  })(async (c, { json }) => {
    const message = await sendMessage(json);
    return c.json(message, 201);
  }),
);
```

**Empfehlung:** `defineHandler` und `zValidator` nicht dogmatisch gegeneinander ausspielen. Für normale JSON-/Query-APIs ist `defineHandler` eine gute Option. Für Datastar-spezifische Fehlerantworten (z. B. HTML-Fragment statt JSON) kann ein eigener Validator-Wrapper weiterhin sinnvoll sein. Die Wahl muss zur installierten Hono-Version passen und in einem kleinen Spike geprüft werden.

Ein eigener Wrapper sollte möglichst nur die Fehlerdarstellung ergänzen und nicht die Typinferenz unnötig verkomplizieren.

### 3.2 Router verkettet zusammensetzen

Für Hono RPC und `testClient()` ist die Typinferenz auf die Verkettung der Route-Definitionen angewiesen. Router sollten daher ihre Routen als verketteten Ausdruck definieren und die zusammengesetzte App ebenfalls verkettet aufbauen:

```ts
const chatRoutes = new Hono<Env>()
  .get('/', getChatHandler)
  .post('/', createChatHandler);

const routes = new Hono<Env>()
  .route('/chat', chatRoutes)
  .route('/account', accountRoutes);

export type AppType = typeof routes;
```

Nicht darauf verlassen, dass nachträgliche Mutationen einer bereits typisierten Hono-Instanz dieselbe RPC-Typinformation erhalten.

### 3.3 RPC bewusst begrenzen

Hono RPC eignet sich für typisierte HTTP-API-Verträge. Für HTML-Fragmente und SSE ist es nicht automatisch der zentrale Vertrag. Die Datastar-Patches sollten über eigene, typisierte Client-Event- und Patch-Verträge beschrieben werden.

Bei größeren Anwendungen beachten:

- Server und Client müssen kompatible Hono-Versionen verwenden.
- `strict: true` in den relevanten TypeScript-Konfigurationen aktivieren.
- TypeScript Project References erwägen, wenn Client und Server getrennte Packages/Apps sind.
- RPC-Typen nicht unkontrolliert über sämtliche Routen wachsen lassen; große Typgraphen können die IDE verlangsamen.
- Bei Bedarf mehrere kleinere RPC-Clients für Teilbereiche exportieren.

### 3.4 Middleware und Authentifizierung

`c.var.user` ist eine Context-Abhängigkeit, keine Garantie dafür, dass Auth-Middleware tatsächlich ausgeführt wurde. Die Typdefinition allein schützt nicht vor einer falsch montierten Route.

Empfohlene Router-Aufteilung:

```text
chat.routes
├── public
│   └── ...
└── protected
    ├── auth middleware
    ├── get-messages
    └── send-message
```

Geschützte Router müssen die Auth-Middleware explizit vor ihren Handlern registrieren. Zusätzlich muss der Use-Case fachliche Berechtigungen prüfen: Ein authentifizierter Benutzer darf nicht automatisch in jeden Chat-Raum schreiben.

### 3.5 `ContextRenderer` und Hono-Version

Die JSX-Renderer- und `ContextRenderer`-Typisierung ist gegen die tatsächlich installierte Hono-Version zu prüfen. Globale Module-Augmentationen sollten möglichst zentral liegen und nur die wirklich benötigten Render-Optionen deklarieren. `title` und andere Layout-Daten sollten nicht über einen übermäßig breiten globalen Context-Typ modelliert werden.

---

## 4. Event-Modell und Typisierung

### 4.1 Domain Events, Application Events und Client Events trennen

Die ursprüngliche Struktur legt `client-events.ts` in `packages/features` ab. Das ist nur dann passend, wenn diese Verträge bewusst ein Application-/Integrationsvertrag und nicht browser- oder UI-spezifisch sind.

Empfohlene Verantwortlichkeiten:

| Vertrag / Aufgabe | Zuständigkeit |
|---|---|
| Domain Event | Domain in `packages/features` |
| Application-/Integration Event | Application in `packages/features` |
| Empfängerermittlung und fachliche Berechtigungsprüfung | Application |
| Client Event für Browser-UI | `apps/web` oder neutrales Contracts-Package |
| Datastar Patch / HTML-Fragment | `apps/web` |
| SSE-Auslieferung | `apps/web` |

Die Application sollte nicht wissen müssen, dass ein Browser Datastar verwendet oder welches HTML-Fragment aktualisiert wird.

Wenn mehrere Anwendungen denselben Client-Event-Vertrag konsumieren, kann ein neutrales Contracts-Package sinnvoll sein. Andernfalls reicht die Definition in `apps/web`.

### 4.2 `ClientEnvelope` als diskriminierte Union modellieren

Die bisherige Form

```ts
interface ClientEnvelope<T extends string = string, P = unknown> {
  type: T;
  payload: P;
}
```

verliert bei Verwendung ohne konkrete Typargumente die Korrelation zwischen `type` und `payload`. Das führt später zu unsicheren Casts wie `as never`.

Besser ist eine aus der Event-Map abgeleitete diskriminierte Union:

```ts
export type ClientEnvelope<
  M extends Record<string, unknown>,
> = {
  [K in keyof M & string]: {
    id: string;
    userId: string;
    type: K;
    occurredAt: string;
    payload: M[K];
  };
}[keyof M & string];
```

Beispiel einer Event-Map:

```ts
type ClientEvents = {
  'chat.message.received': {
    roomId: string;
    messageId: string;
    preview: string;
  };
  'account.verified': {
    userId: string;
  };
};
```

Damit kann ein Chat-Event nicht versehentlich mit einer Account-Payload erzeugt werden. Der Event-Dispatcher sollte den konkreten Union-Typ erhalten. Unvermeidbare dynamische Grenzen (z. B. Redis-JSON) müssen beim Eintritt validiert werden; TypeScript-Typen allein validieren keine Netzwerkdaten.

### 4.3 Event-Namen semantisch konsistent halten

Die Konvention `<feature>.<entity>.<past-tense>` ist brauchbar. Die Begriffe sollten jedoch eindeutig verwendet werden:

- `created`, `updated`, `deleted`: Änderung einer Ressource.
- `received`: Ein Empfänger hat eine Nachricht/Benachrichtigung erhalten.
- `verified`: Ein Verifikationszustand wurde erreicht.

Domain-Ereignisse und Client-Ereignisse müssen nicht denselben Namen oder dieselbe Payload besitzen.

### 4.4 Renderer typisieren und injizieren

Die Renderer-Tabelle sollte aus der Event-Map typisiert sein. Die Registry gehört in den Composition Root und wird dem Stream injiziert, nicht als globaler Import im Stream-Feature verwendet.

```ts
type RendererMap<M> = {
  [K in keyof M]: (
    payload: M[K],
  ) => DatastarPatch | Promise<DatastarPatch>;
};
```

Feature-Renderer bleiben in ihrem Feature. `composition/realtime.ts` setzt die Teil-Registries zusammen. So bleibt `stream` unabhängig von `chat`, `notification` und `account`.

Bei dynamischen Events muss der Renderer-Lookup auch einen unbekannten Event-Typ sicher behandeln können. Eine unvollständige oder inkompatible Registry darf nicht zu einem ungefangenen Laufzeitfehler führen.

---

## 5. SSE und Realtime: kritische Fehlerquellen

### 5.1 Asynchrone Sinks werden im bisherigen Hub nicht abgewartet

Bisher:

```ts
type Sink = (e: ClientEnvelope) => void;

dispatch(e: ClientEnvelope) {
  this.sinks.get(e.userId)?.forEach((sink) => sink(e));
}
```

Der Stream registriert jedoch einen `async`-Sink. `forEach()` wartet dessen Promise nicht ab. Fehler können als unbehandelte Rejections auftreten; Schreibvorgänge können unkontrolliert parallel laufen.

Ein erster Schritt ist, den Sink als asynchron zu typisieren und Zustellfehler zu isolieren:

```ts
type Sink<T> = (event: T) => Promise<void>;

async dispatch(userId: string, event: T) {
  const sinks = [...(this.sinks.get(userId) ?? [])];
  await Promise.allSettled(sinks.map((sink) => sink(event)));
}
```

Das isoliert Fehler zwischen Verbindungen, garantiert aber noch keine Reihenfolge innerhalb einer einzelnen Verbindung.

### 5.2 Serielle Queue pro Verbindung

Für jede SSE-Verbindung sollte eine eigene begrenzte Queue existieren:

```text
UserStreamHub
└── User ID
    ├── Connection A
    │   └── bounded serial queue
    └── Connection B
        └── bounded serial queue
```

Jede Verbindung verarbeitet Events sequenziell. Eine langsame Verbindung blockiert nicht die anderen Verbindungen desselben Benutzers.

Vor Implementierung festlegen:

- Maximale Queue-Größe.
- Verhalten bei Überlastung (z. B. Verbindung schließen und Client neu synchronisieren).
- Fehler beim Rendern und beim Schreiben.
- Verhalten bei Abbruch und Shutdown.
- Keine unbegrenzte Ansammlung von Promises oder Events.
- Cleanup bei `onAbort()` und bei Fehlern.

`Promise.allSettled()` im Hub ersetzt diese Queue nicht. Es ist nur eine Möglichkeit zur Fehlerisolation beim Fan-out.

### 5.3 Hono Streaming-Fehlerbehandlung

Fehler innerhalb des Streaming-Callbacks werden nicht mehr durch Honos regulären `app.onError()`-Handler behandelt, weil die Response bereits begonnen hat. Der Streaming-Helper bietet einen eigenen Error-Callback. Dieser muss für Logging, kontrolliertes Schließen und Cleanup berücksichtigt werden.

`onAbort()` muss die Verbindung zuverlässig aus der Registry entfernen. Zusätzlich ist zu prüfen, dass ein Fehler beim Renderer oder beim `writeSSE()` nicht zu einer hängenbleibenden Registry-Registrierung führt.

### 5.4 Hub, Connection und Transport trennen

Empfohlene Verantwortlichkeiten:

- `UserStreamHub`: Verbindungen pro User registrieren und Events an sie verteilen.
- `StreamConnection`: Lebenszyklus, Queue, Fehlerzustand und serielles Schreiben einer einzelnen Verbindung.
- `stream.route.ts`: HTTP-Authentifizierung und Aufbau des SSE-Streams.
- Renderer-Registry: Client Event in Datastar-Patch übersetzen.
- Redis-Adapter: Backplane-Nachrichten entgegennehmen und an den lokalen Hub weitergeben.

Der Hub sollte nicht selbst Datastar rendern oder Hono-Stream-Objekte kennen.

### 5.5 Event-ID ist nicht automatisch monoton

Eine UUID ist eindeutig, aber nicht automatisch chronologisch oder monoton. Deshalb:

- Für Deduplizierung genügt eine eindeutige Event-ID.
- Für geordnete Verarbeitung braucht es eine explizite Sequenzierungsstrategie.
- Für Replay braucht es einen dauerhaften Event-Verlauf und einen auswertbaren Cursor.

`Last-Event-ID` allein implementiert kein Replay. Der Server muss den Cursor auswerten und fehlende Events aus einem persistenten Verlauf erneut ausliefern. Redis Pub/Sub speichert keine Nachrichten für später verbundene Empfänger.

### 5.6 Zustellsemantik festlegen

Outbox-Dispatcher und Backplane können Events mehrfach zustellen. Die Verarbeitung muss daher mindestens mit Duplikaten umgehen können (idempotent bzw. deduplizierend). Reihenfolge muss pro fachlicher Entität oder Empfänger nur dann garantiert werden, wenn ein konkreter Use-Case sie benötigt.

Die Datenbank bleibt die Wahrheit. SSE ist ein Hinweis-/Aktualisierungskanal. Nach Reconnect oder Seitenwechsel synchronisiert der Client den fachlichen Zustand über normale, persistente Queries und Cursor.

### 5.7 Mehrere Tabs

Zunächst mehrere SSE-Verbindungen pro User zulassen und serverseitig sauber verwalten. SharedWorker, Web Locks und BroadcastChannel sind Optimierungen für später, keine Voraussetzung für die erste Version.

### 5.8 Laufzeitplattform und Betrieb

Dauerhafte SSE-Verbindungen müssen mit der Zielplattform abgeglichen werden. Insbesondere bei Vercel/Serverless sind Laufzeit-, Verbindungs- und Ausführungszeitlimits zu prüfen. Ein Redis-Backplane löst nicht die Lebensdauer einer Serverless Function.

Zusätzlich berücksichtigen:

- Authentifizierung vor Stream-Aufbau; User-ID ausschließlich aus dem serverseitigen Auth-Kontext.
- Connection-Limits pro Benutzer und ggf. IP.
- `Cache-Control: no-cache` und passende Proxy-/Buffering-Konfiguration.
- Heartbeat-Intervall und Client-Reconnect.
- Redis-Reconnect und erneute Subscription.
- Graceful Shutdown und Verbindungs-Cleanup.
- Logging/Metriken für aktive Verbindungen, Queue-Länge, Zustellfehler und Reconnects.

---

## 6. Outbox und Publisher

Das Outbox-Pattern ist für eine spätere Multi-Instance-Architektur sinnvoll. Fachliche Datenänderung und Outbox-Eintrag müssen in derselben Datenbanktransaktion erfolgen:

```text
Database Transaction
├── INSERT/UPDATE fachliche Daten
└── INSERT outbox_event
          │
        COMMIT
          │
          ▼
    Outbox Dispatcher
          │
          ▼
      Redis Pub/Sub
          │
          ▼
      lokale UserStreamHubs
```

Wichtige Regeln:

1. Der Outbox-Eintrag wird atomar mit der fachlichen Änderung gespeichert.
2. Der Dispatcher kann erneut zustellen; Konsumenten müssen Duplikate tolerieren.
3. Fehlerhafte Zustellungen benötigen Retry- und Monitoring-Regeln.
4. Reihenfolge muss bewusst definiert werden, nicht aus UUIDs oder Pub/Sub abgeleitet werden.
5. Der Dispatcher gehört in einen Infrastructure-/Worker-Prozess, nicht in den HTTP-Handler und nicht in die Stream-Route.
6. Der `UserEventPublisher` ist ein Port; die konkrete Redis-Implementierung bleibt Infrastructure.

Empfohlene Event-Kette:

```text
Use Case / Domain
    │
    ▼
Domain-/Application Event
    │
    ▼
Application Handler
    ├── Empfänger ermitteln
    ├── Berechtigungen prüfen
    └── Client-/Integration Event ableiten
             │
             ▼
        Outbox / Publisher Port
             │
             ▼
         Infrastructure
```

Wenn Client Events ausschließlich zur WebApp gehören, sollte die Übersetzung von Application Events in UI-spezifische Client Events in `apps/web` stattfinden. Die Empfängerermittlung und fachliche Berechtigungsprüfung bleiben trotzdem in der Application.

---

## 7. Datastar und Validierung

### 7.1 GET-Signals sind JSON innerhalb des `datastar`-Query-Parameters

Datastar überträgt Signals bei POST typischerweise als JSON-Body und bei GET als Query-Parameter `datastar`, dessen Wert JSON-kodiert ist.

Ein normales `zValidator('query', schema)` validiert zunächst nur die Query-Parameterstruktur. Es parst nicht automatisch den JSON-String im Parameter `datastar`.

Erforderliche Verarbeitung:

```text
Request
  │
  ├── POST: JSON-Body lesen und Schema validieren
  │
  └── GET: datastar-Query-Parameter extrahieren
             │
             ▼
          JSON.parse()
             │
             ▼
          Zod-Schema
```

Dafür eine zentrale Datastar-Validierungsfunktion erstellen. Sie soll ungültiges JSON, fehlenden Parameter und Schemafehler einheitlich behandeln. Die Funktion darf nicht voraussetzen, dass jeder Datastar-Request ein Formular-Request ist.

Das konkrete Wire-Format muss gegen die tatsächlich eingesetzte Datastar-Version (im Ausgangsdokument: 1.0.4) geprüft werden.

### 7.2 Einheitliche Fehlerabbildung

Domain-/Application-Fehler bleiben frameworkunabhängig. `apps/web` übersetzt sie in HTTP-Status und Response-Format.

Vorgesehene Statuscodes als Ausgangspunkt:

| Fehler | HTTP-Status |
|---|---:|
| Validierungsfehler | 422 (bewusste API-Konvention; Hono-Defaults prüfen) |
| Nicht authentifiziert | 401 |
| Keine Berechtigung | 403 |
| Nicht gefunden | 404 |
| Fachlicher Konflikt | 409 |
| Unerwarteter Fehler | 500 |

Für normale Requests JSON-Fehlerantworten und für geeignete Datastar-Interaktionen HTML-/Fragment-Antworten bereitstellen. Fehlerdetails dürfen keine internen Informationen oder Secrets offenlegen.

---

## 8. HTML-Strings, `raw()` und XSS

Die vorgesehene Brücke

```tsx
import { raw } from 'hono/html';

export const Html = ({ html }: { html: string }) => <>{raw(html)}</>;
```

umgeht das normale Escaping. Ein beliebiger String darf deshalb niemals ungeprüft an `raw()` übergeben werden.

**Bevorzugte Lösung:** `@lunareclipse/design` stellt Hono-JSX-kompatible Komponenten bereit, statt HTML-Strings zu liefern.

**Falls HTML-Strings vorerst bleiben müssen:**

- Eine eng begrenzte Trusted-HTML-Brücke verwenden.
- Keine beliebigen `string`-Werte akzeptieren.
- Vertrauenswürdige HTML-Erzeugung zentral kapseln.
- Dynamische Text- und Attributwerte kontextgerecht escapen.
- URL-Attribute und gefährliche Protokolle separat validieren.
- Keine ungeprüften Nutzereingaben in HTML, Attribute oder Inline-JavaScript übernehmen.
- Trusted Types/Branding in TypeScript können versehentliche Übergaben reduzieren, ersetzen aber keine Sanitization.

Ein `SafeHtml`-Branding ist eine zusätzliche Compile-Time-Schutzmaßnahme, keine vollständige XSS-Abwehr.

---

## 9. Templates und Views

Die Trennung zwischen ganzen Seiten (`c.render`) und Fragmenten (`c.html`) ist sinnvoll.

Templates und `shared` sollen keine Features importieren. Layout-Daten werden von der Route bzw. einer Application-Fassade explizit übergeben:

```ts
type LayoutProps = {
  title: string;
  user?: {
    displayName: string;
  };
  notificationsCount?: number;
};
```

So bleibt das Layout fachlich neutral. Es lädt nicht selbst Account-, Notification- oder Chat-Daten.

Views sollten Presentation bleiben: keine Datenbankzugriffe, keine eigenständige Use-Case-Orchestrierung. Die Route oder ein Application-Use-Case liefert die benötigten View-Daten.

---

## 10. Empfohlene Zielstruktur

Die ursprüngliche Struktur bleibt weitgehend erhalten. Die wichtigste Änderung ist, die Komposition der Renderer und Router ausdrücklich im Composition Root zu verankern.

```text
apps/web/
├── public/
└── src/
    ├── index.ts
    ├── app.ts
    │
    ├── composition/
    │   ├── container.ts
    │   ├── routes.ts
    │   └── realtime.ts
    │
    ├── templates/
    │   └── layout.tsx
    │
    ├── shared/
    │   ├── http/
    │   │   ├── env.ts
    │   │   ├── validator.ts
    │   │   ├── error-handler.ts
    │   │   └── error-response.ts
    │   ├── middleware/
    │   │   └── auth.middleware.ts
    │   ├── realtime/
    │   │   ├── user-stream-hub.ts
    │   │   ├── stream-connection.ts
    │   │   ├── event-envelope.ts
    │   │   └── datastar.ts
    │   └── ui/
    │       └── html.tsx
    │
    └── features/
        ├── chat/
        │   ├── chat.docs.md
        │   ├── chat.routes.ts
        │   ├── chat.view.tsx
        │   ├── chat.realtime.tsx
        │   ├── send-message/
        │   │   ├── send-message.route.ts
        │   │   ├── send-message.schema.ts
        │   │   ├── send-message.view.tsx
        │   │   └── send-message.route.test.ts
        │   ├── get-messages/
        │   └── shared/
        ├── notification/
        ├── account/
        └── stream/
            ├── stream.docs.md
            ├── stream.route.ts
            └── stream.route.test.ts
```

`composition/realtime.ts` erstellt Hub und Renderer-Registry und injiziert beides in die Stream-Route. `stream` importiert keine konkreten Fachfeatures. `stream-connection.ts` kapselt die Lebensdauer und Queue einer Verbindung.

Diese Struktur ist ein Zielbild, keine Aufforderung, sofort jede Datei anzulegen. Erst bei tatsächlichem Bedarf abstrahieren.

---

## 11. Teststrategie

Die vorhandenen Slice-Tests sind richtig. Ergänzt werden sollten Tests über die Kompositions- und Transportgrenzen hinweg.

### 11.1 Unit-Tests

- Domain-Regeln, Use-Cases und Application Event Handler in `packages/features`.
- Mapper und pure Renderer.
- Event-Map-/Envelope-Typen möglichst zusätzlich über Compile-Time-Tests absichern.

### 11.2 Route- und Feature-Tests

- Route-Factories mit Fakes.
- Validierung und Fehlerabbildung.
- Authentifizierung und Autorisierung.
- `app.request()` für HTTP-Verhalten.
- `testClient()` für typisierte Hono-Routen, sofern die Router-Verkettung erhalten bleibt.

### 11.3 Realtime-Tests

- Mehrere Verbindungen pro User.
- Detach bei Abbruch.
- Keine Zustellung an andere User.
- Serielle Reihenfolge pro Verbindung.
- Isolierung eines fehlerhaften Sinks.
- Queue-Limit und Überlastungsverhalten.
- Renderer-Fehler und `writeSSE()`-Fehler.
- Redis-Reconnect und doppelte Events.
- Heartbeat und Shutdown.

### 11.4 Composition-/Integrationstests

`createApp()` mit Fake-Dependencies als Ganzes testen. So werden Router-Mounting, Middleware-Reihenfolge, Auth und Dependency Injection gemeinsam geprüft.

Zusätzliche Integrationstests mit echter Testdatenbank und Redis für Outbox und Backplane vorsehen. Nicht jede Unit-Test-Suite benötigt diese Infrastruktur.

---

## 12. Fehlerquellen-Checkliste

Vor Freigabe der Implementierung prüfen:

- [ ] Keine Infrastructure-Imports in Domain/Application.
- [ ] Keine Feature-Imports in `shared` oder Templates.
- [ ] Renderer werden im Composition Root aggregiert.
- [ ] Kein `as never` zur Umgehung der Event-Payload-Typisierung.
- [ ] Redis-/Backplane-Payloads werden zur Laufzeit validiert.
- [ ] Async-Sinks werden nicht mit `forEach()` unawaited ausgeführt.
- [ ] Pro Verbindung gibt es eine begrenzte serielle Queue.
- [ ] Fehler innerhalb eines SSE-Streams haben einen eigenen Fehlerpfad.
- [ ] Abbruch und Shutdown entfernen alle Registry-Einträge.
- [ ] Event-ID wird nicht fälschlich als monotone Sequenz behandelt.
- [ ] Replay wird nicht allein durch `Last-Event-ID` angenommen.
- [ ] Outbox-Eintrag und fachliche Änderung liegen in derselben Transaktion.
- [ ] Doppelte Event-Zustellung ist toleriert.
- [ ] Empfängerermittlung und Berechtigungen sind Application-Aufgaben.
- [ ] Datastar-GET-Signals werden aus dem JSON-Query-Parameter geparst.
- [ ] `raw()` erhält ausschließlich kontrolliert erzeugtes und sicheres HTML.
- [ ] Auth-Middleware ist auf geschützten Routern tatsächlich registriert.
- [ ] Server und Client verwenden kompatible Hono-Versionen.
- [ ] RPC-Typinferenz und IDE-Performance werden bei wachsender Route-Anzahl geprüft.
- [ ] SSE-Laufzeitlimits der Zielplattform sind verifiziert.

---

## 13. Relevante Dokumentation und Quellen

Die folgenden Links verweisen auf die offiziellen Dokumentationen. Hono-Dokumentation ist teilweise fortlaufend aktualisiert; API-Verfügbarkeit und Verhalten müssen deshalb zusätzlich gegen die im Monorepo installierte Version geprüft werden.

### Hono

1. **Best Practices / `defineHandler`**  
   https://hono.dev/docs/guides/best-practices  
   Handler-Definition, Request-Validierung mit Standard Schema und Response-Schemas.

2. **Handler Helper**  
   https://hono.dev/docs/helpers/handler  
   `defineHandler`, validierte Request-Werte und Context-Typisierung.

3. **RPC**  
   https://hono.dev/docs/guides/rpc  
   `AppType`, Router-Verkettung, Monorepo-Typisierung, bekannte IDE-Performance-Probleme und TypeScript Project References.

4. **Testing Helper**  
   https://hono.dev/docs/helpers/testing  
   `testClient()` und dessen Anforderungen an die Route-Typinferenz.

5. **Testing Guide**  
   https://hono.dev/docs/guides/testing  
   `app.request()` und HTTP-Tests ohne separaten Netzwerkserver.

6. **Streaming Helper**  
   https://hono.dev/docs/helpers/streaming  
   `streamSSE()`, `onAbort()`, Error-Callback und Fehlerverhalten nach Beginn der Response.

7. **JSX Renderer**  
   https://hono.dev/docs/guides/jsx  
   Hono JSX und Rendering-Grundlagen.

### Datastar

8. **Datastar – Documentation**  
   https://data-star.dev/  
   Offizielle Dokumentation und Einstieg.

9. **Datastar – Backend Requests**  
   https://data-star.dev/reference/backend_requests  
   Request-Verhalten und Übertragung der Signals; gegen die konkret verwendete Version prüfen.

10. **Datastar – Events / Patching**  
    https://data-star.dev/reference/sse  
    SSE-Protokoll und Patch-Events; das tatsächliche Wire-Format nicht selbst aus Annahmen ableiten.

### Ergänzende Architektur- und Sicherheitsgrundlagen

11. **Redis Pub/Sub**  
    https://redis.io/docs/latest/develop/pubsub/  
    Pub/Sub-Zustellsemantik und Grenzen; insbesondere keine dauerhafte Nachrichtenhistorie.

12. **Redis Streams**  
    https://redis.io/docs/latest/develop/data-types/streams/  
    Persistente Stream-Einträge und Consumer-Mechanismen als mögliche Grundlage für Replay.

13. **Transactional Outbox Pattern – Microsoft Architecture Center**  
    https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos  
    Hintergrund zum atomaren Speichern fachlicher Änderungen und ausgehender Events. Die konkrete Umsetzung muss an die verwendete Datenbank angepasst werden.

14. **OWASP Cross Site Scripting Prevention Cheat Sheet**  
    https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html  
    Kontextabhängiges Escaping und sichere HTML-Ausgabe; relevant für die `raw()`-Brücke.

15. **MDN – Server-sent events**  
    https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events  
    Browserseitiges SSE-Verhalten, Reconnect und Event-IDs.

---

## 14. Abschließende Empfehlung: Vorgehensweise

Nicht alle Teile gleichzeitig implementieren. Die Reihenfolge sollte zuerst die Verträge und Laufzeitgrenzen absichern und erst danach die Feature-Integration ausbauen.

### Phase 1 – Hono- und Datastar-Spikes

1. Installierte Hono- und Datastar-Versionen feststellen.
2. `defineHandler` gegen `zValidator` für die benötigten JSON- und Datastar-Fehlerfälle vergleichen.
3. RPC-Typinferenz mit verketteten Slice- und Feature-Routern prüfen.
4. `c.render`, JSX-Renderer und `ContextRenderer`-Augmentation kompilieren.
5. Datastar-GET-Signals und SSE-Patch-Wire-Format mit der tatsächlich eingesetzten Version verifizieren.

**Ergebnis:** Kleine, kompilierende Referenzimplementierung statt Annahmen in der Architekturdatei.

### Phase 2 – App- und Composition-Grundgerüst

1. `createApp(dependencies)` als testbare App-Factory aufbauen.
2. Middleware-Reihenfolge und öffentliche/geschützte Router festlegen.
3. Feature-Router verkettet zusammensetzen und `AppType` exportieren.
4. Composition Root für Infrastructure und Use-Cases definieren.
5. Erste `app.request()`- und Composition-Tests schreiben.

**Ergebnis:** Die WebApp startet und ist mit Fakes ohne echte Infrastruktur testbar.

### Phase 3 – Ein vertikaler Slice ohne Realtime

Am Beispiel `send-message`:

1. HTTP-Schema und Validierung.
2. Route-Factory mit injiziertem Use-Case.
3. Authentifizierung und fachliche Autorisierung.
4. View-/Fragment-Rendering.
5. Fehler-Mapping.
6. Route- und Use-Case-Tests.

**Ergebnis:** Ein vollständiger, testbarer Vertical Slice ohne zusätzliche Realtime-Komplexität.

### Phase 4 – Realtime zunächst lokal

1. Client-Event-Verträge außerhalb der Domain definieren.
2. Diskriminierte Envelope-Union implementieren.
3. Renderer pro Feature erstellen.
4. Renderer im Composition Root registrieren.
5. `UserStreamHub` und `StreamConnection` mit begrenzter serieller Queue implementieren.
6. SSE-Endpoint mit Auth, Heartbeat, Abbruch und Fehlerpfad integrieren.
7. Tests für mehrere Verbindungen, Reihenfolge und Überlastung schreiben.

**Ergebnis:** Korrekte In-Process-Realtime-Zustellung auf einer einzelnen Instanz.

### Phase 5 – Persistente Event-Zustellung und Skalierung

Erst wenn der lokale Ablauf funktioniert:

1. Outbox-Schema und transaktionale Speicherung ergänzen.
2. Dispatcher als separaten Worker implementieren.
3. Redis-Backplane anbinden.
4. Deduplizierung, Retry und Monitoring ergänzen.
5. Multi-Instance-Tests durchführen.
6. Replay nur dann ergänzen, wenn die Produktanforderungen es wirklich verlangen.

**Ergebnis:** Skalierbare Zustellung ohne unnötige Frühkomplexität.

### Phase 6 – Betrieb und Plattformvalidierung

1. SSE unter der tatsächlichen Deployment-Plattform testen.
2. Verbindungs- und Ausführungszeitlimits prüfen.
3. Proxy-/Buffering-Verhalten testen.
4. Graceful Shutdown und Redis-Reconnect testen.
5. Metriken und Logs für Verbindungen, Queues und Zustellfehler ergänzen.

**Ergebnis:** Eine nicht nur lokal funktionierende, sondern betrieblich belastbare WebApp.

### Abschließende Architekturentscheidung

Die Architektur sollte mit **einem vollständigen Vertical Slice und einer lokalen SSE-Implementierung** beginnen. Redis-Backplane, Outbox und Replay werden anschließend entsprechend dem tatsächlichen Skalierungs- und Zuverlässigkeitsbedarf ergänzt.

Die drei wichtigsten Leitplanken bleiben:

1. **Fachlichkeit bleibt in `packages/features`; HTTP, HTML und Datastar bleiben in `apps/web`.**
2. **Feature-übergreifende Komposition findet ausschließlich am Composition Root statt.**
3. **Realtime ist ein kontrollierter Transportweg für Hinweise und UI-Aktualisierungen – keine zweite Quelle der fachlichen Wahrheit.**

Damit bleibt die Lösung erweiterbar, testbar und überschaubar, ohne ein eigenes Framework innerhalb der WebApp aufzubauen.
