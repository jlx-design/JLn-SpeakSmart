import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, readJson } from "@/lib/api";
import { rateLimit, logUsage } from "@/lib/dal";
import { sql } from "@/lib/db";
import { DOCUMENT_CATEGORIES, DOCUMENT_TYPES, EXT_TO_MIME, extensionOf } from "@/lib/files";
import { getPlan, getSettings, storageUsedBytes } from "@/lib/settings";
import { signedUploadUrl, userKey } from "@/lib/storage";
import { cleanText } from "@/lib/validation";

/** Step 1 of an upload: validate, reserve a row and return a short-lived upload URL. */
export const POST = handle(async (req: Request) => {
  const { user, profile } = await apiUser();
  const body = await readJson(req);
  if (!(await rateLimit(`doc-upload:${user.id}`, 30, 3600))) throw new ApiError(429, "Too many uploads. Please wait a while and try again.");

  const sessionId = body.sessionId;
  if (!isUuid(sessionId)) throw new ApiError(400, "Invalid session.");
  const sessions = await sql`select id, session_type from preparation_sessions where id = ${sessionId} and user_id = ${user.id}`;
  if (!sessions.length) throw new ApiError(404, "Session not found.");
  const type = String(sessions[0].session_type) as "interview" | "presentation";

  const fileName = cleanText(String(body.fileName ?? ""), 180);
  const ext = extensionOf(fileName);
  const mime = EXT_TO_MIME[ext];
  if (!fileName || !mime) throw new ApiError(400, "Upload a PDF, DOCX, PPTX or TXT file.");
  if (ext === "pptx" && type === "interview") throw new ApiError(400, "For interviews, upload a PDF, DOCX or TXT file.");
  const size = Number(body.size);
  const settings = await getSettings();
  const maxBytes = settings.uploads.max_document_mb * 1024 * 1024;
  if (!Number.isFinite(size) || size <= 0) throw new ApiError(400, "The file is empty.");
  if (size > Math.min(maxBytes, 20 * 1024 * 1024)) throw new ApiError(400, `Files can be up to ${Math.min(settings.uploads.max_document_mb, 20)} MB.`);

  const categories = DOCUMENT_CATEGORIES[type].map(([v]) => v) as string[];
  const category = categories.includes(String(body.category)) ? String(body.category) : "other";

  const count = await sql`select count(*)::int as n from documents where session_id = ${sessionId}`;
  if (Number(count[0].n) >= 10) throw new ApiError(400, "A session can hold up to 10 documents. Remove one first.");

  const plan = await getPlan(profile.plan_id);
  if ((await storageUsedBytes(user.id)) + size > plan.storage_mb * 1024 * 1024) {
    throw new ApiError(400, "You have reached your storage allowance. Delete older recordings or documents to free space.");
  }

  const key = userKey(user.id, "sessions", sessionId, "documents", `${crypto.randomUUID()}.${ext}`);
  const rows = await sql`
    insert into documents (user_id, session_id, file_name, file_type, file_size, category, storage_path)
    values (${user.id}, ${sessionId}, ${fileName}, ${mime}, ${size}, ${category}, ${key}) returning id`;
  const uploadUrl = await signedUploadUrl(user.id, "documents", key, mime, 600);
  await logUsage(user.id, "document_upload_started", { ext, size });
  return NextResponse.json({ id: rows[0].id, uploadUrl, contentType: mime, label: DOCUMENT_TYPES[mime].label });
});
