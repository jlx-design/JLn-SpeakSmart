import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { logUsage } from "@/lib/dal";
import { sql } from "@/lib/db";
import { extractText } from "@/lib/extract";
import { extensionOf } from "@/lib/files";
import { deleteObjects, objectSize, readObject } from "@/lib/storage";

export const maxDuration = 60;

/** Step 2 of an upload: confirm the file arrived, then extract its text on the server. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid document.");
  const rows = await sql`select * from documents where id = ${id} and user_id = ${user.id}`;
  const doc = rows[0];
  if (!doc) throw new ApiError(404, "Document not found.");
  const key = String(doc.storage_path);

  const size = await objectSize(user.id, "documents", key);
  if (size == null) throw new ApiError(400, "The upload did not finish. Please try again.");
  if (size !== Number(doc.file_size) || size > 20 * 1024 * 1024) {
    await deleteObjects(user.id, "documents", [key]);
    await sql`delete from documents where id = ${id}`;
    throw new ApiError(400, "The uploaded file did not match what was expected. Please try again.");
  }

  try {
    const bytes = await readObject(user.id, "documents", key);
    const text = await extractText(bytes, extensionOf(String(doc.storage_path)));
    if (!text || text.length < 20) {
      await sql`update documents set extraction_status = 'failed', extracted_text = null where id = ${id}`;
      return NextResponse.json({
        id,
        status: "failed",
        message: "We couldn't find readable text in this file. If it is a scanned image, upload a text-based PDF or DOCX instead.",
      });
    }
    await sql`update documents set extraction_status = 'completed', extracted_text = ${text} where id = ${id}`;
    await logUsage(user.id, "document_uploaded", { chars: text.length });
    return NextResponse.json({ id, status: "completed", chars: text.length });
  } catch (err) {
    const bad = err instanceof Error && /does not match/.test(err.message);
    if (bad) {
      await deleteObjects(user.id, "documents", [key]);
      await sql`delete from documents where id = ${id}`;
      throw new ApiError(400, "This file's content doesn't match its type, so it was removed.");
    }
    console.error("extraction failed", err);
    await sql`update documents set extraction_status = 'failed' where id = ${id}`;
    return NextResponse.json({ id, status: "failed", message: "We couldn't read this file. Try saving it as a PDF or DOCX and upload again." });
  }
});
