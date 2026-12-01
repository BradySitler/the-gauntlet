import "server-only";
import { put, get } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export const PHOTO_DIR = path.join(process.cwd(), ".data", "photos");

/** Blob is configured either with a read-write token or (newer projects) OIDC + a store id. */
export function blobConfigured() {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/**
 * Saves a photo. Uses Vercel Blob when connected (public or private store),
 * otherwise a local folder for development.
 */
export async function savePhoto(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const contentType = file.type || undefined;

  if (blobConfigured()) {
    const pathname = `glinda/${name}`;
    try {
      const blob = await put(pathname, file, { access: "public", contentType });
      return blob.url;
    } catch (e) {
      // A private store refuses public uploads; store privately and serve through our own route.
      if (!/private/i.test(e instanceof Error ? e.message : String(e))) throw e;
      await put(pathname, file, { access: "private", contentType });
      return `/photos/${name}`;
    }
  }

  if (process.env.VERCEL) {
    throw new Error("Photo storage isn't connected. Add a Blob store in the Vercel project's Storage tab, then redeploy.");
  }
  await fs.mkdir(PHOTO_DIR, { recursive: true });
  await fs.writeFile(path.join(PHOTO_DIR, name), Buffer.from(await file.arrayBuffer()));
  return `/photos/${name}`;
}

/** Reads a photo saved under /photos/<name> (private Blob store or local folder). */
export async function readPhoto(name: string): Promise<{ body: BodyInit; type: string } | null> {
  if (blobConfigured()) {
    const res = await get(`glinda/${name}`, { access: "private" });
    if (!res || res.statusCode !== 200) return null;
    return { body: res.stream, type: res.blob.contentType };
  }
  try {
    const data = await fs.readFile(path.join(PHOTO_DIR, name));
    return { body: new Uint8Array(data), type: "" };
  } catch {
    return null;
  }
}
