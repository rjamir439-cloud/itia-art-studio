// DB client — Supabase / Postgres (CLAUDE.md §7 Database).
// Reads DATABASE_URL from env. If it is unset, an explicitly-marked IN-MEMORY
// fallback is used (non-persistent — resets on restart, local validation only).
// Same philosophy as the dry-run providers: the real DB connects simply by
// setting DATABASE_URL, with no other logic changes.

export interface UsageRow {
  walletAddress: string; // server-session wallet (lowercased), never client-supplied
  createdAt: number; // epoch ms
  styleId: string;
  mode: string;
  provider: string; // provider that actually produced the result
  success: boolean;
  estimatedCost: number; // USD estimate for budget accounting
}

export interface UsageStats {
  totalCount: number;
  totalSpend: number;
  perWallet: { walletAddress: string; count: number; spend: number }[];
  recent: UsageRow[];
}

// Admin-editable overrides for a style (the prompt dictionaries stay in code;
// only these toggles/ordering/provider live in the DB — CLAUDE.md §7, §11).
export interface StyleSettingRow {
  styleId: string;
  enabled: boolean;
  sortOrder: number;
  provider: string;
}

export interface Db {
  readonly kind: "postgres" | "in-memory";

  // --- usage log ---
  insertUsage(row: UsageRow): Promise<void>;
  countUsageForWalletSince(walletAddress: string, sinceMs: number): Promise<number>;
  sumEstimatedCost(): Promise<number>;
  getUsageStats(recentLimit: number): Promise<UsageStats>;

  // --- app settings (key/value) ---
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  // --- style settings ---
  getAllStyleSettings(): Promise<StyleSettingRow[]>;
  upsertStyleSetting(row: StyleSettingRow): Promise<void>;
}

// ---- In-memory fallback (NON-PERSISTENT) ----
class InMemoryDb implements Db {
  readonly kind = "in-memory" as const;
  private rows: UsageRow[] = [];
  private settings = new Map<string, string>();
  private styleSettings = new Map<string, StyleSettingRow>();

  async insertUsage(row: UsageRow): Promise<void> {
    this.rows.push(row);
  }
  async countUsageForWalletSince(walletAddress: string, sinceMs: number): Promise<number> {
    return this.rows.filter(
      (r) => r.walletAddress === walletAddress && r.createdAt >= sinceMs,
    ).length;
  }
  async sumEstimatedCost(): Promise<number> {
    return this.rows.reduce((sum, r) => sum + r.estimatedCost, 0);
  }
  async getUsageStats(recentLimit: number): Promise<UsageStats> {
    const perWalletMap = new Map<string, { count: number; spend: number }>();
    for (const r of this.rows) {
      const cur = perWalletMap.get(r.walletAddress) ?? { count: 0, spend: 0 };
      cur.count += 1;
      cur.spend += r.estimatedCost;
      perWalletMap.set(r.walletAddress, cur);
    }
    return {
      totalCount: this.rows.length,
      totalSpend: this.rows.reduce((s, r) => s + r.estimatedCost, 0),
      perWallet: [...perWalletMap.entries()]
        .map(([walletAddress, v]) => ({ walletAddress, ...v }))
        .sort((a, b) => b.count - a.count),
      recent: [...this.rows]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, recentLimit),
    };
  }
  async getSetting(key: string): Promise<string | null> {
    return this.settings.get(key) ?? null;
  }
  async setSetting(key: string, value: string): Promise<void> {
    this.settings.set(key, value);
  }
  async getAllStyleSettings(): Promise<StyleSettingRow[]> {
    return [...this.styleSettings.values()];
  }
  async upsertStyleSetting(row: StyleSettingRow): Promise<void> {
    this.styleSettings.set(row.styleId, row);
  }
}

// ---- Postgres (real) ----
class PostgresDb implements Db {
  readonly kind = "postgres" as const;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private pool: any;
  private ready?: Promise<void>;

  constructor(private readonly connectionString: string) {}

  private async ensureReady(): Promise<void> {
    if (!this.ready) {
      this.ready = (async () => {
        const { Pool } = await import("pg");
        // Serverless (Vercel) hardening: each warm lambda keeps only a few
        // connections. Use Supabase's connection POOLER url (port 6543) in
        // DATABASE_URL so these multiply safely. SSL comes from the connection
        // string (e.g. ?sslmode=require). See DEPLOYMENT.md.
        this.pool = new Pool({
          connectionString: this.connectionString,
          max: 3,
          idleTimeoutMillis: 10_000,
          connectionTimeoutMillis: 10_000,
        });
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS usage_log (
            id BIGSERIAL PRIMARY KEY,
            wallet_address TEXT NOT NULL,
            created_at BIGINT NOT NULL,
            style_id TEXT NOT NULL,
            mode TEXT NOT NULL,
            provider TEXT NOT NULL,
            success BOOLEAN NOT NULL,
            estimated_cost DOUBLE PRECISION NOT NULL DEFAULT 0
          );
        `);
        await this.pool.query(
          `CREATE INDEX IF NOT EXISTS idx_usage_wallet_time ON usage_log (wallet_address, created_at);`,
        );
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          );
        `);
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS style_settings (
            style_id TEXT PRIMARY KEY,
            enabled BOOLEAN NOT NULL,
            sort_order INTEGER NOT NULL,
            provider TEXT NOT NULL
          );
        `);
      })();
    }
    return this.ready;
  }

  async insertUsage(row: UsageRow): Promise<void> {
    await this.ensureReady();
    await this.pool.query(
      `INSERT INTO usage_log (wallet_address, created_at, style_id, mode, provider, success, estimated_cost)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [row.walletAddress, row.createdAt, row.styleId, row.mode, row.provider, row.success, row.estimatedCost],
    );
  }
  async countUsageForWalletSince(walletAddress: string, sinceMs: number): Promise<number> {
    await this.ensureReady();
    const res = await this.pool.query(
      `SELECT COUNT(*)::int AS n FROM usage_log WHERE wallet_address = $1 AND created_at >= $2`,
      [walletAddress, sinceMs],
    );
    return res.rows[0]?.n ?? 0;
  }
  async sumEstimatedCost(): Promise<number> {
    await this.ensureReady();
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(estimated_cost), 0)::float8 AS total FROM usage_log`,
    );
    return res.rows[0]?.total ?? 0;
  }
  async getUsageStats(recentLimit: number): Promise<UsageStats> {
    await this.ensureReady();
    const totals = await this.pool.query(
      `SELECT COUNT(*)::int AS n, COALESCE(SUM(estimated_cost),0)::float8 AS spend FROM usage_log`,
    );
    const perWallet = await this.pool.query(
      `SELECT wallet_address, COUNT(*)::int AS count, COALESCE(SUM(estimated_cost),0)::float8 AS spend
       FROM usage_log GROUP BY wallet_address ORDER BY count DESC`,
    );
    const recent = await this.pool.query(
      `SELECT wallet_address, created_at, style_id, mode, provider, success, estimated_cost
       FROM usage_log ORDER BY created_at DESC LIMIT $1`,
      [recentLimit],
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapRow = (r: any): UsageRow => ({
      walletAddress: r.wallet_address,
      createdAt: Number(r.created_at),
      styleId: r.style_id,
      mode: r.mode,
      provider: r.provider,
      success: r.success,
      estimatedCost: Number(r.estimated_cost),
    });
    return {
      totalCount: totals.rows[0]?.n ?? 0,
      totalSpend: totals.rows[0]?.spend ?? 0,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      perWallet: perWallet.rows.map((r: any) => ({
        walletAddress: r.wallet_address,
        count: r.count,
        spend: Number(r.spend),
      })),
      recent: recent.rows.map(mapRow),
    };
  }
  async getSetting(key: string): Promise<string | null> {
    await this.ensureReady();
    const res = await this.pool.query(`SELECT value FROM app_settings WHERE key = $1`, [key]);
    return res.rows[0]?.value ?? null;
  }
  async setSetting(key: string, value: string): Promise<void> {
    await this.ensureReady();
    await this.pool.query(
      `INSERT INTO app_settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, value],
    );
  }
  async getAllStyleSettings(): Promise<StyleSettingRow[]> {
    await this.ensureReady();
    const res = await this.pool.query(
      `SELECT style_id, enabled, sort_order, provider FROM style_settings`,
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return res.rows.map((r: any) => ({
      styleId: r.style_id,
      enabled: r.enabled,
      sortOrder: r.sort_order,
      provider: r.provider,
    }));
  }
  async upsertStyleSetting(row: StyleSettingRow): Promise<void> {
    await this.ensureReady();
    await this.pool.query(
      `INSERT INTO style_settings (style_id, enabled, sort_order, provider)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (style_id) DO UPDATE SET
         enabled = EXCLUDED.enabled, sort_order = EXCLUDED.sort_order, provider = EXCLUDED.provider`,
      [row.styleId, row.enabled, row.sortOrder, row.provider],
    );
  }
}

let cached: Db | undefined;

export function getDb(): Db {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (url) {
    cached = new PostgresDb(url);
  } else {
    console.warn(
      "[db] DATABASE_URL not set — using NON-PERSISTENT in-memory store (local validation only).",
    );
    cached = new InMemoryDb();
  }
  return cached;
}
