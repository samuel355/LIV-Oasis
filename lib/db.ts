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

  return new Pool({
    connectionString: connectionString.replace(/([?&])sslmode=[^&]*&?/i, "$1").replace(/[?&]$/, ""),
    ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
    options: "-c search_path=alberta,public",
    connectionTimeoutMillis: Number(process.env.CONNECTION_TIMEOUT ?? 10) * 1000,
    max: 5
  });
}

export function getPool() {
  if (process.env.NODE_ENV === "production") {
    return createPool();
  }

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

