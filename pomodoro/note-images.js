/**
 * Note/document images: compress, store (Supabase or IndexedDB), resolve for display.
 * Markdown keeps canonical src values (`note-image://…` or https URLs), never signed URLs.
 */

import { createId, getNoteImage, putNoteImage } from "./db.js";
import { isSafeHttpUrl } from "./markdown.js";
import { t } from "./i18n.js";

export const NOTE_IMAGES_BUCKET = "note-images";
export const NOTE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const NOTE_IMAGE_MAX_SIDE = 2000;
export const NOTE_IMAGE_SCHEME = "note-image://";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const UUID_RE =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const LOCAL_PATH_RE = new RegExp(`^local/(${UUID_RE})$`, "i");
const CLOUD_PATH_RE = new RegExp(
  `^(${UUID_RE})/(${UUID_RE})\\.(png|jpe?g|webp|gif|svg)$`,
  "i"
);

/** @type {Map<string, string>} */
const blobUrlCache = new Map();
/** @type {Map<string, { url: string, expiresAt: number }>} */
const signedUrlCache = new Map();

export function isNoteImageSrc(src) {
  return /^note-image:\/\//i.test(String(src || "").trim());
}

export function parseNoteImageSrc(src) {
  const raw = String(src || "").trim();
  if (!isNoteImageSrc(raw)) return null;
  const path = raw.replace(/^note-image:\/\//i, "");
  const local = LOCAL_PATH_RE.exec(path);
  if (local) return { kind: "local", id: local[1], path };
  const cloud = CLOUD_PATH_RE.exec(path);
  if (!cloud) return null;
  return {
    kind: "cloud",
    uid: cloud[1],
    file: `${cloud[2]}.${cloud[3].toLowerCase()}`,
    path: `${cloud[1]}/${cloud[2]}.${cloud[3].toLowerCase()}`,
  };
}

export function isSafeImageSrc(src) {
  const raw = String(src || "").trim();
  if (isSafeHttpUrl(raw)) return true;
  return Boolean(parseNoteImageSrc(raw));
}

export function looksLikeImageUrl(url) {
  const raw = String(url || "").trim();
  if (parseNoteImageSrc(raw)) return true;
  if (!isSafeHttpUrl(raw)) return false;
  try {
    const u = new URL(raw);
    return /\.(png|jpe?g|webp|gif|svg)$/i.test(u.pathname);
  } catch {
    return false;
  }
}

export function isImageFile(file) {
  if (!file) return false;
  const type = String(file.type || "").toLowerCase();
  if (ALLOWED_TYPES.has(type)) return true;
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(String(file.name || ""));
}

export function clipboardImageFiles(clipboardData) {
  if (!clipboardData) return [];
  const files = [];
  if (clipboardData.files?.length) {
    for (const file of clipboardData.files) {
      if (isImageFile(file)) files.push(file);
    }
  }
  if (!files.length && clipboardData.items) {
    for (const item of clipboardData.items) {
      if (item.kind === "file" && String(item.type || "").startsWith("image/")) {
        const file = item.getAsFile();
        if (file && isImageFile(file)) files.push(file);
      }
    }
  }
  return files;
}

export function dataTransferImageFiles(dataTransfer) {
  if (!dataTransfer?.files?.length) return [];
  return [...dataTransfer.files].filter((file) => isImageFile(file));
}

function mimeToExt(mime) {
  const type = String(mime || "").toLowerCase();
  if (type === "image/png") return "png";
  if (type === "image/jpeg") return "jpg";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  if (type === "image/svg+xml") return "svg";
  return "webp";
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function loadBitmap(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode"));
      el.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Resize (max side ~2000px) and compress. Prefers webp, then jpeg.
 * GIF/SVG kept when already within limits so animation/vector stay intact.
 * @param {Blob} file
 * @returns {Promise<Blob>}
 */
export async function compressImage(file) {
  if (!file) throw new Error(t("images.errorType"));
  if (file.size > NOTE_IMAGE_MAX_BYTES) throw new Error(t("images.errorSize"));
  const type = String(file.type || "").toLowerCase();
  if (type && !ALLOWED_TYPES.has(type) && !type.startsWith("image/")) {
    throw new Error(t("images.errorType"));
  }

  const bitmap = await loadBitmap(file);
  const width = bitmap.width || bitmap.naturalWidth || 0;
  const height = bitmap.height || bitmap.naturalHeight || 0;
  const maxSide = Math.max(width, height);
  const keepOriginal =
    (type === "image/gif" || type === "image/svg+xml") &&
    maxSide <= NOTE_IMAGE_MAX_SIDE &&
    file.size <= NOTE_IMAGE_MAX_BYTES;

  if (keepOriginal) {
    bitmap.close?.();
    return file;
  }

  const scale = maxSide > NOTE_IMAGE_MAX_SIDE ? NOTE_IMAGE_MAX_SIDE / maxSide : 1;
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(t("images.error"));
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  let blob = await canvasToBlob(canvas, "image/webp", 0.82);
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
  }
  if (!blob) throw new Error(t("images.error"));
  if (blob.size > NOTE_IMAGE_MAX_BYTES) throw new Error(t("images.errorSize"));
  return blob;
}

async function currentUserId() {
  try {
    const { getUser } = await import("./auth.js");
    const user = await getUser();
    return user?.id || null;
  } catch {
    return null;
  }
}

async function uploadCloud(blob, uid) {
  const { getSupabase } = await import("./auth.js");
  const supabase = getSupabase();
  const ext = mimeToExt(blob.type);
  const path = `${uid}/${createId()}.${ext}`;
  const { error } = await supabase.storage.from(NOTE_IMAGES_BUCKET).upload(path, blob, {
    contentType: blob.type || "image/webp",
    upsert: false,
  });
  if (error) throw new Error(t("images.errorUpload"));
  return `${NOTE_IMAGE_SCHEME}${path}`;
}

async function storeLocal(blob) {
  const id = createId();
  await putNoteImage({
    id,
    blob,
    mime: blob.type || "image/webp",
    createdAt: new Date().toISOString(),
  });
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(id, url);
  return `${NOTE_IMAGE_SCHEME}local/${id}`;
}

/**
 * Compress + persist an image file. Signed-in → private bucket; otherwise IndexedDB.
 * @param {Blob} file
 * @param {{ onStatus?: (msg: string) => void }} [opts]
 * @returns {Promise<{ src: string, alt: string }>}
 */
export async function storeNoteImageFile(file, opts = {}) {
  opts.onStatus?.(t("images.uploading"));
  const blob = await compressImage(file);
  const uid = await currentUserId();
  const src = uid ? await uploadCloud(blob, uid) : await storeLocal(blob);
  opts.onStatus?.("");
  return { src, alt: t("images.altDefault") };
}

export function markdownForImage(src, alt = "") {
  const safeAlt = String(alt || t("images.altDefault")).replace(/[[\]]/g, "");
  return `![${safeAlt}](${src})`;
}

async function signedUrlFor(path) {
  const cached = signedUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url;
  const uid = await currentUserId();
  if (!uid) throw new Error(t("images.errorAuth"));
  const { getSupabase } = await import("./auth.js");
  const supabase = getSupabase();
  const { data, error } = await supabase.storage
    .from(NOTE_IMAGES_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw new Error(t("images.errorLoad"));
  signedUrlCache.set(path, { url: data.signedUrl, expiresAt: Date.now() + 3500_000 });
  return data.signedUrl;
}

async function localUrlFor(id) {
  const hit = blobUrlCache.get(id);
  if (hit) return hit;
  const row = await getNoteImage(id);
  if (!row?.blob) throw new Error(t("images.errorLoad"));
  const url = URL.createObjectURL(row.blob);
  blobUrlCache.set(id, url);
  return url;
}

/**
 * Resolve a stored markdown src to a displayable URL.
 * @param {string} src
 * @returns {Promise<string>}
 */
export async function resolveNoteImageSrc(src) {
  const raw = String(src || "").trim();
  if (isSafeHttpUrl(raw)) return raw;
  const parsed = parseNoteImageSrc(raw);
  if (!parsed) throw new Error(t("images.errorLoad"));
  if (parsed.kind === "local") return localUrlFor(parsed.id);
  return signedUrlFor(parsed.path);
}

function markImageError(img, message) {
  img.classList.remove("is-loading");
  img.classList.add("is-error");
  img.removeAttribute("src");
  img.alt = message || t("images.errorLoad");
  const wrap = img.closest(".note-image-wrap") || img.parentElement;
  if (wrap && !wrap.querySelector(".note-image-error")) {
    const err = document.createElement("span");
    err.className = "note-image-error";
    err.textContent = message || t("images.errorLoad");
    wrap.appendChild(err);
  }
}

/**
 * Fill img[data-note-image] with signed URLs, blob URLs, or https src.
 * @param {ParentNode | null} root
 */
export async function hydrateNoteImages(root) {
  if (!root?.querySelectorAll) return;
  const imgs = [...root.querySelectorAll("img[data-note-image], img.note-image")];
  await Promise.all(
    imgs.map(async (img) => {
      const canonical = img.getAttribute("data-note-image") || img.getAttribute("src") || "";
      if (!canonical) return;
      img.classList.add("note-image", "is-loading");
      img.addEventListener(
        "load",
        () => {
          img.classList.remove("is-loading");
          img.classList.remove("is-error");
        },
        { once: true }
      );
      img.addEventListener(
        "error",
        () => markImageError(img, t("images.errorLoad")),
        { once: true }
      );
      try {
        const resolved = await resolveNoteImageSrc(canonical);
        img.src = resolved;
      } catch (err) {
        markImageError(img, err instanceof Error ? err.message : t("images.errorLoad"));
      }
    })
  );
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("read"));
    reader.readAsDataURL(blob);
  });
}

async function srcToDataUrl(src) {
  const resolved = await resolveNoteImageSrc(src);
  if (resolved.startsWith("data:")) return resolved;
  const res = await fetch(resolved);
  if (!res.ok) throw new Error("fetch");
  const blob = await res.blob();
  return blobToDataUrl(blob);
}

/**
 * Replace note image tags with inline data URLs so PDF/print can render them.
 * @param {string} html
 */
export async function inlineNoteImagesForPrint(html) {
  const template = document.createElement("template");
  template.innerHTML = String(html || "");
  const imgs = [...template.content.querySelectorAll("img[data-note-image], img.note-image, img[src]")];
  await Promise.all(
    imgs.map(async (img) => {
      const canonical =
        img.getAttribute("data-note-image") || img.getAttribute("src") || "";
      if (!canonical || canonical.startsWith("data:")) return;
      try {
        const dataUrl = await srcToDataUrl(canonical);
        img.setAttribute("src", dataUrl);
        img.removeAttribute("data-note-image");
        img.classList.remove("is-loading", "is-error");
      } catch {
        img.replaceWith(document.createTextNode(img.getAttribute("alt") || t("images.errorLoad")));
      }
    })
  );
  return template.innerHTML;
}

export function setNoteImageStatus(el, message, { error = false } = {}) {
  if (!el) return;
  el.hidden = !message;
  el.textContent = message || "";
  el.classList.toggle("is-error", Boolean(error && message));
}
