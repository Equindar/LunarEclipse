import type { Meta, StoryObj } from "@storybook/html-vite";

import { AvatarUploadCard } from "./AvatarUploadCard";
import type { AvatarUploadCardArgs } from "./AvatarUploadCard.types";

/** Kleines Beispielbild (PNG, 128 x 128) als Data-URI, damit die Stories ohne externe Dateien laufen */
const SAMPLE_AVATAR =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAAAYFBMVEX////u6NI6NnQ5NXM4NHE3NHA2M281Mm00MWszMWozMGkyMGgxL2YvLmQuLWIsLGAqKl0oKVolJlUiJFEgIk0dIEkaIEYbHkUZHUIXHEAWGz8VGj0UGTsTGToTGDkSGDgHsmXxAAAB8UlEQVR42u3O2VLDMAyF4SP2pYGkgNnh/d+SMh1K2sa2pMhRAz6XnrH+D5/OQwW4Az6ch3fn+QPenOcPeHVeBfgDXpxXAf6AZ+fZAsLvJgeEoU0GCPFNAQjpZQBPYxfyS31H+XyaMAJAq4UwVgB9XNKPC/AoH8nz3xs+Bm1d3I8IoM3L+8MCKPOa/qAAU/aHBFDltf0BAVR9B4BRf1+AB87IrB/CzmlM3d8VQN6fHGDc3xHMAGDe3xZA2p8aUKK/JcB9emUAvQCE/YkBhfp9wWED6L8D6AABIVgL/AF30VFJwKZSARD1K+BPApaRUVnApjM3AFn3K6ACxAAy7lfAEl1kVFDQ78wQQKb9OKA7XABZ9ucJIMN+AlBI0JkAyKzfoY2uCGCvkgCUELRmADLq6wFk008CrAWtMYAs+i1uUyM7QiwxDhAXAGD1MwCtAOsx+jlAXkAMQCowHjBAAPqCdCAHYAkoAaDMfdzkRiQ2bACr99z5PIAr6Cv4fWPAz2wBGgGt8/k+C6ASEK9/g4YzZZ9zmgdQEXiHuYCmUJ8PaMr0Gyz4E+T5RyWARYG+DMAkiC4KAQyC8B6u5UvU5cc0gJhBdUkJ2EOor+DKebh0nj/gwnkVgHPnVYA/4Mx5FeAPOHWeP+DEef6AY+dVgD/gyHlfQ4MEO/Di0lgAAAAASUVORK5CYII=";

const meta: Meta<AvatarUploadCardArgs> = {
  title: "Components/AvatarUploadCard",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Card zum Hochladen eines Avatars aus den Design-System-Bausteinen FileUpload, Cropper und Empty. " +
          "Ohne hinterlegtes Bild zeigt sie Empty in einer Dropzone, nach der Dateiauswahl den Cropper (rund, quadratischer Ausschnitt, Zoom-Regler), danach die Vorschau mit Ändern und Entfernen. " +
          "Das Ergebnis ist ein quadratisches Bild (Standard: 256 Pixel, WebP). Die Anwendung übernimmt es über das Event `avatar-upload-change` (Detail: `{ blob, url }`) oder mit `uploadUrl` per POST. " +
          "Funktioniert nur mit geladenem Datastar.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    class: { control: "text" },
    src: { control: "text", description: "Bereits hinterlegter Avatar, dann startet die Card mit der Vorschau" },
    accept: { control: "text" },
    maxSize: { control: "number", description: "Maximale Dateigröße in Bytes" },
    outputSize: { control: "number", description: "Kantenlänge des Ergebnisses in Pixeln" },
    outputType: { control: "select", options: ["image/webp", "image/png", "image/jpeg"] },
    outputQuality: { control: { type: "range", min: 0.1, max: 1, step: 0.05 } },
    uploadUrl: { control: "text", description: "POST (multipart/form-data) nach dem Zuschneiden" },
    removeUrl: { control: "text", description: "DELETE beim Entfernen" },
    fieldName: { control: "text" },
  },
  args: {
    id: "avatar-upload-playground",
  },
  render: (args) => AvatarUploadCard(args),
};

export default meta;
type Story = StoryObj<AvatarUploadCardArgs>;

/** Alle Controls; ohne `src` startet die Card mit Empty */
export const Playground: Story = {};

/** Kein Bild hinterlegt: Empty mit Dropzone und Auswahl-Button */
export const Empty: Story = {
  args: { id: "avatar-upload-empty" },
};

/** Bild bereits hinterlegt: Vorschau mit Ändern und Entfernen. Entfernen führt zurück zu Empty */
export const WithAvatar: Story = {
  args: { id: "avatar-upload-filled", src: SAMPLE_AVATAR },
};

/** Kleinere Datei- und Ausgabegrenzen und eigene Texte (z. B. für eine andere Sprache) */
export const CustomLimits: Story = {
  args: {
    id: "avatar-upload-limits",
    maxSize: 512 * 1024,
    outputSize: 128,
    outputType: "image/png",
    labels: {
      title: "Avatar",
      description: "Upload a picture and choose the crop for your avatar.",
      emptyTitle: "No avatar yet",
      emptyDescription: "Drag an image here or choose a file.",
      hint: "PNG, JPG or WebP, up to 512 KB",
      select: "Choose image",
      change: "Change image",
      remove: "Remove",
      apply: "Apply",
      cancel: "Cancel",
      zoom: "Zoom",
    },
  },
};

/**
 * Ereignisse: Die Card löst `avatar-upload-change` und `avatar-upload-remove` am Root aus (bubbling).
 * Ein umschliessendes Element hört per Datastar zu und schreibt die Größe des Ergebnisses in ein Signal.
 */
export const Events: Story = {
  render: () =>
    `<div class="flex flex-col gap-3" data-signals='{"avatarDemoLog":"Noch kein Ereignis"}' data-on:avatar-upload-change="$avatarDemoLog = 'Neuer Avatar: ' + evt.detail.blob.size + ' Bytes, ' + evt.detail.blob.type" data-on:avatar-upload-remove="$avatarDemoLog = 'Avatar entfernt'">${AvatarUploadCard({ id: "avatar-upload-events" })}<p class="text-xs text-muted-foreground" data-text="$avatarDemoLog">Noch kein Ereignis</p></div>`,
};
