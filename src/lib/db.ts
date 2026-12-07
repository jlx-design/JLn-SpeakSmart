import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let _sql: NeonQueryFunction<false, false> | null = null;

/** Tagged-template SQL over Neon's HTTP driver. Values are always parameterised. */
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new ConfigurationError("Database is not configured (DATABASE_URL missing).");
    _sql = neon(url);
  }
  return _sql(strings, ...values) as Promise<Record<string, unknown>[]>;
}

export class ConfigurationError extends Error {}
