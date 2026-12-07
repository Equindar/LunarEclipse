import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Die drei Zustände der Card: kein Bild (Empty mit Dropzone), Zuschneiden (Cropper), Bild hinterlegt */
export type AvatarUploadStep = "empty" | "crop" | "done";

/** Format des zugeschnittenen Bildes (der Browser fällt bei nicht unterstütztem Format auf PNG zurück) */
export type AvatarUploadOutputType = "image/webp" | "image/png" | "image/jpeg";

/**
 * Signal-State der Card (Datastar). Die Signale liegen unter `$<id mit _ statt ->`,
 * z. B. `$avatar_upload.step`. Blobs und Dateien liegen nicht in Signalen (nicht serialisierbar),
 * sondern im Controller am Root-Element (`el._avatar`).
 */
export interface AvatarUploadCardSignals {
  step: AvatarUploadStep;
  /** Object-URL der gewählten Originaldatei, Quelle des Croppers (leer ausserhalb des Zuschneidens) */
  source: string;
  /** URL des aktuellen Avatars: vorhandenes Bild oder Object-URL des zugeschnittenen Bildes */
  avatar: string;
  /** Fehlermeldung (leer = kein Fehler) */
  error: string;
  /** true während Speichern oder Entfernen per `uploadUrl` bzw. `removeUrl` läuft */
  busy: boolean;
}

/**
 * Die von der Card genutzte Teilmenge der Cropper-Signale (siehe `CropperSignals`).
 * Eigene Definition, damit die Card nicht von der Types-Datei des Croppers abhängt.
 */
export interface AvatarUploadCropperSignals {
  cropX: number;
  cropY: number;
  zoom: number;
  /** Ausschnitt in Pixeln des Originals (Ergebnis von `cropareachange`) */
  pixelX: number;
  pixelY: number;
  pixelWidth: number;
  pixelHeight: number;
}

/** Alle sichtbaren Texte der Card (Standard: Deutsch) */
export interface AvatarUploadCardLabels {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  /** Hinweis zu Format und Größe unter der Beschreibung (Standard richtet sich nach `maxSize`) */
  hint: string;
  /** Zugänglicher Name des versteckten Datei-Inputs */
  fileInput: string;
  select: string;
  change: string;
  remove: string;
  apply: string;
  cancel: string;
  zoom: string;
  cropAlt: string;
  avatarAlt: string;
  errorCrop: string;
  errorUpload: string;
  errorRemove: string;
}

/**
 * Events am Root-Element der Card (bubbling), z. B. `data-on:avatar-upload-change="..."`:
 * - `avatar-upload-change`: `{ blob: Blob, url: string }`, ein neues, zugeschnittenes Bild ist übernommen
 *   (bei gesetzter `uploadUrl` erst nach erfolgreichem Upload)
 * - `avatar-upload-remove`: ohne Detail, das Bild wurde entfernt (bei gesetzter `removeUrl` nach Erfolg)
 */
export interface AvatarUploadCardArgs {
  /** Pflicht: ID der Card. Daraus entstehen die IDs von FileUpload (`<id>-upload`) und Cropper (`<id>-cropper`) und der Signal-Name (aus "-" wird "_"). Muss pro Seite eindeutig sein */
  id: string;
  class?: string;
  /** Bereits hinterlegter Avatar. Mit `src` startet die Card im Zustand "done", ohne `src` zeigt sie Empty */
  src?: string;
  /** Erlaubte Typen wie im accept-Attribut (Standard: "image/png,image/jpeg,image/webp") */
  accept?: string;
  /** Maximale Größe der gewählten Datei in Bytes (Standard: 2 MB) */
  maxSize?: number;
  /** Kantenlänge des quadratischen Ergebnisses in Pixeln (Standard: 256) */
  outputSize?: number;
  /** Format des Ergebnisses (Standard: "image/webp") */
  outputType?: AvatarUploadOutputType;
  /** Qualität für webp und jpeg, 0 bis 1 (Standard: 0.9) */
  outputQuality?: number;
  /**
   * Optional: Das zugeschnittene Bild wird per `fetch` als multipart/form-data (POST) an diese URL gesendet.
   * Ohne `uploadUrl` bleibt das Bild im Browser, die Anwendung übernimmt es über das Event `avatar-upload-change`.
   */
  uploadUrl?: string;
  /** Optional: Beim Entfernen wird ein DELETE an diese URL gesendet */
  removeUrl?: string;
  /** Feldname im Formular beim Upload (Standard: "avatar") */
  fieldName?: string;
  labels?: Partial<AvatarUploadCardLabels>;
  /** Zusätzliche HTML-Attribute am Root (id und Datastar-Attribute der Card haben Vorrang) */
  attributes?: HtmlAttributes;
}
