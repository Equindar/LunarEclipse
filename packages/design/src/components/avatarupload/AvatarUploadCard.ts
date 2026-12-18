import type { Children } from "../../types/Children";
import { Button } from "../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import { Cropper, CropperArea, CropperImage } from "../../ui/cropper";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../../ui/empty";
import { FileUpload, FileUploadDropzone, FileUploadTrigger } from "../../ui/fileupload";
import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderChildren } from "../../utils/renderChildren";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { renderIcon } from "../../utils/renderIcon";
import { safeUrl } from "../../utils/safeUrl";
import { tw } from "../../utils/tw";
import {
    avatarUploadIds,
    avatarUploadSignals,
    buildAcceptHandler,
    buildAvatarSrcExpression,
    buildAvatarUploadInit,
    buildBusyExpression,
    buildControllerCall,
    buildErrorExpression,
    buildRejectHandler,
    buildSourceSrcExpression,
    buildStepShow,
    buildZoomEffect,
    buildZoomInput,
    CROPPER_MAX_ZOOM,
    CROPPER_MIN_ZOOM,
    CROPPER_ZOOM_STEP,
    DEFAULT_ACCEPT,
    DEFAULT_FIELD_NAME,
    DEFAULT_MAX_SIZE,
    DEFAULT_OUTPUT_QUALITY,
    DEFAULT_OUTPUT_SIZE,
    DEFAULT_OUTPUT_TYPE,
    resolveLabels,
} from "./AvatarUploadCard.expressions";
import type { AvatarUploadCardArgs, AvatarUploadStep } from "./AvatarUploadCard.types";

/** Klassen der Teile (eigene Komposition, keine Vorlage) */
const avatarUploadCardTw = tw`w-full max-w-sm`;
const contentTw = tw`flex flex-col gap-4`;
const emptyInDropzoneTw = tw`p-2`;
const cropStageTw = tw`mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-lg border bg-muted`;
const zoomRowTw = tw`flex items-center gap-3`;
const zoomLabelTw = tw`text-sm text-muted-foreground`;
const zoomInputTw = tw`h-2 w-full cursor-pointer accent-primary`;
const actionsTw = tw`flex justify-end gap-2`;
const doneTw = tw`flex flex-col items-center gap-4`;
const avatarImageTw = tw`size-32 rounded-full border object-cover`;
const errorTw = tw`text-sm text-destructive`;

/** Inneres des lucide-Icons "user" (24x24) als Platzhalter im Empty-State */
const userIconBody =
  `<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>`;

/** Ein Zustand der Card: sichtbar nur, wenn das Signal `step` passt (vor dem Laden von Datastar nur der Startzustand) */
function renderStep(
  id: string,
  step: AvatarUploadStep,
  initialStep: AvatarUploadStep,
  children: Children,
  extraClass?: string
): string {
  const attrs: HtmlAttributes = {
    "data-slot": "avatar-upload-step",
    "data-step": step,
    "data-show": buildStepShow(id, step),
  };
  if (extraClass) attrs.class = extraClass;
  if (step !== initialStep) attrs.style = "display: none;";

  return `<div${renderAttributes(attrs)}>${renderChildren(children)}</div>`;
}

/**
 * Card zum Hochladen eines Avatars. Drei Zustände, umgeschaltet über das Signal `step`:
 * Empty mit Dropzone (kein Bild), Cropper (Bild gewählt) und Vorschau (Bild hinterlegt).
 * Funktioniert nur mit geladenem Datastar.
 */
export function AvatarUploadCard(args: AvatarUploadCardArgs): string {
  const ids = avatarUploadIds(args.id);
  const accept = args.accept ?? DEFAULT_ACCEPT;
  const maxSize = args.maxSize ?? DEFAULT_MAX_SIZE;
  const labels = resolveLabels(args.labels, maxSize);

  const src = args.src ? safeUrl(args.src) : "";
  const initialStep: AvatarUploadStep = src ? "done" : "empty";

  const signals = avatarUploadSignals(args.id, {
    step: initialStep,
    source: "",
    avatar: src,
    error: "",
    busy: false,
  });

  const init = buildAvatarUploadInit({
    id: args.id,
    outputSize: args.outputSize ?? DEFAULT_OUTPUT_SIZE,
    outputType: args.outputType ?? DEFAULT_OUTPUT_TYPE,
    outputQuality: args.outputQuality ?? DEFAULT_OUTPUT_QUALITY,
    uploadUrl: args.uploadUrl ?? "",
    removeUrl: args.removeUrl ?? "",
    fieldName: args.fieldName ?? DEFAULT_FIELD_NAME,
    errorCrop: labels.errorCrop,
    errorUpload: labels.errorUpload,
    errorRemove: labels.errorRemove,
  });

  const busy = buildBusyExpression(args.id);

  /** Button, der bei laufendem Speichern gesperrt ist; `handler` ist die Datastar-Expression des Klicks */
  const actionButton = (variant: "default" | "outline" | "ghost", label: string, handler: string): string =>
    Button({
      variant,
      attributes: { type: "button", "data-on:click": handler, "data-attr:disabled": busy },
      children: escapeHtml(label),
    });

  // Zustand 1: Empty in der Dropzone, der Button öffnet den Dateidialog
  const emptyStep = renderStep(
    args.id,
    "empty",
    initialStep,
    FileUploadDropzone({
      id: ids.upload,
      children: Empty({
        class: emptyInDropzoneTw,
        children: [
          EmptyHeader({
            children: [
              EmptyMedia({ variant: "icon", children: renderIcon(userIconBody) }),
              EmptyTitle({ children: escapeHtml(labels.emptyTitle) }),
              EmptyDescription({
                children: [
                  escapeHtml(labels.emptyDescription),
                  `<span class="block text-xs">${escapeHtml(labels.hint)}</span>`,
                ],
              }),
            ],
          }),
          EmptyContent({
            children: FileUploadTrigger({
              id: ids.upload,
              render: (attributes) => Button({ variant: "outline", attributes, children: escapeHtml(labels.select) }),
            }),
          }),
        ],
      }),
    })
  );

  // Zustand 2: Cropper mit rundem Ausschnitt, Zoom-Regler und Aktionen
  const cropStep = renderStep(
    args.id,
    "crop",
    initialStep,
    [
      `<div class="${escapeHtml(cropStageTw)}">${Cropper({
        id: ids.cropper,
        aspectRatio: 1,
        shape: "circle",
        minZoom: CROPPER_MIN_ZOOM,
        maxZoom: CROPPER_MAX_ZOOM,
        // Das Mausrad soll die Seite scrollen, gezoomt wird über den Regler, Pinch und Pfeiltasten
        preventScrollZoom: true,
        children: [
          CropperImage({
            cropperId: ids.cropper,
            alt: labels.cropAlt,
            attributes: { "data-attr:src": buildSourceSrcExpression(args.id) },
          }),
          CropperArea({ cropperId: ids.cropper }),
        ],
      })}</div>`,
      `<div class="${escapeHtml(zoomRowTw)}"><label for="${escapeHtml(ids.zoom)}" class="${escapeHtml(zoomLabelTw)}">${escapeHtml(labels.zoom)}</label><input${renderAttributes({
        type: "range",
        id: ids.zoom,
        min: CROPPER_MIN_ZOOM,
        max: CROPPER_MAX_ZOOM,
        step: CROPPER_ZOOM_STEP,
        value: CROPPER_MIN_ZOOM,
        class: zoomInputTw,
        "data-effect": buildZoomEffect(ids.cropper),
        "data-on:input": buildZoomInput(ids.cropper),
      })}></div>`,
      `<div class="${escapeHtml(actionsTw)}">${[
        actionButton("outline", labels.cancel, buildControllerCall(args.id, "cancel")),
        actionButton("default", labels.apply, buildControllerCall(args.id, "apply")),
      ].join("")}</div>`,
    ],
    contentTw
  );

  // Zustand 3: hinterlegter Avatar mit Ändern und Entfernen
  const imageAttrs: HtmlAttributes = {
    "data-slot": "avatar-upload-image",
    alt: labels.avatarAlt,
    class: avatarImageTw,
    "data-attr:src": buildAvatarSrcExpression(args.id),
  };
  if (src) imageAttrs.src = src;

  const doneStep = renderStep(
    args.id,
    "done",
    initialStep,
    [
      `<img${renderAttributes(imageAttrs)}>`,
      `<div class="flex gap-2">${[
        actionButton("outline", labels.change, buildControllerCall(args.id, "pick")),
        actionButton("ghost", labels.remove, buildControllerCall(args.id, "remove")),
      ].join("")}</div>`,
    ],
    doneTw
  );

  const errorAttrs: HtmlAttributes = {
    role: "alert",
    "data-slot": "avatar-upload-error",
    class: errorTw,
    style: "display: none;",
    "data-show": buildErrorExpression(args.id),
    "data-text": buildErrorExpression(args.id),
  };

  // Nutzer-Attribute zuerst, id und Datastar-Attribute der Card haben Vorrang
  const rootAttributes: HtmlAttributes = {
    ...args.attributes,
    id: args.id,
    "data-signals": signals.dataSignals,
    "data-init": init,
  };

  return Card({
    class: cn(avatarUploadCardTw, args.class),
    attributes: rootAttributes,
    children: [
      CardHeader({
        children: [
          CardTitle({ children: escapeHtml(labels.title) }),
          CardDescription({ children: escapeHtml(labels.description) }),
        ],
      }),
      CardContent({
        class: contentTw,
        children: [
          FileUpload({
            id: ids.upload,
            accept,
            maxFiles: 1,
            maxSize,
            multiple: false,
            label: labels.fileInput,
            attributes: {
              "data-on:file-upload-accept": buildAcceptHandler(args.id),
              "data-on:file-upload-reject": buildRejectHandler(args.id),
            },
            children: [emptyStep, cropStep, doneStep],
          }),
          `<p${renderAttributes(errorAttrs)}></p>`,
        ],
      }),
    ],
  });
}
