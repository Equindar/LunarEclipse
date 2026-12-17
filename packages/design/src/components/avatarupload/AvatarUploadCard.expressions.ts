import { createSignals } from "../../utils/SignalManager";
import type {
    AvatarUploadCardLabels,
    AvatarUploadCardSignals,
    AvatarUploadCropperSignals,
    AvatarUploadOutputType,
    AvatarUploadStep,
} from "./AvatarUploadCard.types";

/**
 * Datastar-Expressions der AvatarUploadCard.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 */

export const DEFAULT_ACCEPT = "image/png,image/jpeg,image/webp";
export const DEFAULT_MAX_SIZE = 2 * 1024 * 1024;
export const DEFAULT_OUTPUT_SIZE = 256;
export const DEFAULT_OUTPUT_TYPE: AvatarUploadOutputType = "image/webp";
export const DEFAULT_OUTPUT_QUALITY = 0.9;
export const DEFAULT_FIELD_NAME = "avatar";

/** Zoom-Bereich des Croppers (gilt für Cropper und Schieberegler) */
export const CROPPER_MIN_ZOOM = 1;
export const CROPPER_MAX_ZOOM = 3;
export const CROPPER_ZOOM_STEP = 0.01;

export const DEFAULT_LABELS: Omit<AvatarUploadCardLabels, "hint"> = {
  title: "Profilbild",
  description: "Lade ein Bild hoch und wähle den Ausschnitt für deinen Avatar.",
  emptyTitle: "Noch kein Avatar",
  emptyDescription: "Ziehe ein Bild hierher oder wähle eine Datei aus.",
  fileInput: "Bilddatei für den Avatar auswählen",
  select: "Bild auswählen",
  change: "Bild ändern",
  remove: "Entfernen",
  apply: "Übernehmen",
  cancel: "Abbrechen",
  zoom: "Zoom",
  cropAlt: "Bild, aus dem der Avatar zugeschnitten wird",
  avatarAlt: "Dein Avatar",
  errorCrop: "Das Bild konnte nicht zugeschnitten werden.",
  errorUpload: "Der Avatar konnte nicht gespeichert werden.",
  errorRemove: "Der Avatar konnte nicht entfernt werden.",
};

/** Standard-Hinweis, richtet sich nach der maximalen Dateigröße */
function defaultHint(maxSize: number): string {
  const megabytes = (maxSize / (1024 * 1024)).toLocaleString("de-DE", { maximumFractionDigits: 1 });

  return `PNG, JPG oder WebP, höchstens ${megabytes} MB`;
}

/** Standardtexte, überschrieben durch die Texte aus den Args */
export function resolveLabels(labels: Partial<AvatarUploadCardLabels> | undefined, maxSize: number): AvatarUploadCardLabels {
  return { ...DEFAULT_LABELS, hint: defaultHint(maxSize), ...labels };
}

/** IDs der Teilkomponenten, alle aus der ID der Card abgeleitet */
export function avatarUploadIds(id: string): { card: string; upload: string; cropper: string; zoom: string } {
  return {
    card: id,
    upload: `${id}-upload`,
    cropper: `${id}-cropper`,
    zoom: `${id}-zoom`,
  };
}

export const avatarUploadInitialSignals: AvatarUploadCardSignals = {
  step: "empty",
  source: "",
  avatar: "",
  error: "",
  busy: false,
};

/** Signal-Manager der Card (Signal-Name = ID mit "-" zu "_") */
export const avatarUploadSignals = (id: string, initial: AvatarUploadCardSignals = avatarUploadInitialSignals) =>
  createSignals<AvatarUploadCardSignals>(id, initial);

const cropperInitialSignals: AvatarUploadCropperSignals = {
  cropX: 0,
  cropY: 0,
  zoom: CROPPER_MIN_ZOOM,
  pixelX: 0,
  pixelY: 0,
  pixelWidth: 0,
  pixelHeight: 0,
};

/** Signal-Manager des Croppers (nur Lesen und Schreiben, `data-signals` rendert der Cropper selbst) */
export const avatarCropperSignals = (cropperId: string) =>
  createSignals<AvatarUploadCropperSignals>(cropperId, cropperInitialSignals);

/** JavaScript-Literal für Strings und Zahlen (Anführungszeichen im Wert zerbrechen nichts) */
const js = (value: string | number): string => JSON.stringify(value);

/** `data-show`: Bedingung für einen der drei Zustände */
export function buildStepShow(id: string, step: AvatarUploadStep): string {
  return avatarUploadSignals(id).equals("step", step);
}

/** `data-show` und `data-text` der Fehlermeldung */
export function buildErrorExpression(id: string): string {
  return avatarUploadSignals(id).signal("error");
}

/** `data-attr:disabled` der Buttons: gesperrt, solange Speichern oder Entfernen läuft */
export function buildBusyExpression(id: string): string {
  return avatarUploadSignals(id).signal("busy");
}

/** `data-attr:src` des Avatars; ohne Wert wird das Attribut entfernt */
export function buildAvatarSrcExpression(id: string): string {
  return `${avatarUploadSignals(id).signal("avatar")} || null`;
}

/** `data-attr:src` des Cropper-Bildes; ohne Wert wird das Attribut entfernt */
export function buildSourceSrcExpression(id: string): string {
  return `${avatarUploadSignals(id).signal("source")} || null`;
}

/** Aufruf einer Methode des Controllers (`el._avatar`) von einem Element ausserhalb des Roots aus */
export function buildControllerCall(id: string, method: "pick" | "cancel" | "apply" | "remove"): string {
  return `document.getElementById(${js(id)})._avatar.${method}()`;
}

/** `file-upload-accept` am FileUpload-Root: die angenommene Datei geht in den Zuschneide-Zustand */
export function buildAcceptHandler(id: string): string {
  return `document.getElementById(${js(id)})._avatar.accept(evt.detail.files)`;
}

/** `file-upload-reject` am FileUpload-Root: Meldung des FileUpload anzeigen */
export function buildRejectHandler(id: string): string {
  return avatarUploadSignals(id).set("error", "evt.detail.message");
}

/** `data-effect` des Zoom-Reglers: Reglerstellung folgt dem Signal (Mausrad, Pinch, Pfeiltasten) */
export function buildZoomEffect(cropperId: string): string {
  return `el.value = ${avatarCropperSignals(cropperId).signal("zoom")}`;
}

/** `data-on:input` des Zoom-Reglers: Reglerstellung schreibt das Signal */
export function buildZoomInput(cropperId: string): string {
  return avatarCropperSignals(cropperId).set("zoom", "parseFloat(el.value)");
}

/** Konfiguration des Controllers */
export interface AvatarUploadControllerConfig {
  id: string;
  outputSize: number;
  outputType: AvatarUploadOutputType;
  outputQuality: number;
  uploadUrl: string;
  removeUrl: string;
  fieldName: string;
  errorCrop: string;
  errorUpload: string;
  errorRemove: string;
}

/**
 * `data-init` am Root: legt den Controller `el._avatar` an (pick, accept, cancel, apply, commit, remove).
 * Er hält Zuschneiden (Canvas), Upload und Aufräumen der Object-URLs.
 * Bewusst ein einziges Statement in einer Zeile: Datastar wertet es als eine Expression aus.
 */
export function buildAvatarUploadInit(config: AvatarUploadControllerConfig): string {
  const ids = avatarUploadIds(config.id);
  const s = avatarUploadSignals(config.id);
  const c = avatarCropperSignals(ids.cropper);

  const upload = `document.getElementById(${js(ids.upload)})._fu`;
  const cropper = `document.getElementById(${js(ids.cropper)})`;
  const fail = (message: string): string => s.set("error", js(message));

  const pick = `function () { ${upload}.openDialog(); }`;

  const accept = [
    "function (files) {",
    "var file = files && files[0];",
    "if (!file) { return; }",
    `if (${s.signal("source")}) { URL.revokeObjectURL(${s.signal("source")}); }`,
    `${s.set("error", "''")};`,
    `${s.set("source", "URL.createObjectURL(file)")};`,
    `${c.set("zoom", String(CROPPER_MIN_ZOOM))}; ${c.set("cropX", "0")}; ${c.set("cropY", "0")};`,
    `${s.set("step", "'crop'")};`,
    // Die Datei bleibt nicht in der Liste des FileUpload, sonst blockiert maxFiles die nächste Auswahl
    `setTimeout(function () { ${upload}.clear(); }, 0);`,
    "}",
  ].join(" ");

  const cancel = [
    "function () {",
    `if (${s.signal("source")}) { URL.revokeObjectURL(${s.signal("source")}); }`,
    `${s.set("source", "''")}; ${s.set("error", "''")};`,
    `${s.set("step", `${s.signal("avatar")} ? 'done' : 'empty'`)};`,
    "}",
  ].join(" ");

  const apply = [
    "function () {",
    `if (${s.signal("busy")}) { return; }`,
    `var img = ${cropper}.querySelector('[data-slot="cropper-image"]');`,
    `if (!img || !img.naturalWidth) { ${fail(config.errorCrop)}; return; }`,
    // Ausschnitt des Croppers in Pixeln des Originals; ohne berechneten Ausschnitt gilt die zentrierte Mitte
    "var nw = img.naturalWidth, nh = img.naturalHeight, side = Math.min(nw, nh);",
    "var sx = (nw - side) / 2, sy = (nh - side) / 2, sw = side, sh = side;",
    `if (${c.signal("pixelWidth")} > 0 && ${c.signal("pixelHeight")} > 0) {`,
    `sx = ${c.signal("pixelX")}; sy = ${c.signal("pixelY")}; sw = ${c.signal("pixelWidth")}; sh = ${c.signal("pixelHeight")};`,
    "}",
    "var canvas = document.createElement('canvas');",
    `canvas.width = ${config.outputSize}; canvas.height = ${config.outputSize};`,
    "var ctx = canvas.getContext('2d');",
    `if (!ctx) { ${fail(config.errorCrop)}; return; }`,
    "ctx.imageSmoothingQuality = 'high';",
    `ctx.drawImage(img, sx, sy, sw, sh, 0, 0, ${config.outputSize}, ${config.outputSize});`,
    `canvas.toBlob(function (blob) { if (!blob) { ${fail(config.errorCrop)}; return; } el._avatar.commit(blob); }, ${js(config.outputType)}, ${config.outputQuality});`,
    "}",
  ].join(" ");

  const commit = [
    "function (blob) {",
    "var url = URL.createObjectURL(blob);",
    "function finish() {",
    "if (el._avatarUrl) { URL.revokeObjectURL(el._avatarUrl); }",
    "el._avatarUrl = url; el._avatarBlob = blob;",
    `if (${s.signal("source")}) { URL.revokeObjectURL(${s.signal("source")}); }`,
    `${s.set("source", "''")}; ${s.set("avatar", "url")}; ${s.set("error", "''")}; ${s.set("step", "'done'")};`,
    "el.dispatchEvent(new CustomEvent('avatar-upload-change', { bubbles: true, detail: { blob: blob, url: url } }));",
    "}",
    config.uploadUrl
      ? [
          `${s.set("busy", "true")};`,
          "var form = new FormData();",
          `form.append(${js(config.fieldName)}, blob, 'avatar.' + (blob.type.split('/')[1] || 'png'));`,
          `fetch(${js(config.uploadUrl)}, { method: 'POST', body: form })`,
          ".then(function (res) { if (!res.ok) { throw new Error('HTTP ' + res.status); } finish(); })",
          `.catch(function () { URL.revokeObjectURL(url); ${fail(config.errorUpload)}; })`,
          `.then(function () { ${s.set("busy", "false")}; });`,
        ].join(" ")
      : "finish();",
    "}",
  ].join(" ");

  const remove = [
    "function () {",
    `if (${s.signal("busy")}) { return; }`,
    "function finish() {",
    "if (el._avatarUrl) { URL.revokeObjectURL(el._avatarUrl); }",
    "el._avatarUrl = ''; el._avatarBlob = null;",
    `${s.set("avatar", "''")}; ${s.set("error", "''")}; ${s.set("step", "'empty'")};`,
    "el.dispatchEvent(new CustomEvent('avatar-upload-remove', { bubbles: true }));",
    "}",
    config.removeUrl
      ? [
          `${s.set("busy", "true")};`,
          `fetch(${js(config.removeUrl)}, { method: 'DELETE' })`,
          ".then(function (res) { if (!res.ok) { throw new Error('HTTP ' + res.status); } finish(); })",
          `.catch(function () { ${fail(config.errorRemove)}; })`,
          `.then(function () { ${s.set("busy", "false")}; });`,
        ].join(" ")
      : "finish();",
    "}",
  ].join(" ");

  return `el._avatar = { pick: ${pick}, accept: ${accept}, cancel: ${cancel}, apply: ${apply}, commit: ${commit}, remove: ${remove} }`;
}
