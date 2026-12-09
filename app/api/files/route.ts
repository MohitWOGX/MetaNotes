import { failure, sameOrigin, session } from "@/lib/server";
const allowed = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
];
export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("Invalid request origin.", 403);
  const auth = await session();
  if (!auth) return failure("Sign in to upload attachments.", 401);
  const length = Number(request.headers.get("content-length"));
  if (length > 10_600_000)
    return failure("Attachment exceeds the upload limit.", 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (
    !(file instanceof File) ||
    !allowed.includes(file.type) ||
    file.size > 10_485_760 ||
    !file.size
  )
    return failure(
      "Choose a supported image, PDF, or text file under 10 MB.",
      400,
    );
  const path = auth.user.id + "/" + crypto.randomUUID();
  const { error } = await auth.supabase.storage
    .from("attachments")
    .upload(path, file, { contentType: file.type });
  return error
    ? failure("Upload failed. Try again.", 500)
    : Response.json({ path, name: file.name.slice(0, 200) });
}
export async function GET(request: Request) {
  const auth = await session();
  if (!auth) return failure("Sign in to open attachments.", 401);
  const path = new URL(request.url).searchParams.get("path");
  if (!path || path.split("/")[0] !== auth.user.id)
    return failure("Attachment unavailable.", 404);
  const { data, error } = await auth.supabase.storage
    .from("attachments")
    .createSignedUrl(path, 60, { download: true });
  return error
    ? failure("Attachment unavailable.", 404)
    : Response.redirect(data.signedUrl);
}
