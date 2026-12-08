# Implementierung von `@lunareclipse/graphics`

## 1. Ziel und Kontext

Entwickle ein eigenständiges Graphics-Package für das LunarEclipse-Projekt.

Das Package soll eine kleine, modulare Rendering- und Animationsarchitektur bereitstellen, mit der grafische Szenen unabhängig von ihrer späteren Darstellungstechnologie simuliert und gerendert werden können.

Die Architektur soll insbesondere folgende Anwendungsfälle unterstützen:

- Animierte Grid-Hintergründe mit Partikeln.
- Partikelsysteme mit unterschiedlichen Bewegungs- und Darstellungsregeln.
- Grafische Visualisierungen und Animationen.
- Spätere Darstellung von Terrain und topologischen Höhenkarten.
- Wiederverwendbare grafische Komponenten für das Design-System.

Die Engine soll zunächst mit einem SVG-Renderer beginnen. Eine spätere Erweiterung um Canvas 2D oder WebGL muss möglich sein, ohne die Simulationslogik neu implementieren zu müssen.

**Wichtig:** Entwickle keine vollständige Game-Engine. Implementiere eine bewusst kleine und nachvollziehbare Architektur mit klaren Verantwortlichkeiten und Erweiterungspunkten.

---

## 2. Technologische Rahmenbedingungen

- TypeScript
- pnpm Workspaces
- TurboRepo
- ESM
- Strikte TypeScript-Konfiguration
- Keine React-Abhängigkeit
- Keine Datastar-Abhängigkeit
- Keine Tailwind-Abhängigkeit
- Keine unnötigen externen Abhängigkeiten
- Browser als primäre Laufzeitumgebung

Das Package muss unabhängig von `@lunareclipse/design` funktionieren.

Die UI-Schicht darf `@lunareclipse/graphics` verwenden, aber nicht umgekehrt.

Die Graphics-Engine darf keine Annahmen darüber treffen, wie sie in eine konkrete Website oder UI-Komponente eingebunden wird.

---

## 3. Architekturprinzipien

Die Architektur basiert auf einer konsequenten Trennung von drei Verantwortlichkeiten:

### Simulation

Verantwortlich für die Berechnung und Veränderung des Zustands.

Beispiele:
- Partikelbewegung
- Geschwindigkeit
- Position
- Lebensdauer
- Kollisionen
- Zustandsübergänge

### Scene Management

Verantwortlich für die Verwaltung der grafischen Szene und ihrer Bestandteile.

Beispiele:
- Szenenstruktur
- Hinzufügen und Entfernen von Objekten
- Verwaltung von SceneNodes
- Hierarchische Gruppierung
- Szenenlebenszyklus

### Rendering

Verantwortlich für die Darstellung des aktuellen Zustands.

Beispiele:
- SVG-Elemente erstellen
- SVG-Attribute aktualisieren
- Canvas-Zeichenbefehle ausführen
- Ressourcen freigeben

**Grundregel:** Die Simulation darf keine Kenntnisse über SVG, Canvas, DOM-Elemente oder konkrete Renderer besitzen.

Ebenso darf ein Renderer keine Spielregeln oder Simulationslogik implementieren.

Die Kommunikation erfolgt über klar definierte Datenstrukturen und Schnittstellen.

---

# 4. Grundstruktur des Packages

Erstelle folgende Verzeichnisstruktur:

```text
packages/graphics/
├── src/
│   ├── core/
│   │   ├── AnimationLoop.ts
│   │   ├── AnimationLoop.test.ts
│   │   ├── AnimationLoop.types.ts
│   │   ├── Scene.ts
│   │   ├── Scene.test.ts
│   │   ├── SceneNode.ts
│   │   ├── SceneNode.test.ts
│   │   ├── Renderer.ts
│   │
│   ├── systems/
│   │   ├── ParticleSystem.ts
│   │   ├── ParticleSystem.types.ts
│   │   └── particles/
│   │       ├── Particle.ts
│   │       └── ParticleConfig.ts
│   │
│   ├── renderers/
│   │   └── svg/
│   │       └── SvgRenderer.ts
│   │
│   ├── utils/
│   │
│   └── index.ts
│
├── package.json
└── tsconfig.json
```

Die Struktur darf angepasst werden, sofern dadurch eine bessere fachliche Trennung erreicht wird.

Vermeide jedoch unnötige Verschachtelungen und zusätzliche Abstraktionen ohne konkreten Nutzen.

---

# 5. AnimationLoop

## Aufgabe

Der `AnimationLoop` verwaltet den zeitlichen Ablauf der Animation.

Er ist für die zentrale Update-Schleife verantwortlich und entkoppelt die Simulation von der Darstellung.

Verwende `requestAnimationFrame`.

### Anforderungen

Der AnimationLoop muss:

- gestartet und gestoppt werden können.
- einen pausierten Zustand unterstützen.
- die verstrichene Zeit zwischen zwei Frames berechnen.
- einen Delta-Time-Wert an die Simulation übergeben.
- einen maximalen Delta-Time-Wert unterstützen, um große Zeitsprünge nach Tab-Wechseln zu verhindern.
- Simulation und Rendering in einer definierten Reihenfolge ausführen.
- keine eigenen Kenntnisse über Partikelsysteme oder konkrete SceneNodes besitzen.

### Vorgeschlagene Schnittstelle

```typescript
interface AnimationLoopConfig {
  maxDeltaTime?: number;
}

class AnimationLoop {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;

  get running(): boolean;
  get paused(): boolean;
}
```

Der AnimationLoop erhält die zu aktualisierenden und darzustellenden Objekte über definierte Schnittstellen oder Callbacks.

Beispielsweise:

```typescript
interface Updatable {
  update(deltaTime: number): void;
}

interface Renderable {
  render(): void;
}
```

Überlege, ob eine gemeinsame Schnittstelle sinnvoll ist oder ob Update und Rendering bewusst getrennt bleiben sollten.

### Zeitberechnung

Verwende Sekunden als Einheit für `deltaTime`.

Beispiel:

```typescript
const deltaTime = Math.min(
  (timestamp - previousTimestamp) / 1000,
  maxDeltaTime
);
```

Der erste Frame muss einen Delta-Time-Wert von `0` erhalten.

Ein pausierter Loop darf keine Simulationszeit akkumulieren.

### Weitere Überlegungen

- Vermeide mehrere gleichzeitig laufende `requestAnimationFrame`-Schleifen innerhalb einer Instanz.
- Verhindere mehrfaches Starten.
- Gib beim Stoppen die geplanten Animation-Frames frei.
- Verwende eine saubere Lebenszyklusverwaltung.
- Vermeide Memory Leaks.

Ein späteres Fixed-Timestep-Verfahren für deterministische Simulationen soll möglich bleiben, ist aber nicht Bestandteil der ersten Implementierung.

---

# 6. SceneNode

## Aufgabe

Ein `SceneNode` repräsentiert ein Element innerhalb einer grafischen Szene.

Er bildet die Grundlage für eine optionale hierarchische Szenenstruktur.

Beispiele:

- GridNode
- ParticleSystem
- ParticleNode
- GroupNode
- TerrainNode

### Anforderungen

Ein SceneNode soll:

- eine eindeutige ID besitzen.
- einen optionalen Parent besitzen.
- mehrere Child-Nodes verwalten können.
- hinzugefügt und entfernt werden können.
- einen eigenen Aktivierungszustand besitzen.
- einen definierten Lebenszyklus unterstützen.
- seine Children aktualisieren können.

### Vorgeschlagene Schnittstelle

```typescript
abstract class SceneNode {
  readonly id: string;

  parent: SceneNode | null;
  children: SceneNode[];

  visible: boolean;
  enabled: boolean;

  add(node: SceneNode): void;
  remove(node: SceneNode): void;

  update(deltaTime: number): void;
  dispose(): void;
}
```

Überlege, ob `update()` und `render()` tatsächlich direkt Bestandteil des SceneNode sein sollten oder ob das Rendering ausschließlich dem Renderer überlassen wird.

Bevorzuge eine Architektur, in der SceneNodes keine SVG- oder Canvas-Elemente besitzen.

### Hierarchie

Die SceneNode-Struktur soll das Composite Pattern unterstützen.

Ein Parent kann mehrere Children besitzen.

Die Aktualisierung kann rekursiv erfolgen.

Beachte:
- Ein Node darf nicht gleichzeitig mehreren Parents gehören.
- Zyklen in der Hierarchie müssen verhindert werden.
- Ein Node darf nicht sein eigener Parent sein.
- Entfernte Nodes dürfen nicht unkontrolliert weiter aktualisiert werden.
- Änderungen an der Child-Liste während einer Iteration müssen sicher behandelt werden.

Ein Visitor Pattern ist zunächst nicht erforderlich.

---

# 7. Scene

## Aufgabe

Die `Scene` repräsentiert die gesamte grafische Szene.

Sie ist der zentrale Einstiegspunkt für die Verwaltung der SceneNodes.

Eine Scene kann beispielsweise ein vollständiges GridBackground oder eine Terrainvisualisierung darstellen.

### Anforderungen

Die Scene muss:

- mehrere Root-Nodes verwalten.
- Nodes hinzufügen und entfernen können.
- alle aktiven Nodes aktualisieren.
- ihre Ressourcen und Nodes beim Dispose freigeben.
- einem Renderer zur Darstellung übergeben werden können.
- unabhängig vom konkreten Renderer bleiben.

### Vorgeschlagene Schnittstelle

```typescript
class Scene {
  add(node: SceneNode): void;
  remove(node: SceneNode): void;

  update(deltaTime: number): void;

  dispose(): void;
}
```

Die Scene soll keine Kenntnis von SVG, Canvas oder HTML besitzen.

### Lebenszyklus

Definiere einen nachvollziehbaren Lebenszyklus:

1. Scene erstellen.
2. SceneNodes hinzufügen.
3. Scene mit einem Renderer verbinden.
4. AnimationLoop starten.
5. Scene aktualisieren und rendern.
6. AnimationLoop stoppen.
7. Renderer und Scene freigeben.

Verhindere, dass das Entfernen eines Nodes versehentlich die gesamte Scene zerstört.

---

# 8. ParticleSystem

## Aufgabe

Das ParticleSystem ist das erste konkrete Simulationssystem der Engine.

Es verwaltet eine Menge von Partikeln und berechnet deren Bewegung unabhängig vom Rendering.

Ein Partikel ist zunächst ein einfaches Datenobjekt und kein DOM-Element.

### Particle

Beispielhafte Datenstruktur:

```typescript
interface Particle {
  id: string;

  x: number;
  y: number;

  velocityX: number;
  velocityY: number;

  age: number;
  lifetime: number;

  active: boolean;
}
```

Die konkrete Datenstruktur darf erweitert werden.

### ParticleConfig

```typescript
interface ParticleSystemConfig {
  maxParticles: number;
  spawnRate: number;

  minSpeed: number;
  maxSpeed: number;

  minLifetime: number;
  maxLifetime: number;
}
```

### Anforderungen

Das ParticleSystem muss:

- eine konfigurierbare maximale Partikelanzahl besitzen.
- Partikel erzeugen und entfernen können.
- Partikel anhand ihrer Geschwindigkeit bewegen.
- Delta-Time für zeitunabhängige Bewegung verwenden.
- die Lebensdauer der Partikel verwalten.
- abgelaufene Partikel entfernen.
- die maximale Partikelanzahl niemals überschreiten.
- Partikel unabhängig von ihrer Darstellung verwalten.

### Erweiterbarkeit

Die Spawn-Logik soll später austauschbar sein.

Denkbar sind:
- zufälliger Spawn innerhalb eines Bereichs.
- Spawn an den vier Außenkanten eines Viewports.
- Spawn an bestimmten Koordinaten.
- Spawn anhand einer Geometrie.

Die Bewegungslogik soll ebenfalls später erweiterbar sein.

Beispiele:
- lineare Bewegung.
- Bewegung entlang eines Grids.
- zufällige Richtungsänderungen.
- Bewegung entlang vorgegebener Pfade.

Implementiere zunächst nur eine einfache lineare Bewegung mit konfigurierbarer Geschwindigkeit.

### Performance

Achte auf:
- möglichst wenig temporäre Objektallokationen in `update()`.
- kontrollierte Verwaltung der Partikel.
- keine DOM-Manipulation innerhalb des ParticleSystems.
- eine klare Trennung zwischen Partikeldaten und Darstellung.

Ein Object Pool kann später sinnvoll sein, muss aber nicht ohne messbaren Bedarf von Anfang an implementiert werden.

---

# 9. Renderer

## Aufgabe

Ein Renderer übersetzt eine Scene in eine konkrete grafische Darstellung.

Der Renderer kennt die Rendering-Technologie, aber keine Simulationsregeln.

### Vorgeschlagene Schnittstelle

```typescript
interface Renderer {
  mount(container: HTMLElement): void;

  render(scene: Scene): void;

  resize(width: number, height: number): void;

  dispose(): void;
}
```

Überprüfe, ob diese Schnittstelle für die erste Version ausreichend ist.

### SVG-Renderer

Implementiere zunächst einen `SvgRenderer`.

Er soll:

- ein SVG-Element erzeugen.
- dieses in einen übergebenen Container einfügen.
- SceneNodes anhand ihres Typs darstellen.
- bestehende SVG-Elemente möglichst wiederverwenden.
- Attribute nur bei Bedarf aktualisieren.
- beim Dispose alle selbst erzeugten Ressourcen entfernen.

Der Renderer darf nicht für jeden Frame die gesamte SVG-Struktur neu aufbauen.

Verwende eine geeignete Zuordnung zwischen SceneNodes und ihren SVG-Elementen.

Beispielsweise eine interne `Map<string, SVGElement>`.

Die Darstellung eines ParticleSystems erfolgt zunächst durch SVG-Kreise.

### Spätere Erweiterungen

Die Architektur soll spätere Implementierungen ermöglichen:

```text
renderers/
├── svg/
│   └── SvgRenderer.ts
├── canvas/
│   └── CanvasRenderer.ts
└── webgl/
    └── WebGLRenderer.ts
```

Diese Renderer sind nicht Teil des aktuellen Implementierungsumfangs.

---

# 10. Zusammenspiel der Komponenten

Das Zusammenspiel soll ungefähr folgendermaßen aussehen:

```text
              AnimationLoop
                    |
          +---------+---------+
          |                   |
        Update              Render
          |                   |
          v                   v
        Scene              Renderer
          |                   |
          v                   v
      SceneNodes          SVG / DOM
          |
          v
     ParticleSystem
          |
          v
       Particles
```

Der AnimationLoop orchestriert den Ablauf.

Die Scene aktualisiert ihre Nodes.

Der Renderer stellt den aktuellen Zustand der Scene dar.

Das ParticleSystem verwaltet und aktualisiert seine Partikel.

Der Renderer entscheidet, wie diese Partikel dargestellt werden.

---

# 11. Konkreter Demonstrationsfall

Implementiere einen kleinen Demonstrationsfall, der die Architektur überprüfbar macht.

Erstelle eine Scene mit einem ParticleSystem.

Die Partikel sollen:

- an zufälligen Positionen erscheinen.
- eine zufällige Geschwindigkeit besitzen.
- sich linear bewegen.
- nach Ablauf ihrer Lebensdauer entfernt werden.
- durch den SVG-Renderer als Kreise dargestellt werden.

Die maximale Anzahl der Partikel soll konfigurierbar sein.

Die Animation soll gestartet, pausiert, fortgesetzt und beendet werden können.

Die Demonstration soll ohne Datastar funktionieren.

Sie dient als technischer Nachweis, dass die Simulation vollständig unabhängig von der Darstellung arbeitet.

---

# 12. Tests

Erstelle Unit-Tests für die Kernfunktionalität. Berücksichtige Co-Location,

### AnimationLoop

- Starten einer Instanz.
- Verhindern mehrfachen Startens.
- Stoppen einer laufenden Animation.
- Pausieren und Fortsetzen.
- Korrekte Delta-Time-Berechnung.
- Begrenzung großer Delta-Time-Werte.

### SceneNode

- Hinzufügen von Children.
- Entfernen von Children.
- Parent-Zuordnung.
- Verhindern zyklischer Hierarchien.
- Rekursive Aktualisierung.

### Scene

- Hinzufügen und Entfernen von Root-Nodes.
- Aktualisierung aller aktiven Nodes.
- Korrektes Dispose-Verhalten.

### ParticleSystem

- Erzeugen von Partikeln.
- Einhalten der maximalen Partikelanzahl.
- Zeitunabhängige Bewegung.
- Aktualisierung der Lebensdauer.
- Entfernen abgelaufener Partikel.

Verwende für zeitabhängige Tests kontrollierte Zeitwerte statt echter Wartezeiten.

---

# 13. Qualitätsanforderungen

- Verwende sprechende Namen.
- Bevorzuge kleine Klassen mit klarer Verantwortung.
- Vermeide unnötige Vererbung.
- Verwende Interfaces dort, wo sie eine tatsächliche Entkopplung ermöglichen.
- Keine unnötigen Design Patterns.
- Keine globale Singleton-Instanz.
- Keine impliziten globalen Zustände.
- Keine DOM-Manipulation in der Simulationslogik.
- Keine Renderer-Abhängigkeit in der Scene.
- Keine Datastar- oder Design-System-Abhängigkeit.
- Dokumentiere öffentliche APIs mit TSDoc.
- Behandle Ressourcenfreigabe explizit.
- Berücksichtige Resize und Dispose.
- Vermeide unnötige Abstraktionen für noch nicht implementierte Renderer.

---

# 14. Erwartetes Ergebnis

Implementiere das Package schrittweise.

Empfohlene Reihenfolge:

1. Package-Grundstruktur und TypeScript-Konfiguration.
2. SceneNode und Scene.
3. AnimationLoop.
4. Particle und ParticleSystem.
5. Renderer-Interface.
6. SVG-Renderer.
7. Demonstrationsfall.
8. Unit-Tests.
9. Dokumentation und öffentliche Exports.

Bevor du mit der Implementierung beginnst:

- Prüfe die vorhandene Monorepo-Struktur.
- Prüfe bestehende TypeScript-Konventionen und Package-Skripte.
- Prüfe vorhandene Test- und Build-Konfigurationen.
- Passe dich an bestehende Konventionen an, statt neue Standards einzuführen.

Erstelle keine unnötigen Änderungen an anderen Packages.

**Abnahmekriterium:** Ein Entwickler muss eine Scene erstellen, ein ParticleSystem hinzufügen, einen SVG-Renderer mounten und die Animation über den AnimationLoop starten können, ohne dass die Simulationslogik Kenntnis von SVG oder DOM besitzt.
