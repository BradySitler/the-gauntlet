import { gmContext } from "@/lib/session";
import { savePhoto } from "@/lib/photos";

export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "No photo" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Photo is over 4 MB" }, { status: 413 });
  try {
    return Response.json({ url: await savePhoto(file) });
  } catch (e) {
    console.error("Photo upload failed", e);
    return Response.json({ error: `Photo upload failed: ${e instanceof Error ? e.message : String(e)}` }, { status: 500 });
  }
}
