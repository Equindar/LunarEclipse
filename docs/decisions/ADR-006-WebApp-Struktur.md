# ADR-006: WebApp-Struktur (apps/web)

- **Status:** Vorgeschlagen
- **Datum:** 2026-12-21
- **Entscheidungsverantwortliche:** [ToDo]

## Kontext

`apps/web` ist das Browsergame von LunarEclipse und wird mit Hono und Datastar umgesetzt (ADR-001). Die Anwendung liefert Seiten und HTML-Fragmente aus, nimmt Eingaben über HTTP entgegen und soll Ereignisse in Echtzeit an den Browser übertragen.

ADR-002 und ADR-003 legen fest, dass fachliche Logik in `packages/features` liegt und HTTP-Routen in den Anwendungen bleiben. Offen ist, wie `apps/web` selbst aufgebaut ist: wie Slices und Router organisiert werden, wo Abhängigkeiten zusammengesetzt werden und wie Echtzeit-Ereignisse in die Struktur passen. Eine generische Vertical-Slice-Vorlage für Hono war als Ausgangspunkt vorhanden. Sie sieht direkten Datenbankzugriff in Use-Cases, ein getrenntes `handler.ts` und keine Ereignisse vor und widerspricht damit den bestehenden Entscheidungen.

Ohne verbindliche Struktur besteht das Risiko, dass Presentation, Anwendungslogik und Infrastruktur vermischt werden, Features einander direkt importieren und Echtzeit-Funktionen jeweils eigene Verbindungen und Sonderwege aufbauen.

## Entscheidungskriterien

- Die Abhängigkeitsregeln aus ADR-002 gelten auch innerhalb von `apps/web`.
- Zusammengehörige Dateien eines Anwendungsfalls liegen beieinander (ADR-003).
- Typinferenz für Routen und Validierung bleibt erhalten, damit `testClient` und `AppType` nutzbar sind.
- Routen und Views sind ohne laufende Datenbank und ohne Redis testbar.
- Echtzeit-Ereignisse laufen über genau einen Stream pro User und Tab, ohne dass Features einander kennen.
- Die Regeln sind automatisiert prüfbar, beispielsweise über Importgrenzen.
- Strukturen und Abstraktionen entstehen erst, wenn sie gebraucht werden.

## Betrachtete Alternativen

### Alternative 1: Vertical Slices mit Colocation, Composition Root in der WebApp

Features liegen unter `apps/web/src/features/<feature>`, jeder Anwendungsfall ist ein Slice mit Route, Schema, View und Test im selben Ordner. Eine Composition Root in der WebApp verbindet Infrastructure, Features, Router und Echtzeit-Renderer.

**Vorteile:**
- Zusammengehörige Dateien sind gemeinsam auffindbar.
- Die Abhängigkeitsregeln sind auf wenige Importgrenzen reduziert und prüfbar.
- Route-Factories mit übergebenen Abhängigkeiten ermöglichen Tests mit Fakes.
- Verkettete Router erhalten die Typinferenz für `AppType` und `testClient`.

**Nachteile:**
- Es werden Regeln für gemeinsam genutzten Code und für die Aggregation in der Composition benötigt.
- Die Composition Root kann zu einem großen Verdrahtungsort wachsen.
- Die Importgrenzen müssen mit einem Werkzeug durchgesetzt werden, sonst sind sie nur Konvention.

### Alternative 2: Technische Schichten in der WebApp

Zentrale Verzeichnisse für `routes/`, `views/`, `schemas/` und `handlers/`.

**Vorteile:**
- Gleichartige Dateien liegen an einer Stelle.
- Für kleine Anwendungen leicht verständlich.

**Nachteile:**
- Ein Anwendungsfall verteilt sich über mehrere Verzeichnisse.
- Fachliche Zuständigkeiten sind aus der Verzeichnisstruktur nicht erkennbar.
- Widerspricht der Ausrichtung aus ADR-003.

### Alternative 3: Generische Vertical-Slice-Vorlage für Hono

Handler mit gespreadetem Middleware-Array in separater Datei, Use-Cases mit direktem Datenbankzugriff in der WebApp, `shared/db` und `shared/errors` in der Anwendung, keine Ereignisse.

**Vorteile:**
- Wenige Abstraktionen und geringer Anfangsaufwand.
- Als fertige Vorlage verfügbar.

**Nachteile:**
- Direkter Datenbankzugriff verletzt die Dependency Rule aus ADR-002 und ADR-005.
- Ein separates `handler.ts` verliert Pfad- und RPC-Typinferenz.
- Kein Domain-Layer, keine Ereignisse, kein Echtzeit-Konzept.

## Entscheidung

`apps/web` wird nach Alternative 1 aufgebaut. Die technische Detailbeschreibung (Ordnerstruktur, Code-Skizzen, Phasenplan) steht in `webapp.structure_v3.md`. Dieser ADR hält die verbindlichen Regeln fest.

**Schichten und Abhängigkeiten**

1. `apps/web` enthält ausschließlich Presentation (HTTP, Views, Auslieferung von Echtzeit-Ereignissen) und die Composition Root des Web-Prozesses. Domain und Application liegen in `packages/features`, Infrastructure implementiert die dort definierten Ports.
2. Nur `apps/web/src/composition/` importiert Infrastructure-Implementierungen und verbindet Features miteinander (Router, Renderer). Infrastructure-eigene Prozesse wie Worker setzen ihre Adapter selbst zusammen.
3. `templates/` und `shared/` importieren keine Features. Features importieren einander nicht. Die Regeln werden mit `eslint-plugin-boundaries` oder `dependency-cruiser` automatisiert geprüft.

**Aufbau und Konventionen**

4. Ein Feature liegt unter `features/<feature>`, ein Anwendungsfall ist ein Unterordner (Slice). Ordner sind kebab-case, Dateien heißen `<slice>.<rolle>.<ext>` mit den Rollen `route`, `schema`, `view`, `realtime`, `test`, `docs`.
5. Jedes Feature hat einen Feature-Router (`<feature>.routes.ts`), der seine Slices mountet. Geschützte Router registrieren die Authentifizierungs-Middleware ausdrücklich vor ihren Handlern. Fachliche Berechtigungen prüft der Use-Case, nicht die Route.
6. Handler stehen inline in der Route, es gibt kein `handler.ts`. Router werden verkettet aufgebaut. Slices bekommen ihre Use-Cases als Parameter (`createXRoute(deps)`), kein Service-Locator über `c.var`.
7. `*.schema.ts` prüft nur die Form der Eingabe. Die Route mappt auf ein Command aus `packages/features`. Fachliche Invarianten liegen in der Domain, Orchestrierung in der Application.
8. Views auf Feature-Ebene liefern Seiten über `c.render`, Views auf Slice-Ebene Fragmente über `c.html`. Views greifen nicht auf Datenbank oder Use-Cases zu.
9. Code wandert erst nach `features/<name>/shared` oder `shared/`, wenn mindestens zwei Slices ihn nutzen und dieselbe Regel teilen.
10. Dokumentation und Tests liegen im Feature bzw. Slice (`<feature>.docs.md` mit festem Gerüst, `*.test.ts(x)`). Use-Case-Tests gehören nach `packages/features`.

**Validierung und HTML**

11. Eingaben werden mit `zValidator` und Zod-Schemas über einen gemeinsamen Wrapper (`zv`) geprüft. Datastar-GET-Requests nutzen einen eigenen Validator für das JSON im Query-Parameter `datastar`.
12. Das Design-System liefert HTML-Strings vom gebrandeten Typ `SafeHtml`. Die Brücke in die Hono-JSX-Views akzeptiert nur diesen Typ. Escaping erfolgt kontextgetrennt für Text, Attribute und URLs und ist durch Tests abgesichert.

**Echtzeit (strukturrelevante Regeln)**

13. Pro User und Browser-Tab besteht genau ein SSE-Stream. Er ist ein eigenes Feature (`stream`) ohne Domain und ohne Import anderer Features. Kein Feature öffnet einen eigenen Stream.
14. Client Events sind Application-Verträge (Daten, kein HTML) und liegen in `packages/features`. Domain Events und Client Events teilen weder Namen noch Payload. Das Rendering liegt ausschließlich in `apps/web`: Jedes Feature liefert Renderer für seine Events, die Aggregation geschieht in `composition/realtime.ts`.
15. Die Datenbank ist die Wahrheit, der Stream ist ein Hinweis-Kanal. Ereignisse werden erst nach dem Commit publiziert. Clients gleichen ihren Stand über einen Cursor ab und deduplizieren über die Event-ID.
16. Echtzeit setzt einen langlebigen Server-Prozess voraus. Die Zielplattform wird vor der Umsetzung geprüft.

**Technische Basis:** Hono 4.x (ab 4.6.0) und Datastar 1.0.4. Versionsabhängige Details werden vor der Umsetzung in kleinen Spikes verifiziert.

Diese Lösung wird gegenüber den Alternativen bevorzugt, weil sie die Abhängigkeitsregeln aus ADR-002 mit der Colocation aus ADR-003 verbindet, die Typinferenz von Hono erhält und Echtzeit-Funktionen über eine einzige Stelle führt.

## Konsequenzen

### Positive Konsequenzen

- Änderungen an einem Anwendungsfall betreffen meist nur einen Slice-Ordner.
- Die Importregeln sind wenige und automatisiert prüfbar.
- Routen, Views und Renderer lassen sich mit Fakes ohne Datenbank und Redis testen.
- Neue Features erweitern die WebApp um Slices und Renderer, ohne bestehende Features zu ändern. Ein fehlender Renderer für ein neues Client Event wird vom Compiler gemeldet.
- Ein Stream pro Tab hält die Zahl offener Verbindungen kalkulierbar.

### Negative Konsequenzen

- Es werden Werkzeuge und Konfiguration für Importgrenzen benötigt.
- Die Composition Root bündelt viel Verdrahtung und muss gepflegt werden.
- Echtzeit erfordert einen langlebigen Prozess, einen Redis-Backplane ab mehreren Instanzen und einen definierten Abgleichsmechanismus.
- Handler inline und verkettete Router erzeugen längere Dateien, die bei Bedarf in Funktionen derselben Datei zerlegt werden müssen.
- Client Events enthalten teils Darstellungsdaten (z. B. Vorschautexte). Das ist zu beobachten.

### Offene Punkte

- [ToDo: Abweichung der Paketnamen klären. Dieser ADR und die technische Beschreibung verwenden `packages/infrastructure/database` und `packages/infrastructure/cache`, ADR-001, ADR-004 und ADR-005 nennen `packages/database` und kein Cache-Package. Entweder diese ADRs anpassen oder die Struktur angleichen.]
- [ToDo: ADR-005 lässt offen, ob Datenzugriffsverträge in den Features oder in `packages/database` liegen. Diese Struktur geht davon aus, dass die Application die Ports definiert. Die Entscheidung dort bestätigen.]
- [ToDo: Zielplattform festlegen und prüfen, ob dauerhafte SSE-Verbindungen und eine dauerhafte Redis-Subscription möglich sind.]
- [ToDo: Realtime-Zustellung in einem eigenen ADR festlegen (Zustellgarantien pro Event-Kategorie, Reconnect- und Resync-Verhalten, Cursor-Vertrag, Verbindungslimits, Outbox).]
- [ToDo: Werkzeug für Importgrenzen auswählen und in der CI verankern.]
- [ToDo: Spikes durchführen: Datastar-Wire-Format und SDK, Reconnect-Optionen, Signal-Transport bei GET und DELETE, Verhalten bei Fehlerantworten, Hono-Streaming-Details in der installierten Version.]
- [ToDo: entscheiden, ob `AppType` und RPC gebraucht werden, da die Antworten überwiegend HTML-Fragmente sind.]
- [ToDo: Layout-Varianten (z. B. für Authentifizierung) und Build- und Deployment-Struktur für `apps/web` festlegen.]
- [ToDo: Mindestumfang der Tests pro Slice festlegen (verknüpft mit ADR-003).]

## Verknüpfungen

- [ADR-001: Monorepo mit Turborepo](ADR-001-Monorepo-mit-Turborepo.md)
- [ADR-002: Clean Architecture](ADR-002-Clean-Architecture.md)
- [ADR-003: Vertical Slice Architecture](ADR-003-Vertical-Slice-Architecture.md)
- [ADR-004: Gemeinsame Packages](ADR-004-Gemeinsame-Packages.md)
- [ADR-005: Abstraktion des Datenzugriffs](ADR-005-Abstraktion-des-Datenzugriffs.md)
- `webapp-struktur_v3.md`: technische Detailbeschreibung (Ordnerstruktur, Code-Skizzen, Umsetzungsphasen)
