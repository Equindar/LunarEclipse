# Review: WebApp-Struktur (apps/web)

**Bezugsstand:** `webapp-struktur_v2.md` -- Stand 19.12.2026\
**Review-Datum:** 21.12.2026\
**Geltungsbereich:** Ausschließlich die am 19.12.2026 vorgelegte Version
der WebApp-Struktur (Version 2).

> **Wichtige Versionsabgrenzung:** Dieses Review bezieht sich explizit
> auf `webapp-struktur_v2.md` mit dem ausgewiesenen Stand
> **19.12.2026**. Es ist kein Review einer späteren Überarbeitung.
> Änderungen, die nach diesem Stand vorgenommen werden, sind nicht
> automatisch berücksichtigt. Die Aussagen und Fundstellen beziehen sich
> auf die Gliederung und Code-Skizzen dieser Version.

------------------------------------------------------------------------

## 1. Gesamtbewertung

Die Version vom 19.12.2026 ist architektonisch eine tragfähige
Grundlage. Die Kombination aus Clean Architecture, Vertical Slice
Architecture mit Colocation und einer Composition Root für die WebApp
ist schlüssig. Besonders positiv sind:

-   Die Abhängigkeitsrichtung von `apps/web` zu `packages/features` und
    von Infrastructure zu den durch Application definierten Ports.
-   Die klare Trennung zwischen Domain Events und Client Events.
-   Die Aggregation der Feature-Router und Realtime-Renderer in der
    Composition Root.
-   Die generischen Realtime-Bausteine, die keine fachlichen Features
    importieren.
-   Die begrenzten Queues pro Verbindung und die Berücksichtigung von
    mehreren Tabs.
-   Die geplante Testbarkeit über Route-Factories und Fake-Dependencies.

Ein grundlegender Umbau der Ordnerstruktur ist nicht erforderlich. Die
wesentlichen offenen Punkte liegen in den Zustell- und
Wiederherstellungsgarantien des Realtime-Systems sowie im Lebenszyklus
einer SSE-Verbindung.

**Empfehlung:** Die Struktur beibehalten, die nachfolgenden Korrekturen
in das Konzept übernehmen und die versionsabhängigen Details in kleinen
Spikes mit den tatsächlich installierten Hono- und Datastar-Versionen
verifizieren.

## 2. Kritische Korrekturen vor der Implementierung

### 2.1 Publish nach Commit reicht ohne laufende Synchronisierung nicht aus

**Fundstelle:** Abschnitt 5.7, insbesondere Zeilen 331--336.

Die Version vom 19.12.2026 beschreibt Publish nach Commit als zunächst
ausreichende Lösung für reine Stream-Hinweise, weil verlorene Hinweise
beim nächsten Cursor-Abgleich nachgeholt würden.

Das ist nur dann ausreichend, wenn der Client den Cursor-Abgleich nicht
ausschließlich beim Reconnect ausführt. Ein Event kann nach dem
Datenbank-Commit verloren gehen, während die SSE-Verbindung weiterhin
offen bleibt. In diesem Fall erfährt der Client nicht, dass er einen
veralteten Stand anzeigt.

**Korrektur:**

-   Den Cursor-Abgleich beim Verbindungsaufbau beibehalten.
-   Zusätzlich festlegen, wie ein während einer bestehenden Verbindung
    verlorener Hinweis erkannt wird.
-   Mögliche Strategien sind ein periodischer leichter Abgleich, eine
    erkennbare Backplane-Unterbrechung mit anschließendem Resync oder
    eine Outbox mit verlässlicher Zustellung.
-   Die erforderliche Garantie pro Event-Kategorie festlegen. Ein
    unverbindlicher UI-Hinweis benötigt nicht dieselbe Zustellgarantie
    wie ein geschäftskritisches Integrationsereignis.

Ein bloßes „beim nächsten Reconnect nachholen" verhindert keine
dauerhaft veraltete UI bei einer offen gebliebenen Verbindung.

### 2.2 `excludeConnectionId` fehlt im Publisher-Port

**Fundstelle:** Abschnitte 5.2 und 5.7, insbesondere Zeilen 135--136 und
338.

Die Envelope sieht `excludeConnectionId` vor, und Abschnitt 5.7
beschreibt, dass die sendende Verbindung beim Fan-out ausgelassen werden
soll. Der definierte `UserEventPublisher.publish()`-Vertrag besitzt
jedoch keinen Parameter, über den diese Information übergeben werden
kann.

Damit ist die beschriebene Absender-Ausnahme über den aktuellen Port
nicht vollständig implementierbar.

**Korrektur:** Technische Publish-Metadaten ergänzen, beispielsweise:

``` ts
export interface PublishOptions {
  excludeConnectionId?: string;
}

export interface UserEventPublisher<M extends object> {
  publish<K extends keyof M & string>(
    userId: string,
    type: K,
    payload: M[K],
    options?: PublishOptions
  ): Promise<void>;
}
```

Die Connection-ID muss aus einem vertrauenswürdigen Serverkontext
stammen und darf nicht ungeprüft vom Client übernommen werden. Die
technische Zustelloption sollte nicht Bestandteil der fachlichen
Event-Payload werden.

### 2.3 Stream-Initialisierung im Layout ist trotz optionalem User bedingungslos

**Fundstelle:** Abschnitt 7, insbesondere Zeilen 412--421.

`LayoutProps` definiert `user` als optional. Das Layout öffnet den
Stream jedoch unabhängig davon:

``` tsx
<body data-init="@get('/stream', {openWhenHidden: true})">
```

Damit versuchen auch öffentliche Seiten, den authentifizierten
Stream-Endpunkt aufzurufen.

**Korrektur:** Entweder öffentliche und authentifizierte Layouts trennen
oder die Stream-Initialisierung nur für authentifizierte Seiten
ausgeben. Die konkrete bedingte JSX-Attributausgabe muss mit der
eingesetzten Hono-JSX-Version und Datastar-Version getestet werden.

### 2.4 Regulärer Stream-Abbruch und Reconnect-Verhalten müssen explizit definiert werden

**Fundstelle:** Abschnitte 5.4, 5.6 und 5.8.

Die Queue-Überlaufstrategie schließt die Verbindung, damit der Client
anschließend neu synchronisieren kann. Das Konzept darf aber nicht
voraussetzen, dass jede reguläre serverseitige Beendigung automatisch
einen neuen Datastar-Request auslöst.

**Korrektur:**

-   Das tatsächliche Reconnect-Verhalten von Datastar 1.0.4 im Spike
    verifizieren.
-   Einen expliziten Wiederverbindungsmechanismus für absichtlich
    geschlossene Streams definieren.
-   Festlegen, wie der Client nach Queue-Überlauf, Server-Shutdown und
    Backplane-Unterbrechung wieder in einen synchronisierten Zustand
    gelangt.
-   Unterscheiden, ob ein Transportfehler, ein absichtlicher Close oder
    eine notwendige Resynchronisierung vorliegt.

Der Reconnect-Mechanismus gehört in Phase 1/4 und darf nicht als spätere
reine Betriebsoptimierung behandelt werden.

## 3. Risiken im SSE-Hub und Stream-Lebenszyklus

### 3.1 Heartbeat und Event-Auslieferung benötigen einen gemeinsamen Schreibpfad

**Fundstelle:** Abschnitt 5.6, insbesondere Zeilen 295--315.

Die Events werden über `StreamConnection.drain()` seriell verarbeitet.
Der Heartbeat schreibt dagegen unabhängig davon direkt in denselben
Stream:

``` ts
const heartbeat = setInterval(
  () => void stream.write(": keepalive\n\n"),
  15_000
);
```

Damit existieren zwei Schreibpfade auf derselben Verbindung. Außerdem
wird ein möglicherweise abgelehntes Promise aus dem Intervall nicht
kontrolliert behandelt.

**Empfehlung:** Alle Schreiboperationen -- Datastar-Patches, Heartbeats
und gegebenenfalls Resync-Signale -- über einen gemeinsamen seriellen
Writer führen. Die genaue Schreibmethode und das Kommentarformat gegen
die installierte Hono-Version testen. Der Hono-Stream-API-Vertrag ist
anhand der verwendeten Version zu prüfen; nicht allein aus einer
Beispielsignatur auf die installierte Version schließen.

### 3.2 `close()` beendet keine bereits laufende `deliver()`-Operation

**Fundstelle:** Abschnitt 5.4, insbesondere Zeilen 188--208.

`close()` setzt `closed` und leert die Queue. Eine bereits laufende
Operation in `await this.deliver(next)` wird dadurch jedoch nicht
notwendigerweise abgebrochen.

**Empfehlung:**

-   Den Verbindungslebenszyklus klar definieren, zum Beispiel
    `created → attached → closing → closed`.
-   `close()` idempotent gestalten.
-   Für lang laufende Schreiboperationen eine Abbruchmöglichkeit über
    `AbortController`/`AbortSignal` vorsehen, sofern die verwendete
    Stream-API dies unterstützt.
-   Fehler und Cleanup so koordinieren, dass parallele Abort-, Overflow-
    und Error-Pfade keine inkonsistente Registry hinterlassen.

### 3.3 Cleanup sollte zentral und idempotent sein

**Fundstelle:** Abschnitt 5.6, insbesondere Zeilen 308--317.

`detach()` wird sowohl im Abort-Handler als auch im `finally`
aufgerufen. Das kann funktionieren, sollte aber ausdrücklich als
idempotenter Vorgang abgesichert sein.

**Empfehlung:** Den Lebenszyklus und das Cleanup zentral kapseln. Das
Entfernen aus der Registry, das Schließen der Connection und das Beenden
der Stream-Verarbeitung sollten auch bei gleichzeitig eintreffenden
Abort-, Overflow- und Fehlerereignissen sicher sein.

### 3.4 Verbindungslimit ist pro Prozessinstanz, nicht global

**Fundstelle:** Abschnitte 5.3 und 5.8.

Die `UserStreamHub`-Registry liegt im Prozessspeicher. Das Limit
`maxConnectionsPerUser` gilt deshalb nur pro Serverinstanz.

Bei mehreren Instanzen kann ein Benutzer das konfigurierte Limit
insgesamt mehrfach ausschöpfen.

**Empfehlung:** Im Dokument ausdrücklich „Limit pro Instanz" schreiben,
sofern das beabsichtigt ist. Ein globales Limit würde eine verteilte
Koordination, beispielsweise über Redis, erfordern und sollte nur bei
tatsächlichem Bedarf eingeführt werden.

## 4. Typisierung und Event-Verträge

### 4.1 Generische Einschränkung `Record<string, unknown>` prüfen

**Fundstelle:** Abschnitte 5.2 und 5.5.

Die Event-Map wird an mehreren Stellen mit
`M extends Record<string, unknown>` eingeschränkt. Das kann bei
konkreten TypeScript-Interfaces ohne String-Index-Signature unnötige
Kompatibilitätsprobleme erzeugen.

**Empfehlung:** Für die Event-Map zunächst `M extends object` verwenden
und die zulässigen Event-Keys weiterhin über `keyof M & string`
ableiten. Vor der Änderung einen Compile-Time-Test mit den tatsächlich
verwendeten Event-Interfaces ergänzen.

### 4.2 Renderer-Aggregation ist gut, Duplicate-Registrierungen sollten erkannt werden

**Fundstelle:** Abschnitt 5.5.

Die Aufteilung in Feature-Renderer und Aggregation in
`composition/realtime.ts` ist richtig. Die Aggregation per Objekt-Spread
kann jedoch doppelte Event-Namen still überschreiben:

``` ts
const renderers: RendererMap<ClientEvents> = {
  ...chatRenderers,
  ...notificationRenderers,
  ...accountRenderers,
};
```

**Empfehlung:** Zusätzlich zur Compile-Time-Vollständigkeit eine
Laufzeitprüfung für doppelte Registrierungen vorsehen oder eine
Registry-Funktion verwenden, die eine doppelte Registrierung
zurückweist.

### 4.3 FIFO der lokalen Queue ist keine fachliche Ereignisreihenfolge

**Fundstelle:** Abschnitte 5.4 und 5.7.

Die Queue verarbeitet Events seriell in der Reihenfolge ihres
Eintreffens. Sie garantiert nicht, dass parallele Publisher oder Redis
die fachlich gewünschte Reihenfolge einhalten.

**Empfehlung:** Die Garantie präzise formulieren:

> Die Queue garantiert FIFO-Verarbeitung in Empfangsreihenfolge. Eine
> fachliche oder transaktionsübergreifende Ereignisreihenfolge wird
> dadurch nicht garantiert.

Für Chat-Nachrichten sollte die Sortierung anhand eines persistenten
Nachrichten-Cursors oder einer fachlich definierten Sequenz erfolgen,
nicht anhand der Empfangsreihenfolge im SSE-Hub.

### 4.4 Cursor-Resynchronisierung braucht einen konkreten Vertrag

**Fundstelle:** Abschnitt 5.7, insbesondere Zeilen 331 und 338.

„Cursor-basiert abgleichen" ist als Ziel richtig, aber noch keine
ausreichende technische Spezifikation.

Festzulegen sind:

-   Welche Ressource beziehungsweise welcher Scope den Cursor besitzt
    (z. B. Raum oder Benutzer).
-   Welche Ordnung der Cursor garantiert.
-   Wie neue Datensätze nach einem Cursor geladen werden.
-   Wie Duplikate behandelt werden.
-   Wie das Zeitfenster zwischen Registrierung der Verbindung und
    Datenbankabfrage geschlossen wird.

**Empfehlung:** Den Verbindungsaufbau so gestalten, dass kein Event
zwischen Synchronisationsabfrage und Registrierung verloren gehen kann.
Eine mögliche Strategie ist, die Verbindung zunächst zu registrieren,
einen konsistenten Ausgangspunkt zu bestimmen und danach den
persistenten Stand abzugleichen. Die genaue Reihenfolge und
Deduplizierung muss im Spike validiert werden.

UUIDs sind nicht automatisch monoton oder chronologisch und deshalb
nicht ohne Weiteres als Sequenzcursor geeignet.

## 5. Hono- und Datastar-Integration

### 5.1 Verkettete Router-Komposition beibehalten

**Fundstelle:** Abschnitte 4 und 7.

Die verkettete Definition der Hono-Router ist für die Erhaltung der
Typinferenz bei RPC-/`testClient`-Nutzung sinnvoll. Die vorgesehene
Factory-Struktur mit injizierten Dependencies ist ebenfalls gut testbar.

**Empfehlung:** Diese Entscheidung beibehalten. In einem
Compile-Time-Spike prüfen, ob `AppType`, Router-Mounting,
`ContextRenderer`-Augmentation und die installierte Hono-Version wie
erwartet zusammenspielen.

### 5.2 Datastar-Initialisierung und `openWhenHidden`

**Fundstelle:** Abschnitt 7, insbesondere Zeilen 419--421.

Die Verwendung von `data-init` und die explizite Option
`openWhenHidden: true` sind für die vorgesehene Stream-Initialisierung
plausibel. Das eigentliche Problem ist die bedingungslose
Initialisierung im Layout mit optionalem User.

**Empfehlung:** Im Spike mit Datastar 1.0.4 prüfen: - Initialisierung
auf authentifizierten Seiten. - Keine Initialisierung auf öffentlichen
Seiten. - Verhalten bei verborgenem Tab. - Verhalten bei serverseitigem
Close und Reconnect. - Verhalten bei Navigation und erneutem
Initialisieren.

### 5.3 GET- und DELETE-Signale nicht aus SDK-Annahmen ableiten

**Fundstelle:** Abschnitt 6, insbesondere Zeilen 369--386.

Der eigene `datastarSignals()`-Validator ist für JSON-kodierte Signals
im Query-Parameter sinnvoll. Das konkrete Verhalten von DELETE sollte
jedoch mit der eingesetzten Datastar-Version und dem tatsächlichen
Client-Verhalten getestet werden.

**Empfehlung:** GET und DELETE separat testen und die
HTTP-Transportregeln in `shared/http/validator.ts` dokumentieren. Nicht
ungeprüft von einem SDK-Verhalten auf alle Requests schließen.

### 5.4 Fehlerantworten brauchen einen definierten Patch-Zielbereich

**Fundstelle:** Abschnitt 6, insbesondere Zeilen 359--387.

Die Unterscheidung zwischen HTML-Fragmenten für Datastar-Requests und
JSON für normale Requests ist sinnvoll. Ein allgemeines
`FormErrors`-Fragment definiert aber noch nicht, wo der Fehler auf einer
Seite eingefügt werden soll.

**Empfehlung:** Pro Slice beziehungsweise Formular den Fehlerbereich und
den passenden Patch-Modus festlegen. Sicherstellen, dass Fehler mehrerer
Formulare auf derselben Seite nicht im falschen Bereich erscheinen.

## 6. Clean Architecture und Vertical Slice Architecture

Die grundlegende Schichtenzuordnung und Abhängigkeitsrichtung sind in
der Version vom 19.12.2026 schlüssig:

-   `apps/web` enthält die Presentation und die Composition Root des
    Web-Prozesses.
-   `packages/features` enthält Application und Domain.
-   Infrastructure implementiert die durch Application definierten
    Ports.
-   Domain und Application importieren keine
    Infrastructure-Implementierungen.
-   Fachliche Features importieren einander nicht direkt.
-   Die Composition Root aggregiert Router und Renderer.

### 6.1 Application-Handler für Domain Events explizit verorten

**Fundstelle:** Abschnitt 5.1.

Die Übersetzung von Domain Events in Client Events sollte in einem
Application-Handler des zuständigen Features stattfinden, nicht in
`apps/web`.

Der Handler: - reagiert auf fachliche Ereignisse, - ermittelt fachliche
Empfänger, - führt notwendige Berechtigungsprüfungen durch, -
veröffentlicht über den Application-Port `UserEventPublisher`.

Die Redis-Subscription und die technische Zustellung bleiben in
Infrastructure. So kann dieselbe fachliche Verarbeitung auch von anderen
Anwendungen oder Workern verwendet werden.

### 6.2 `SafeHtml` ist eine Compile-Time-Konvention, keine vollständige Sicherheitsgarantie

**Fundstelle:** Abschnitt 7, insbesondere Zeilen 436--450.

Der Brand-Typ verhindert nicht zur Laufzeit, dass unsicherer Inhalt als
`SafeHtml` markiert wird. Die Sicherheit hängt von der Implementierung
der Template-Funktion und der korrekten Behandlung der jeweiligen
HTML-Kontexte ab.

**Empfehlung:**

-   Text- und Attributkontexte getrennt behandeln.
-   URL-Attribute zusätzlich auf erlaubte Protokolle prüfen.
-   Keine ungeprüften dynamischen Werte in JavaScript- oder CSS-Kontexte
    einsetzen.
-   `unsafeRaw()` streng begrenzen und gezielt testen.
-   Tests für HTML-Text, Attribute, URLs und gefährliche Eingaben
    vorsehen.

Ein allgemeines `escapeHtml()` ist nicht automatisch für alle HTML-,
Attribut-, URL-, JavaScript- und CSS-Kontexte ausreichend.

## 7. Empfohlene Anpassung der Umsetzungsphasen

Die in Abschnitt 10 der Version vom 19.12.2026 beschriebene Reihenfolge
ist sinnvoll. Folgende Ergänzungen sollten aufgenommen werden:

  -----------------------------------------------------------------------
  Phase                               Ergänzung
  ----------------------------------- -----------------------------------
  Phase 0 -- Plattform und Versionen  SSE-Abbruch, regulären Close,
                                      Proxy-Timeouts und Graceful
                                      Shutdown auf der Zielplattform
                                      testen.

  Phase 1 -- Spikes                   Reconnect-Verhalten, Heartbeat,
                                      parallele Schreibvorgänge,
                                      GET-/DELETE-Signale und
                                      Datastar-Fehlerantworten
                                      verifizieren.

  Phase 2 -- App-Gerüst               Öffentliche und authentifizierte
                                      Layouts einschließlich bedingter
                                      Stream-Initialisierung testen.

  Phase 3 -- Erster Slice             Vollständigen HTTP- und
                                      Application-Fehlerpfad sowie die
                                      Autorisierung testen.

  Phase 4 -- Realtime lokal           Cursor-Vertrag, Race Conditions
                                      beim Resync, Connection-Lifecycle,
                                      Queue-Überlauf und
                                      Absender-Ausnahme implementieren.

  Phase 5 -- Skalierung               Redis-Ausfälle, doppelte Events,
                                      Backplane-Reconnect und
                                      gegebenenfalls Outbox testen.

  Phase 6 -- Betrieb                  Graceful Shutdown, Metriken,
                                      Lasttests und
                                      Multi-Instance-Verhalten prüfen.
  -----------------------------------------------------------------------

Wichtig: Zunächst nur einen vollständigen Realtime-Anwendungsfall --
beispielsweise Chat -- umsetzen. Das generische Framework sollte aus
diesem konkreten Anwendungsfall heraus stabilisiert werden, statt
sämtliche Abstraktionen vorab vollständig auszubauen.

## 8. Maßnahmenliste

### Vor Beginn der Implementierung

1.  Publish nach Commit um einen Mechanismus zur Erkennung verpasster
    Events ergänzen.
2.  `excludeConnectionId` über den Publisher-Port transportierbar
    machen.
3.  Stream-Initialisierung auf authentifizierte Seiten begrenzen.
4.  Reconnect-Verhalten nach regulärem Stream-Close verbindlich
    festlegen.
5.  Heartbeat und Event-Auslieferung über einen gemeinsamen Schreibpfad
    führen.
6.  Abbruch und Cleanup laufender Deliver-Operationen definieren.
7.  Generische Event-Map-Einschränkung `Record<string, unknown>` prüfen.
8.  Cursor- und Resynchronisierungsvertrag konkretisieren.

### Im jeweiligen technischen Spike verifizieren

9.  Duplicate-Check für Renderer-Registrierungen.
10. Fachliche Reihenfolge und Deduplizierung von Events.
11. Reichweite des Verbindungslimits (pro Instanz oder global).
12. Kontextgerechtes Escaping der `SafeHtml`-Brücke.
13. Datastar-Signaltransport bei DELETE.
14. Fehlerfragment und Patch-Zielbereich pro Slice.
15. Hono-Typinferenz und Runtime-API gegen die installierte Version.

## 9. Referenzen und technische Dokumentation

Die folgenden offiziellen Dokumentationsbereiche sind für die Umsetzung
relevant. Die konkrete API muss jeweils mit der tatsächlich
installierten Paketversion abgeglichen werden.

-   Hono -- Streaming Helper: https://hono.dev/docs/helpers/streaming
-   Hono -- RPC: https://hono.dev/docs/guides/rpc
-   Hono -- Testing: https://hono.dev/docs/guides/testing
-   Hono -- Middleware: https://hono.dev/docs/guides/middleware
-   Datastar -- Dokumentation: https://data-star.dev/
-   Datastar -- SDKs und Integrationen:
    https://data-star.dev/reference/sdks
-   Datastar -- Releases:
    https://github.com/starfederation/datastar/releases

Hinweis: Die im ursprünglichen Review herangezogenen versionsbezogenen
Aussagen zu Hono und Datastar sind vor der Umsetzung anhand der
installierten Versionen und der jeweils aktuellen offiziellen
Dokumentation erneut zu prüfen. Dieses Dokument ersetzt keinen Versions-
oder Integrationstest.

## 10. Abschließende Empfehlung

Die WebApp-Struktur vom **19.12.2026** ist eine gute Grundlage. Die
Ordnerstruktur, die Schichtenzuordnung und die grundsätzliche
Composition-Strategie sollten beibehalten werden.

Der wichtigste Überarbeitungsbedarf liegt in den technischen Garantien
des Realtime-Systems:

-   Was bedeutet erfolgreiche Veröffentlichung?
-   Wie wird ein verlorener Hinweis während einer bestehenden Verbindung
    erkannt?
-   Wie wird eine Verbindung zuverlässig beendet?
-   Wie verbindet sich der Client nach einem regulären Close erneut?
-   Wie verhindert der Cursor-Abgleich Lücken und behandelt Duplikate?
-   Welche Reihenfolge ist tatsächlich garantiert?

Erst wenn diese Fragen im Konzept und in einem kleinen Spike beantwortet
sind, sollte der SSE-Hub als wiederverwendbare Infrastruktur umgesetzt
werden.

**Fazit:** Keine grundlegende Neuarchitektur erforderlich. Die Version
vom 19.12.2026 sollte gezielt an den beschriebenen Stellen korrigiert
und anschließend mit einem vollständigen Chat-Realtime-Slice validiert
werden.
