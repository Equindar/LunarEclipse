import type { Meta, StoryObj } from "@storybook/html-vite";

import { escapeHtml } from "../../utils/escapeHtml";
import { tw } from "../../utils/tw";
import {
    Editable,
    EditableArea,
    EditableCancel,
    EditableInput,
    EditableLabel,
    EditablePreview,
    EditableSubmit,
    EditableToolbar,
    EditableTrigger,
} from "./Editable";
import type { EditableArgs } from "./Editable.types";

type EditableStoryArgs = Omit<EditableArgs, "children"> & {
  /** Beschriftung über dem Feld */
  label?: string;
};

/** Klassen für die Aktions-Buttons in den Stories (Trigger, Submit, Cancel) */
const actionButtonTw = tw`inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium shadow-xs hover:bg-accent hover:text-accent-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden`;

interface RenderOptions {
  /** Trigger-Button unter dem Feld (Standard: false) */
  withTrigger?: boolean;
  /** Toolbar mit Submit und Cancel (Standard: true) */
  withToolbar?: boolean;
}

/** Komplettes Editable aus allen Teilen zusammensetzen. IDs müssen pro Story eindeutig sein. */
const renderEditable = ({ label, ...args }: EditableStoryArgs, options: RenderOptions = {}): string => {
  const { withTrigger = false, withToolbar = true } = options;
  const editableId = args.id;

  const parts = [
    label ? EditableLabel({ editableId, children: escapeHtml(label) }) : "",
    EditableArea({
      editableId,
      children: [
        EditablePreview({ editableId, defaultValue: args.defaultValue, placeholder: args.placeholder }),
        EditableInput({ editableId, defaultValue: args.defaultValue, placeholder: args.placeholder }),
      ],
    }),
    withTrigger ? EditableTrigger({ editableId, class: actionButtonTw, children: "Bearbeiten" }) : "",
    withToolbar
      ? EditableToolbar({
          editableId,
          children: [
            EditableSubmit({ editableId, class: actionButtonTw, children: "Speichern" }),
            EditableCancel({ editableId, class: actionButtonTw, children: "Abbrechen" }),
          ],
        })
      : "",
  ];

  return Editable({ ...args, children: parts });
};

const meta: Meta<EditableStoryArgs> = {
  title: "UI-Library/Editable",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Ein Text, der direkt an Ort und Stelle bearbeitet werden kann. Portiert aus Dice UI (Base-Variante). Enter bestätigt, Escape bricht ab, Fokusverlust bestätigt. Funktioniert nur mit geladenem Datastar: Ohne Datastar bleiben Input, Speichern und Abbrechen ausgeblendet. Der Zustand liegt in den Signalen `$<id>.value` und `$<id>.editing` (Bindestriche der ID werden zu Unterstrichen).",
      },
    },
  },
  argTypes: {
    triggerMode: { control: "select", options: ["click", "dblclick", "focus"] },
    dir: { control: "select", options: ["ltr", "rtl"] },
    autosize: { control: "boolean" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    invalid: { control: "boolean" },
    defaultEditing: { control: "boolean" },
    maxLength: { control: "number" },
    defaultValue: { control: "text" },
    placeholder: { control: "text" },
    label: { control: "text" },
    name: { control: "text" },
  },
  args: {
    id: "editable-playground",
    label: "Name",
    defaultValue: "Klicken zum Bearbeiten",
    placeholder: "Name eingeben",
    triggerMode: "click",
  },
  render: (args) => `<div class="p-8">${renderEditable(args)}</div>`,
};

export default meta;
type Story = StoryObj<EditableStoryArgs>;

export const Playground: Story = {};

export const WithDoubleClick: Story = {
  args: {
    id: "editable-dblclick",
    label: "Titel",
    defaultValue: "Doppelklick zum Bearbeiten",
    triggerMode: "dblclick",
  },
  parameters: {
    docs: { description: { story: "Der Bearbeitungsmodus startet erst per Doppelklick statt per Klick." } },
  },
};

export const WithAutosize: Story = {
  args: {
    id: "editable-autosize",
    label: "Kurzname",
    defaultValue: "Passt sich an",
    autosize: true,
  },
  parameters: {
    docs: { description: { story: "Das Input passt seine Breite an den Inhalt an." } },
  },
};

export const WithTrigger: Story = {
  args: {
    id: "editable-trigger",
    label: "Projektname",
    defaultValue: "LunarEclipse",
  },
  render: (args) => `<div class="p-8">${renderEditable(args, { withTrigger: true })}</div>`,
  parameters: {
    docs: { description: { story: "Zusätzlicher Trigger-Button, der im Bearbeitungsmodus ausgeblendet wird." } },
  },
};

export const FocusTrigger: Story = {
  args: {
    id: "editable-focus",
    label: "Notiz",
    defaultValue: "Per Tab fokussieren",
    triggerMode: "focus",
  },
  parameters: {
    docs: { description: { story: "Der Bearbeitungsmodus startet, sobald die Vorschau den Fokus erhält (z. B. per Tab)." } },
  },
};

export const TodoList: Story = {
  render: () => {
    const todos = ["Design-System aufräumen", "Storybook aktualisieren", "Komponenten portieren"];

    const items = todos
      .map((todo, index) => {
        const id = `editable-todo-${index}`;
        const editable = renderEditable(
          { id, defaultValue: todo, placeholder: "Aufgabe eingeben", autosize: true },
          { withTrigger: true, withToolbar: false }
        );

        return `<li class="flex items-center gap-3">
          <input type="checkbox" class="size-4 accent-primary" aria-label="Erledigt" />
          ${editable}
        </li>`;
      })
      .join("");

    return `<ul class="flex flex-col gap-3 p-8">${items}</ul>`;
  },
  parameters: {
    docs: { description: { story: "Mehrere Editables in einer Aufgabenliste. Jede Instanz hat eine eigene ID." } },
  },
};

export const WithForm: Story = {
  args: {
    id: "editable-form",
    name: "username",
    label: "Benutzername",
    defaultValue: "mondfinsternis",
  },
  render: (args) => `<form class="flex flex-col items-start gap-4 p-8" onsubmit="return false;">
    ${renderEditable(args)}
    <button type="submit" class="${actionButtonTw}">Absenden</button>
  </form>`,
  parameters: {
    docs: {
      description: {
        story:
          "Mit `name` rendert der Root ein verstecktes Input, das immer den aktuellen Wert enthält und mit dem Formular gesendet wird.",
      },
    },
  },
};

export const Callbacks: Story = {
  args: {
    id: "editable-callbacks",
    label: "Status-Demo",
    defaultValue: "Hallo",
    onEdit: "$editableCallbacksStatus = 'Bearbeiten gestartet'",
    onCancel: "$editableCallbacksStatus = 'Abgebrochen'",
    onSubmit: "$editableCallbacksStatus = 'Gespeichert: ' + $editable_callbacks.value",
  },
  render: (args) => `<div class="flex flex-col gap-3 p-8" data-signals="${escapeHtml('{"editableCallbacksStatus":"Noch keine Aktion"}')}">
    ${renderEditable(args)}
    <p class="text-sm text-muted-foreground" data-text="$editableCallbacksStatus">Noch keine Aktion</p>
  </div>`,
  parameters: {
    docs: {
      description: {
        story:
          "`onEdit`, `onCancel` und `onSubmit` sind Datastar-Expressions. `onSubmit` läuft nur, wenn sich der Wert geändert hat.",
      },
    },
  },
};

export const Required: Story = {
  args: {
    id: "editable-required",
    label: "E-Mail",
    defaultValue: "",
    placeholder: "name@beispiel.de",
    required: true,
  },
  parameters: {
    docs: { description: { story: "Pflichtfeld: Das Label zeigt einen Stern, das Input setzt `required` und `aria-required`." } },
  },
};

export const Invalid: Story = {
  args: {
    id: "editable-invalid",
    label: "E-Mail",
    defaultValue: "kein-gueltiger-wert",
    invalid: true,
  },
  parameters: {
    docs: { description: { story: "Ungültiger Zustand: Das Input setzt `aria-invalid`." } },
  },
};

export const Disabled: Story = {
  args: {
    id: "editable-disabled",
    label: "Gesperrt",
    defaultValue: "Nicht bearbeitbar",
    disabled: true,
  },
};

export const ReadOnly: Story = {
  args: {
    id: "editable-readonly",
    label: "Schreibgeschützt",
    defaultValue: "Nur lesen",
    readOnly: true,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Wie im Original zeigt der Modus readOnly ein schreibgeschütztes Input statt der Vorschau. Speichern und Abbrechen sind sichtbar, aber ohne Wirkung.",
      },
    },
  },
};

export const StartsEditing: Story = {
  args: {
    id: "editable-start-editing",
    label: "Direkt bearbeiten",
    defaultValue: "Startet im Bearbeitungsmodus",
    defaultEditing: true,
  },
};

export const RightToLeft: Story = {
  args: {
    id: "editable-rtl",
    label: "الاسم",
    defaultValue: "نص قابل للتعديل",
    dir: "rtl",
  },
  parameters: {
    docs: { description: { story: "Die Schreibrichtung wird am Root gesetzt und vererbt sich auf alle Teile." } },
  },
};
