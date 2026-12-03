# Editable

Inline-bearbeitbarer Text: Vorschau anzeigen, per Klick/Doppelklick/Fokus in ein Input wechseln, mit Enter oder Fokusverlust bestätigen, mit Escape abbrechen. Alle Funktionen geben HTML-Strings zurück. Die Interaktivität kommt von Datastar, ohne geladenes Datastar bleiben Input, Speichern und Abbrechen unsichtbar.

Import: `import { Editable, EditableArea, EditableCancel, EditableInput, EditableLabel, EditablePreview, EditableSubmit, EditableToolbar, EditableTrigger } from "../editable";`

## Grundregeln

1. `Editable` ist der Root und braucht eine eindeutige `id`. Jedes Teil bekommt dieselbe Zeichenkette als `editableId`.
2. `EditablePreview` und `EditableInput` gehören immer in eine `EditableArea`.
3. Bestätigen und Abbrechen laufen über `EditableSubmit` und `EditableCancel` (optional) oder über Enter, Escape und Fokusverlust. `EditableTrigger` (optional) ist ein zusätzlicher Button zum Starten.
4. Zustand, den du von außen lesen oder setzen willst, liegt in Datastar-Signalen: `$<id>.value` und `$<id>.editing`. Bindestriche der ID werden zu Unterstrichen (`id: "profil-name"` ergibt `$profil_name.value`).
5. Callbacks (`onEdit`, `onCancel`, `onSubmit`, `onValueChange`, `onEditingChange`) sind Datastar-Expressions als String, keine Funktionen. `onSubmit` läuft nur, wenn sich der Wert geändert hat. Den neuen Wert liest du über `$<id>.value`.
6. `defaultValue` und `placeholder` zusätzlich an `EditablePreview` und `EditableInput` geben, damit das Server-HTML schon den Text zeigt. Die Werte müssen zu denen am Root passen.
7. Für Formulare `name` am Root setzen. Der Root rendert dann ein verstecktes Input mit dem aktuellen Wert.

## Wichtige Args des Roots

| Arg | Bedeutung |
| --- | --- |
| `id` (Pflicht) | Verknüpft alle Teile und bildet den Signal-Namen |
| `defaultValue`, `placeholder` | Startwert und Platzhalter bei leerem Wert |
| `triggerMode` | `"click"` (Standard), `"dblclick"` oder `"focus"` |
| `autosize` | Input passt die Breite an den Inhalt an |
| `disabled`, `readOnly`, `required`, `invalid` | Zustände (readOnly zeigt ein schreibgeschütztes Input statt der Vorschau) |
| `maxLength`, `dir`, `defaultEditing`, `name` | wie im Namen beschrieben |
| `class`, `attributes` | Zusatzklassen und HTML-Attribute (ein `data-slot` in `attributes` ersetzt den Standard) |

Weitere Handler sitzen an den Teilen: `onEnterKeyDown` an `EditablePreview`, `onEscapeKeyDown` an `EditableInput`. In beiden verhindert `evt.preventDefault()` die Standardaktion.

## Beispiel

Profilname mit Label, Speichern und Abbrechen. Beim Bestätigen wird der Wert per Datastar an den Server gesendet.

```ts
import {
  Editable,
  EditableArea,
  EditableCancel,
  EditableInput,
  EditableLabel,
  EditablePreview,
  EditableSubmit,
  EditableToolbar,
} from "../editable";

const editableId = "profil-name";
const defaultValue = "Mondfinsternis";
const placeholder = "Name eingeben";
const buttonClass = "inline-flex h-8 items-center rounded-md border px-3 text-sm hover:bg-accent";

export const profilNameEditable = (): string =>
  Editable({
    id: editableId,
    name: "name",
    defaultValue,
    placeholder,
    required: true,
    // Signale (u. a. $profil_name.value) gehen mit dem Request an den Server
    onSubmit: "@post('/api/profil/name', {contentType: 'json'})",
    children: [
      EditableLabel({ editableId, children: "Anzeigename" }),
      EditableArea({
        editableId,
        children: [
          EditablePreview({ editableId, defaultValue, placeholder }),
          EditableInput({ editableId, defaultValue, placeholder }),
        ],
      }),
      EditableToolbar({
        editableId,
        children: [
          EditableSubmit({ editableId, class: buttonClass, children: "Speichern" }),
          EditableCancel({ editableId, class: buttonClass, children: "Abbrechen" }),
        ],
      }),
    ],
  });
```

## Häufige Fehler

- Zwei Editables mit derselben `id` auf einer Seite (Signale und Label-Verknüpfung kollidieren).
- Eine Funktion statt eines Strings als Callback übergeben.
- `editableId` an einem Teil vergessen oder anders geschrieben als die `id` am Root.
- Text mit Nutzerdaten direkt in `children` von Label oder Buttons setzen, ohne ihn vorher mit `escapeHtml` zu behandeln.
- Mehrere Editables in einer Liste mit einer festen `id` rendern. Die `id` muss pro Eintrag eindeutig sein (z. B. `todo-${index}`).
- Ohne Datastar testen und Input oder Buttons vermissen. Sie sind per Inline-Style versteckt, bis Datastar läuft.
