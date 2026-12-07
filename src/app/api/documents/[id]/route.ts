import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { sql } from "@/lib/db";
import { deleteObjects } from "@/lib/storage";

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid document.");
  const rows = await sql`delete from documents where id = ${id} and user_id = ${user.id} returning storage_path`;
  if (!rows.length) throw new ApiError(404, "Document not found.");
  await deleteObjects(user.id, "documents", [String(rows[0].storage_path)]);
  return NextResponse.json({ ok: true });
});
