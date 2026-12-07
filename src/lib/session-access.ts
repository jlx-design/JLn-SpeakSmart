import "server-only";
import { ApiError, isUuid } from "@/lib/api";
import { sql } from "@/lib/db";

export type OwnedSession = { id: string; session_type: "interview" | "presentation"; title: string; configuration: Record<string, unknown>; workspace: Record<string, unknown>; status: string };

export async function ownedSession(userId: string, id: string): Promise<OwnedSession> {
  if (!isUuid(id)) throw new ApiError(400, "Invalid session.");
  const rows = await sql`select id, session_type, title, configuration, workspace, status from preparation_sessions where id = ${id} and user_id = ${userId}`;
  if (!rows.length) throw new ApiError(404, "Session not found.");
  return rows[0] as unknown as OwnedSession;
}
