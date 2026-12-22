"use client";
import { createClient } from "@/lib/supabase/client";

/** Réduit une image trop grande (côté max en pixels) et la convertit en JPEG ou garde le PNG/WebP transparent. */
export async function prepareImage(file: File, maxDim = 2400): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 2_500_000) return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.88));
}

/** Envoie une image dans l'espace de stockage et renvoie son chemin. */
export async function uploadImage(file: File, folder: string, maxDim = 2400): Promise<{ path: string; aspect: number }> {
  const blob = await prepareImage(file, maxDim);
  const bmp = await createImageBitmap(blob).catch(() => null);
  const aspect = bmp ? bmp.width / bmp.height : 1;
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : blob.type === "image/gif" ? "gif" : "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from("media").upload(path, blob, { contentType: blob.type || "image/jpeg" });
  if (error) throw new Error("L'image n'a pas pu être envoyée : " + error.message);
  return { path, aspect };
}

export function pickFile(accept = "image/*"): Promise<File | null> {
  return new Promise((resolve) => {
    const i = document.createElement("input");
    i.type = "file";
    i.accept = accept;
    i.onchange = () => resolve(i.files?.[0] ?? null);
    i.click();
  });
}

/** Choix de plusieurs images à la fois. */
export function pickFiles(accept = "image/*"): Promise<File[]> {
  return new Promise((resolve) => {
    const i = document.createElement("input");
    i.type = "file";
    i.accept = accept;
    i.multiple = true;
    i.onchange = () => resolve([...(i.files ?? [])]);
    i.click();
  });
}
