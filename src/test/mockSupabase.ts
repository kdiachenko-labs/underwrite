// Minimal in-memory Supabase Postgres + RLS test double so server DB tests run
// offline without a live Supabase project while exercising real multi-user isolation.

type Row = Record<string, unknown>;

export function createMockSupabaseStore() {
  const tables: Record<string, Row[]> = {
    user_settings: [],
    deals: [],
    deal_events: [],
    searches: [],
    sources: [],
    imports: [],
    dismissed: [],
    drafts: [],
    check_cache: [],
  };
  const seq: Record<string, number> = { deals: 0, deal_events: 0, searches: 0, imports: 0 };

  function getPath(row: Row, col: string): unknown {
    if (col.includes("->>")) {
      const [root, key] = col.split("->>");
      const obj = row[root] as Record<string, unknown> | null | undefined;
      return obj?.[key] ?? null;
    }
    return row[col];
  }

  function clientFor(userId: string) {
    return {
      from(table: string) {
        let op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
        let payload: Row | Row[] = [];
        let conflictCols: string[] = [];
        let selectOpts: { count?: string; head?: boolean } | undefined;
        let wantSingle: "single" | "maybe" | null = null;
        const filters: ((r: Row) => boolean)[] = [(r) => r.user_id === userId];
        const orders: { col: string; asc: boolean }[] = [];
        let limitN: number | null = null;

        const exec = (): { data: unknown; error: null; count?: number } => {
          const rows = tables[table];
          const now = new Date().toISOString();

          if (op === "insert") {
            const list = Array.isArray(payload) ? payload : [payload];
            const inserted = list.map((item) => {
              const r: Row = { created_at: now, updated_at: now, ...item };
              if (table in seq && r.id == null) r.id = ++seq[table];
              rows.push(r);
              return structuredClone(r);
            });
            return { data: wantSingle ? inserted[0] ?? null : inserted, error: null };
          }

          if (op === "upsert") {
            const list = Array.isArray(payload) ? payload : [payload];
            const out: Row[] = [];
            for (const item of list) {
              const idx = rows.findIndex((r) => conflictCols.every((c) => r[c] === item[c]));
              const r: Row = { created_at: now, updated_at: now, ...item };
              if (idx >= 0) rows[idx] = { ...rows[idx], ...r };
              else rows.push(r);
              out.push(structuredClone(r));
            }
            return { data: wantSingle ? out[0] ?? null : out, error: null };
          }

          const matched = rows.filter((r) => filters.every((fn) => fn(r)));

          if (op === "update") {
            const patch = payload as Row;
            const updated: Row[] = [];
            for (const r of matched) {
              Object.assign(r, patch);
              updated.push(structuredClone(r));
            }
            return { data: wantSingle ? updated[0] ?? null : updated, error: null };
          }

          if (op === "delete") {
            const deletedIds = new Set(matched);
            tables[table] = rows.filter((r) => !deletedIds.has(r));
            // Emulate ON DELETE CASCADE from deals -> deal_events and drafts.
            if (table === "deals") {
              const ids = new Set(matched.map((r) => r.id));
              tables.deal_events = tables.deal_events.filter((e) => !ids.has(e.deal_id));
              tables.drafts = tables.drafts.filter((d) => !ids.has(d.deal_id));
            }
            return { data: matched.map((r) => structuredClone(r)), error: null };
          }

          // select
          let res = matched.map((r) => structuredClone(r));
          if (orders.length) {
            res.sort((a, b) => {
              for (const o of orders) {
                const av = a[o.col];
                const bv = b[o.col];
                if (av === bv) continue;
                const cmp = av == null ? -1 : bv == null ? 1 : av < bv ? -1 : 1;
                return o.asc ? cmp : -cmp;
              }
              return 0;
            });
          }
          const total = res.length;
          if (limitN != null) res = res.slice(0, limitN);
          if (selectOpts?.head) return { data: null, error: null, count: total };
          if (wantSingle === "single") return { data: res[0] ?? null, error: null };
          if (wantSingle === "maybe") return { data: res[0] ?? null, error: null };
          return { data: res, error: null, count: selectOpts?.count ? total : undefined };
        };

        const q = {
          select(cols = "*", opts?: { count?: string; head?: boolean }) {
            void cols;
            if (op === "select") selectOpts = opts;
            return q;
          },
          insert(v: Row | Row[]) { op = "insert"; payload = v; return q; },
          upsert(v: Row | Row[], opts?: { onConflict?: string }) {
            op = "upsert";
            payload = v;
            conflictCols = (opts?.onConflict ?? "").split(",").map((s) => s.trim()).filter(Boolean);
            return q;
          },
          update(v: Row) { op = "update"; payload = v; return q; },
          delete() { op = "delete"; return q; },
          eq(col: string, val: unknown) { filters.push((r) => getPath(r, col) === val); return q; },
          in(col: string, vals: unknown[]) { filters.push((r) => vals.includes(getPath(r, col))); return q; },
          is(col: string, val: unknown) { filters.push((r) => (getPath(r, col) ?? null) === val); return q; },
          not(col: string, operator: string, val: unknown) {
            if (operator === "is" && val === null) filters.push((r) => getPath(r, col) != null);
            return q;
          },
          lt(col: string, val: unknown) { filters.push((r) => String(getPath(r, col) ?? "") < String(val)); return q; },
          order(col: string, opts?: { ascending?: boolean }) { orders.push({ col, asc: opts?.ascending !== false }); return q; },
          limit(n: number) { limitN = n; return q; },
          single() { wantSingle = "single"; return Promise.resolve(exec()); },
          maybeSingle() { wantSingle = "maybe"; return Promise.resolve(exec()); },
          then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
            return Promise.resolve(exec()).then(resolve, reject);
          },
        };
        return q;
      },
    };
  }

  return { clientFor, tables };
}
