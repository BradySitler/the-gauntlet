import path from "path";
import { readPhoto } from "@/lib/photos";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic" };

// Serves photos from a private Blob store, or from the local folder during development.
export async function GET(_req: Request, ctx: RouteContext<"/photos/[name]">) {
  const { name } = await ctx.params;
  const safe = path.basename(name);
  const photo = await readPhoto(safe).catch(() => null);
  if (!photo) return new Response("Not found", { status: 404 });
  const ext = safe.split(".").pop()?.toLowerCase() ?? "";
  return new Response(photo.body, {
    headers: {
      "Content-Type": photo.type || TYPES[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
