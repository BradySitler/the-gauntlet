import { isGM, unauthorized } from "@/lib/auth";
import { savePhoto } from "@/lib/photos";

export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "No photo" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Photo is over 4 MB" }, { status: 413 });
  return Response.json({ url: await savePhoto(file) });
}
