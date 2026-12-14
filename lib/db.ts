import {
  Pool,
  type QueryConfigValues,
  type QueryResult,
  type QueryResultRow,
} from "pg";

declare global {
  // eslint-disable-next-line no-var
  var oasisPool: Pool | undefined;
}

function isTransientDatabaseError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code =
    "code" in error && typeof error.code === "string" ? error.code : "";
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  return (
    ["ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EPIPE"].includes(code) ||
    (code === "XX000" && message.includes("max clients reached"))
  );
}

async function withDatabaseRetry<T>(operation: () => Promise<T>) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= 2 || !isTransientDatabaseError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
}

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const databaseUrl = new URL(connectionString);
  const isSupabasePooler = databaseUrl.hostname.endsWith(
    ".pooler.supabase.com",
  );
  if (
    isSupabasePooler &&
    databaseUrl.port === "5432" &&
    process.env.DATABASE_POOL_MODE !== "session"
  ) {
    databaseUrl.port = process.env.DATABASE_POOL_PORT ?? "6543";
  }
  databaseUrl.searchParams.delete("sslmode");
  const databaseSchema =
    process.env.DATABASE_SCHEMA ??
    databaseUrl.searchParams.get("schema") ??
    "alberta";
  if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(databaseSchema)) {
    throw new Error("DATABASE_SCHEMA must be a valid PostgreSQL schema name");
  }
  databaseUrl.searchParams.delete("schema");
  if (isSupabasePooler) databaseUrl.searchParams.set("uselibpqcompat", "true");

  const pool = new Pool({
    connectionString: databaseUrl.toString(),
    ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
    options: `-c search_path=${databaseSchema},public`,
    connectionTimeoutMillis:
      Number(process.env.CONNECTION_TIMEOUT ?? 10) * 1000,
    idleTimeoutMillis: 10000,
    maxLifetimeSeconds: 30,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    max: Number(process.env.DB_POOL_MAX ?? 3),
  });
  pool.on("error", (error) => {
    if (!isTransientDatabaseError(error)) {
      const code =
        error && typeof error === "object" && "code" in error
          ? error.code
          : undefined;
      const message =
        error && typeof error === "object" && "message" in error
          ? error.message
          : String(error);
      console.error("Database pool connection error", {
        code,
        message,
      });
    }
  });
  const originalQuery = pool.query.bind(pool);
  pool.query = (async (
    text: string,
    values: QueryConfigValues<unknown[]> = [],
  ) => withDatabaseRetry(() => originalQuery(text, values))) as Pool["query"];
  return pool;
}

export function getPool() {
  global.oasisPool ??= createPool();
  return global.oasisPool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  values: QueryConfigValues<unknown[]> = [],
): Promise<QueryResult<T>> {
  return withDatabaseRetry(() => getPool().query<T>(text, values));
}

export async function getDatabaseSnapshot() {
  const pool = getPool();
  const schema = process.env.DATABASE_SCHEMA ?? "alberta";
  const result = await pool.query<{
    table_name: string;
    row_count: string;
  }>(
    `
    SELECT relname AS table_name, n_live_tup::text AS row_count
    FROM pg_stat_user_tables
    WHERE schemaname = $1
    ORDER BY table_name
  `,
    [schema],
  );

  const counts = Object.fromEntries(
    result.rows.map((row) => [row.table_name, Number(row.row_count)]),
  );

  return {
    connected: true as const,
    tableCount: result.rowCount ?? 0,
    counts,
  };
}
