# Combat: Konventionen und Struktur

Rundenbasiertes Free-for-All-Kampfsystem. Kämpfer spielen Aktionsmuster ab, die Reihenfolge ergibt sich aus dem Tempo, Sonderfälle werden über ein Regelsystem abgebildet.

Dieses Dokument legt fest, wo welche Datei liegt und wer wen importieren darf.

## 1. Paketstruktur

```
packages/
  features/
    shared/
      errors/
        CombatError.ts              gemeinsame Fehlerwurzel
    combat/
      core/                         Fachlogik, keine Abhängigkeit nach außen
        entities/
        value-objects/
        types/
        actions/
        contexts/
        rules/
        engine/
        errors/
        ports/
      application/                  Ablaufsteuerung (Use Cases)
        usecases/
        ports/
        errors/
  helpers/                          technische Utils und Adapter (Logging, RNG, Zeit)
  infrastructure/
    database/                       Repository-Implementierungen
apps/
  ...                               Composition Root (Verdrahtung)
```

## 2. Abhängigkeitsregeln

| Von | darf importieren | darf nicht importieren |
|---|---|---|
| `features/shared` | nichts aus dem Repo | alles andere |
| `combat/core` | `features/shared` | `combat/application`, `helpers`, `infrastructure`, Frameworks |
| `combat/application` | `combat/core`, `features/shared` | `helpers`, `infrastructure` |
| `helpers`, `infrastructure` | `features/*` (nur `import type` bzw. Port-Interfaces, die sie implementieren) | nichts anderes aus `features` |
| `apps/*` | alles | |

Kurz: Pfeile zeigen nach innen. `features` kennt `helpers` und `infrastructure` nie, sie implementieren nur Ports, die in `features` definiert sind. Verdrahtet wird ausschließlich in `apps/*`.

## 3. Ordner im Detail

| Ordner | Inhalt |
|---|---|
| `core/entities` | Objekte mit Identität und Zustand: `Fighter`, `RoundFighterState` |
| `core/value-objects` | Unveränderliche Wertetypen: `ActionPattern`, `FighterAction`, `TempoGroup`, `Damage` |
| `core/types` | Enums und Union-Typen: `ActionType`, `ActionPhase` |
| `core/actions` | Aktionen (Strategy), je Aktion ein Unterordner mit Test daneben |
| `core/contexts` | Kampf-, Runden- und Aktionskontext sowie Regelkontext |
| `core/rules` | `Rule`, `RulePhase`, `RuleRegistry`, eingebaute Regeln |
| `core/engine` | `CombatEngine` und später `ActionPatternSelector`, `TargetSelector`, `TempoScheduler` |
| `core/errors` | `DomainError`, `RuleExecutionError` |
| `core/ports` | Schnittstellen, die die Fachlogik selbst braucht: `Rng`, `CombatLog` |
| `application/usecases` | Ein Use Case pro Datei, z. B. Kampf ausführen |
| `application/ports` | Schnittstellen, die nur Use Cases brauchen: Repositories, Zeitgeber, Event-Publisher |
| `application/errors` | `ApplicationError`, `CombatAbortedError` |

## 4. Co-Location und Namensschema

Zusammengehörige Dateien liegen im selben Ordner, Schema `Name.kind.ts`:

```
core/actions/
  Attack.ts
  Attack.test.ts
core/contexts/combat/
  CombatContext.ts              Implementierung
  CombatContext.types.ts        Interface ICombatContext
core/rules/
  EarlyEnergyBoost.rule.ts
  EarlyEnergyBoost.rule.test.ts
```

- Interfaces zu einer Klasse liegen als `Name.types.ts` daneben.
- Ports heißen nach der Fähigkeit, nicht nach der Technik (`CombatLog`, nicht `WinstonLog`).
- Ordnernamen in kebab-case, Dateinamen in PascalCase.

## 5. Zuordnung der bestehenden Dateien

| Bisherige Datei | Neuer Ort |
|---|---|
| `Fighter.ts` | `core/entities/Fighter.ts` |
| `RoundFighterState.ts` (Klasse) | `core/entities/round-fighter-state/RoundFighterState.ts` |
| `RoundFighterState.ts` (Interface) | `core/entities/round-fighter-state/RoundFighterState.types.ts` |
| `ActionPattern.ts` | `core/value-objects/ActionPattern.ts` |
| `FighterAction.ts` | `core/value-objects/FighterAction.ts` |
| `TempoGroup.ts` | `core/value-objects/TempoGroup.ts` |
| `Damage.ts` | `core/value-objects/Damage.ts` |
| `ActionType.ts` | `core/types/ActionType.ts` |
| `ActionPhase.ts` | `core/types/ActionPhase.ts` |
| `Base.ts` | `core/actions/base/BaseAction.ts` |
| `Attack.ts` | `core/actions/attack/Attack.ts` |
| `Defend.ts` | `core/actions/defend/Defend.ts` |
| `Utility.ts` | `core/actions/utility/Utility.ts` |
| `UtilityAttack.ts` | `core/actions/utility-attack/UtilityAttack.ts` |
| `UtilityDefend.ts` | `core/actions/utility-defend/UtilityDefend.ts` |
| `None.ts` | `core/actions/none/None.ts` |
| `CombatContext.ts` (Klasse und Interface) | `core/contexts/combat/CombatContext.ts` und `CombatContext.types.ts` |
| `RoundContext.ts` (Klasse und Interface) | `core/contexts/round/RoundContext.ts` und `RoundContext.types.ts` |
| `ActionContext.ts` (Klasse und Interface) | `core/contexts/action/ActionContext.ts` und `ActionContext.types.ts` |
| `RuleContext.ts` | `core/contexts/rule/RuleContext.types.ts` |
| `Rule.ts` | `core/rules/Rule.types.ts` |
| `RuleRegistry.ts` | `core/rules/RuleRegistry.ts` |
| `EarlyEnergyBoost.rule.ts` | `core/rules/early-energy-boost/EarlyEnergyBoost.rule.ts` |
| `VengefulComeback.rule.ts` | `core/rules/vengeful-comeback/VengefulComeback.rule.ts` |
| `CriticalStrike.rule.ts` | `core/rules/critical-strike/CriticalStrike.rule.ts` |
| `CombatEngine.ts` | `core/engine/CombatEngine.ts` |
| `CombatLogger` (bisher `utils/combatLogger`) | `core/engine/logging/CombatLogger.ts`, nutzt den Port `CombatLog` |
| `utils/time` (`formatDuration`) | `helpers/src/time/formatDuration.ts` |
| `utils/apiLogger` | bleibt in `helpers`, nur noch von `ApiCombatLog` verwendet |

Hinweis zu `CombatLogger`: Er kennt `ICombatContext` und `IRoundContext` und formatiert Runden fachlich. Damit gehört er nach `core`, nicht nach `helpers` (sonst würde `helpers` von der Fachlogik abhängen und umgekehrt). Er gibt nur Strings an den Port `CombatLog` weiter.

## 6. Dateien aus Schritt 1 (RNG, Logging, Fehler)

| Datei | Ort |
|---|---|
| `CombatError.ts` | `features/shared/errors/CombatError.ts` |
| `DomainError.ts` | `combat/core/errors/DomainError.ts` |
| `RuleExecutionError.ts` | `combat/core/errors/RuleExecutionError.ts` |
| `ApplicationError.ts` | `combat/application/errors/ApplicationError.ts` |
| `CombatAbortedError.ts` | `combat/application/errors/CombatAbortedError.ts` |
| `Rng.ts` (Port) | `combat/core/ports/Rng.ts` |
| `CombatLog.ts` (Port) | `combat/core/ports/CombatLog.ts` |
| `SeededRng.ts` und `SeededRng.test.ts` | `helpers/src/random/` |
| `ApiCombatLog.ts` | `helpers/src/logging/ApiCombatLog.ts` |
| `RecordingCombatLog.ts` | `helpers/src/logging/RecordingCombatLog.ts` |
| Use Case "Kampf ausführen" | `combat/application/usecases/RunCombat.usecase.ts` |

Warum `Rng` und `CombatLog` in `core/ports` und nicht in `application/ports`: Sie werden von `CombatEngine`, `RuleRegistry` und den Aktionen genutzt, also von `core`. Läge der Port in `application`, müsste `core` nach außen importieren und die Abhängigkeitsrichtung wäre verletzt. `application/ports` ist für Schnittstellen reserviert, die nur Use Cases brauchen (z. B. `CombatRepository`).

## 7. Fehlerkonzept

```
CombatError                         features/shared/errors
  DomainError                       combat/core/errors
    RuleExecutionError(ruleName, phase, cause)
  ApplicationError                  combat/application/errors
    CombatAbortedError
```

- `ApplicationError` erbt nicht von `DomainError`. Beide haben dieselbe Wurzel, die Schichten bleiben getrennt.
- Fehler werden geworfen, nicht geloggt und verschluckt. Jeder Fehler behält `cause`.
- Geloggt wird genau einmal, an der Application-Grenze (Use Case), inklusive Seed, damit der Kampf reproduzierbar ist.
- Eine Policy `'throw' | 'collect'` für Regelfehler ist optional und erst sinnvoll, wenn Regeln atomar arbeiten (Effekt-Modell).

## 8. Logging und Zufall

- Die Fachlogik loggt ausschließlich über den Port `CombatLog` mit Lazy-Nachrichten: `logger.debug(() => ...)`.
- Kein Import von `apiLogger` oder `console` in `features`.
- Zufall kommt nur über den Port `Rng`. `Math.random` ist in `features` verboten.
- Jeder Zufallsverbrauch bekommt einen eigenen Teilstrom (`rng.fork('patterns')`, `fork('crits')`, ...), damit neue Zufallsentscheidungen alte Replays nicht verschieben.
- Der Seed wird zusammen mit dem Kampfergebnis gespeichert.
- Reihenfolgen, die das Ergebnis bestimmen (z. B. Tiebreaker in der Tempo-Sortierung), dürfen nicht locale-abhängig sein (kein `localeCompare`).

## 9. Tests

- Tests liegen neben der Datei (`Name.test.ts`).
- `core` wird ohne Infrastruktur getestet: `SeededRng` oder ein Fake-`Rng` plus `RecordingCombatLog`.
- Pflichttest: Zwei Kämpfe mit gleichem Seed und gleichen Kämpfern liefern identische Log-Einträge.
- Pflichttest: Jede in `RulePhase` definierte Phase wird von der Engine mindestens einmal ausgelöst.

## 10. Umbau-Reihenfolge

1. Seed-RNG und Logger-Port, Fehlerhierarchie (Schritt 1)
2. Entscheidung Sofort-Auflösung vs. Event-Queue
3. Effekt-Modell mit Modifier-Stufen
4. Engine zerlegen (Selector, Scheduler, Group-Resolver)
5. Regeln auf typisierte Phasen-Payloads und Fighter-Scope umstellen
6. Ordnerstruktur nach diesem Dokument fertigstellen
