import "server-only";
import { put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export const PHOTO_DIR = path.join(process.cwd(), ".data", "photos");

/** Saves a photo to Vercel Blob when configured, otherwise to a local folder for development. */
export async function savePhoto(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`glinda/${name}`, file, { access: "public", contentType: file.type || undefined });
    return blob.url;
  }
  await fs.mkdir(PHOTO_DIR, { recursive: true });
  await fs.writeFile(path.join(PHOTO_DIR, name), Buffer.from(await file.arrayBuffer()));
  return `/photos/${name}`;
}
