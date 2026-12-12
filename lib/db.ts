import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var oasisPool: Pool | undefined;
}

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const databaseUrl = new URL(connectionString);
  const isSupabasePooler = databaseUrl.hostname.endsWith(".pooler.supabase.com");
  if (isSupabasePooler && databaseUrl.port === "5432" && process.env.DATABASE_POOL_MODE !== "session") {
    databaseUrl.port = process.env.DATABASE_POOL_PORT ?? "6543";
  }
  databaseUrl.searchParams.delete("sslmode");

  return new Pool({
    connectionString: databaseUrl.toString(),
    ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
    options: "-c search_path=alberta,public",
    connectionTimeoutMillis: Number(process.env.CONNECTION_TIMEOUT ?? 10) * 1000,
    max: 5
  });
}

export function getPool() {
  global.oasisPool ??= createPool();
  return global.oasisPool;
}

export async function getDatabaseSnapshot() {
  const pool = getPool();
  const result = await pool.query<{
    table_name: string;
    row_count: string;
  }>(`
    SELECT relname AS table_name, n_live_tup::text AS row_count
    FROM pg_stat_user_tables
    WHERE schemaname = 'alberta'
    ORDER BY table_name
  `);

  const counts = Object.fromEntries(
    result.rows.map((row) => [row.table_name, Number(row.row_count)])
  );

  return {
    connected: true as const,
    tableCount: result.rowCount ?? 0,
    counts
  };
}

