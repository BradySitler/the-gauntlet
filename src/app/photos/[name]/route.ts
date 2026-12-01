import { promises as fs } from "fs";
import path from "path";
import { PHOTO_DIR } from "@/lib/photos";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic" };

// Serves locally stored photos during development (production uses Vercel Blob URLs).
export async function GET(_req: Request, ctx: RouteContext<"/photos/[name]">) {
  const { name } = await ctx.params;
  const safe = path.basename(name);
  try {
    const data = await fs.readFile(path.join(PHOTO_DIR, safe));
    const ext = safe.split(".").pop()?.toLowerCase() ?? "";
    return new Response(data, { headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
