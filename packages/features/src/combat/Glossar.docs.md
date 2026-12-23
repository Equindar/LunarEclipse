# Glossar: LunarEclipse Kampfsystem

Verbindliche Begriffe für Code, Dokumentation und Gespräche über das Kampfsystem.

## Regeln für KI-Assistenten

1. Verwende in Code die Bezeichner aus der Spalte **Code** unverändert (englisch).
2. Verwende in Prosa den **Begriff** aus der ersten Spalte (deutsch).
3. Erfinde keine Synonyme. Die unter "Abgrenzung" genannten Verwechslungen sind zu vermeiden.
4. Begriffe mit Status **geplant** sind beschlossen, aber nicht als vorhandener Code vorauszusetzen.
5. Bei Widerspruch zwischen Glossar und Code: den Widerspruch benennen, nicht stillschweigend auflösen.
6. Fehlt ein Begriff, schlage einen Eintrag vor, bevor du ihn verwendest.

## 1. Zeit und Ablauf

| Begriff | Code | Definition | Abgrenzung |
|---|---|---|---|
| Kampf | `CombatContext`, `CombatEngine` | Gesamte Auseinandersetzung von `initCombat()` bis zum Kampfende. | |
| Aktionsrunde | `RoundContext`, `IRoundContext` | Zeitfenster von 2 Sekunden. Jeder lebende Kämpfer führt höchstens eine Aktion aus. Am Ende wird alles gemeinsam verrechnet. | Nicht "Tick" oder "Zug". |
| Kampfrunde | noch kein eigener Bezeichner | Rein dekorative Einteilung der Kampfzeit, z. B. 1 Minute. Optional, etwa auf dem Duellplatz. Ohne Auswirkung auf die Spielmechanik. | Nicht die Aktionsrunde. |
| Kampf in der Wildnis | offen | Wird nur über Zeitstempel geführt, ohne Kampfrunden. | |
| Duellkampf | offen | Kampf auf dem Duellplatz; zusätzlich zur Zeit in Kampfrunden einteilbar. | |
| Rundennummer | `currentRound`, `roundNumber` | Fortlaufende Nummer der Aktionsrunde, beginnend bei 1. | |
| Kampfzeit | `time.elapsed` | Vergangene Zeit in Millisekunden, pro Aktionsrunde +2000. | Simulierte Zeit, nicht Echtzeit. |
| Ausführungszeitpunkt | `scheduledTime` | `elapsed + max(0, 1000 - investedTempo * 100)`. | Berücksichtigt `baseTempo` nicht. |
| Verrechnung | `RoundContext.commit()` | Wendet geplanten Schaden, Block und Energiegewinn auf den Rundenzustand an. | Nicht die Übernahme in den Kampf. |
| Übernahme | `commitActionRound()` | Schreibt den Rundenzustand (`RoundFighterState`) in die Kämpfer (`Fighter`) zurück. | |
| Maximale Kampfdauer | `maxDurationInMs` | Optionales Zeitlimit des Kampfes, gesetzt am `CombatContext`. Es startet keine Aktionsrunde, die darüber hinausginge. | Nicht die Länge einer Kampfrunde. |
| Kampfende | `isCombatOver()` | Höchstens ein Kämpfer hat HP über 0, oder das Zeitlimit ist erreicht. | |

## 2. Kämpfer und Zustand

| Begriff | Code | Definition | Abgrenzung |
|---|---|---|---|
| Kämpfer | `Fighter` | Dauerhafter Zustand über den gesamten Kampf. | Nicht "Spieler" oder "Charakter". |
| Kämpfer-ID | `FighterId` | Derzeit identisch mit `Fighter.name`. | |
| Rundenzustand | `RoundFighterState` | Arbeitskopie eines Kämpfers für genau eine Aktionsrunde. | Nicht mit `Fighter` gleichsetzen. |
| Lebenspunkte (HP) | `health.actual`, `health.maximal` | Bei 0 oder weniger nimmt der Kämpfer an keiner neuen Aktionsrunde teil. | Im Rundenzustand nur `health`. |
| Energie | `energy.actual`, `energy.maximal` | Ressource zum Bezahlen und Verstärken von Aktionen. | Nicht "Mana" oder "Ausdauer". |
| Angriffsbonus | `nextAttackBonus`, `buffs.nextAttack` | Zusatzschaden für den nächsten Angriff, danach 0. | |
| Verteidigungsbonus | `nextDefenseBonus`, `buffs.nextDefense` | Zusatzblock für die nächste Verteidigung, danach 0. | |

## 3. Aktionen

| Begriff | Code | Definition | Abgrenzung |
|---|---|---|---|
| Aktion | `BaseAction` | Art einer Handlung mit Basiswerten und Auflösungslogik. | |
| Geplante Aktion | `FighterAction` | Aktion plus investiertes Tempo und investierte Wirkung. | Nicht mit `BaseAction` gleichsetzen. |
| Aktionsmuster | `ActionPattern` | Benannte Abfolge geplanter Aktionen mit Wahrscheinlichkeit. | Nicht "Combo" oder "Deck". |
| Aktionsindex | `actionIndex` | Position im Aktionsmuster. Nach dem letzten Eintrag wird ein neues Muster gezogen. | |
| Wahrscheinlichkeit | `probability` | Gewicht bei der Musterwahl. `-1` ist eine Wildcard und erhält einen Anteil am Rest bis 1. | |

### Aktionstypen (`ActionType`)

| Begriff | Enum | Kürzel | Klasse | Wirkung |
|---|---|---|---|---|
| Angriff | `ATTACK` | `A` | `AttackAction` | Schaden: 5 + Wirkung + Angriffsbonus |
| Verteidigung | `DEFEND` | `V` | `DefendAction` | Block: 5 + Wirkung + Verteidigungsbonus; als Reaktion: 1 + Wirkung + Verteidigungsbonus |
| Versorgung | `UTILITY` | `N` | `UtilityAction` | Energie: 3 + Wirkung |
| Angriffsvorbereitung | `UTILITY_ATTACK` | `Na` | `UtilityAttackAction` | Energie: 2 + Wirkung; Angriffsbonus +1 |
| Verteidigungsvorbereitung | `UTILITY_DEFEND` | `Nv` | `UtilityDefendAction` | Energie: 2 + Wirkung; Verteidigungsbonus +1 |
| Keine Aktion | `NONE` | `X` | `NoneAction` | Ersatz, wenn die Energie nicht reicht |

## 4. Tempo, Wirkung, Energie

| Begriff | Code | Definition |
|---|---|---|
| Basistempo | `baseTempo` | Grundgeschwindigkeit einer Aktion, derzeit 2. |
| Investiertes Tempo | `investedTempo` | Mit Energie gekaufte Geschwindigkeit. |
| Gesamttempo | `totalTempo` | `baseTempo + investedTempo`. Höher handelt früher. |
| Wirkung | `investedImpact` | Mit Energie gekaufte Verstärkung von Schaden, Block oder Energiegewinn. |
| Energiekosten | `totalEnergyCost()` | `baseEnergyCost + investedTempo + investedImpact`. |
| Tempogruppe | `TempoGroup` | Alle Aktionen einer Aktionsrunde mit gleichem Gesamttempo. |

## 5. Perspektive

Die Perspektive bestimmt, wie eine Aktion aufgelöst wird. Im Code gehört sie zum Typ `ActionPhase`.

| Begriff | Code | Wann |
|---|---|---|
| Initiative | `Engage` | Einzige Aktion der Tempogruppe, und noch kein Ziel hat gehandelt. |
| Reaktion | `Reaction` | Einzige Aktion der Tempogruppe, und mindestens ein Ziel hat bereits gehandelt. |
| Gleichzeitig | `Moment` | Die Tempogruppe enthält mehrere Aktionen. |

## 6. Ziele, Schaden, Block

| Begriff | Code | Definition | Abgrenzung |
|---|---|---|---|
| Akteur | `actor` | Kämpfer, dessen Aktion gerade aufgelöst wird. | |
| Ausgewählte Ziele | `selectedTargets` | Ausgehend: wen der Akteur anvisiert. Derzeit der erste andere Kämpfer. | |
| Anvisiert von | `targettedBy` | Eingehend: wer den Akteur anvisiert. Wird noch nicht befüllt. | Schreibweise im Code mit doppeltem t. |
| Geplanter Schaden | `plannedDamage` | Vorgemerkter Schaden bis zur Verrechnung. | |
| Geplanter Block | `plannedBlock` | Vorgemerkter Block bis zur Verrechnung. | |
| Endschaden | `finalDamage` | `max(0, floor((Schaden + Zusatzschaden) * Multiplikator - Block))` | |
| Schadensaufschlüsselung | `DamageBreakdown` | Physisch: `normal`, `bleed`. Magisch: `fire`, `ice`, `nature`, `dark`, `light`. Noch ungenutzt. | |

## 7. Regelsystem

| Begriff | Code | Definition |
|---|---|---|
| Regel | `Rule` | Bedingung (`matches`) und Wirkung (`apply`) zu einer Regelphase. |
| Regelregister | `RuleRegistry` | Verwaltet Regeln je Phase und wendet sie an. |
| Regelkontext | `RuleContext` | Kampf-, optional Runden- und Aktionskontext für eine Regel. |
| Priorität | `priority` | Größerer Wert wird zuerst ausgeführt. |
| Abbruch | `stopPropagation` | Nach dieser Regel folgen in der Phase keine weiteren. |

### Regelphasen (`RulePhase`)

| Phase | Zeitpunkt | Wird aufgerufen |
|---|---|---|
| `preCombat` | Bei Kampfbeginn | ja |
| `preCombatRound` | Vor der Kampfrunde | nein |
| `preActionRound` | Nach dem Aufbau der Rundenzustände | ja |
| `preGroup` | Vor einer Tempogruppe | ja |
| `preAction` | Vor einer Aktion | ja |
| `postAction` | Nach einer Aktion | ja |
| `postGroup` | Nach einer Tempogruppe | ja |
| `postActionRound` | Nach der Verrechnung, vor der Übernahme | ja |
| `postCombatRound` | Nach der Kampfrunde | nein |
| `postCombat` | Nach dem Kampf | nein |

### Vorhandene Regeln

| Regel | `name` | Phase | Inhalt |
|---|---|---|---|
| `EarlyEnergyBoostRule` | `early-energy-boost` | `preCombatRound` | +2 Energie in Runde 1 und 2 |
| `VengefulComebackRule` | `vengeful-comeback` | `postActionRound` | Maro erhält bei HP 0 oder weniger +20 HP |
| `CriticalStrikeRule` | `critical-strike` | `postAction` | Angriff mit investiertem Tempo ab 5; loggt nur, nicht registriert |

## 8. Geplant

| Begriff | Code | Definition |
|---|---|---|
| Effekt | offen | Zeitlich begrenzte Wirkung; Dauer in Sekunden. Zählt für Aktionen, die vor seinem Ablauf durchlaufen. |
| Buff / Debuff | offen | Positiver / negativer Effekt, z. B. Blutrausch (30 Sekunden). |
| Anwendungszeitpunkt | `appliedAt` | Zeitpunkt der auslösenden Aktion, nicht das Rundenende. |
| Seed | `randomSeed` | Startwert, mit dem ein Kampf immer gleich abläuft. Jeder Zufall muss daraus stammen. |
| Kampfprotokoll | `CombatLog`, `CombatLogger` | Port für das Protokoll und seine Implementierung. |
| Kampffehler | `CombatError` | Gemeinsame Wurzel mit den Zweigen `DomainError` und `ApplicationError`. |
| Regelfehler | `RuleExecutionError` | Domänenfehler bei der Ausführung einer Regel. |
| Anwendungsfall | `RunCombat` | Übergibt Kampfkontext, Seed und Abhängigkeiten an die Engine. |

## 9. Offene Begriffe

- **Phasen `preCombatRound` / `postCombatRound`**: Werden nicht aufgerufen. Offen ist, ob sie zur Kampfrunde gehören oder entfallen (für die Aktionsrunde gibt es `preActionRound` und `postActionRound`).
- **ActionPhase**: Der Typ mischt Zeitpunkte (`preAction`, `postAction`) und Perspektiven (`Engage`, `Reaction`, `Moment`).
- **dark / light**: Die Kommentare in `Damage.ts` sind vertauscht (`dark` als Licht, `light` als Schatten).
