import { vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface MockQueryResult {
  data: unknown;
  error: { message: string } | null;
  count?: number | null;
}

export interface MockTablePlan {
  awaited?: MockQueryResult;
  single?: MockQueryResult;
  maybeSingle?: MockQueryResult;
}

export interface SupabaseCall {
  table: string;
  operation: string;
  args: unknown[];
}

interface SupabaseMockOptions {
  user?: { id: string } | null;
  tables?: Record<string, MockTablePlan>;
  rpcResult?: { data: unknown; error: { message: string } | null };
}

const emptyResult: MockQueryResult = { data: [], error: null };

export function createSupabaseMock(options: SupabaseMockOptions = {}) {
  const calls: SupabaseCall[] = [];
  const plans = options.tables ?? {};

  const from = vi.fn((table: string) => {
    const plan = plans[table] ?? {};
    const query: Record<string, unknown> = {};
    const chain = (operation: string) => (...args: unknown[]) => {
      calls.push({ table, operation, args });
      return query;
    };

    Object.assign(query, {
      select: chain("select"),
      insert: chain("insert"),
      update: chain("update"),
      delete: chain("delete"),
      eq: chain("eq"),
      ilike: chain("ilike"),
      or: chain("or"),
      not: chain("not"),
      order: chain("order"),
      limit: chain("limit"),
      maybeSingle: () => Promise.resolve(plan.maybeSingle ?? plan.awaited ?? emptyResult),
      single: () => Promise.resolve(plan.single ?? plan.awaited ?? emptyResult),
      then: (
        onFulfilled?: ((result: MockQueryResult) => unknown) | null,
        onRejected?: ((reason: unknown) => unknown) | null
      ) => Promise.resolve(plan.awaited ?? emptyResult).then(onFulfilled ?? undefined, onRejected ?? undefined),
    });

    return query;
  });

  const rpc = vi.fn(async () => options.rpcResult ?? { data: null, error: null });
  const getPublicUrl = vi.fn((path: string) => ({ data: { publicUrl: `https://storage.test/${path}` } }));
  const client = {
    from,
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: options.user === undefined ? { id: "family-user" } : options.user },
        error: null,
      })),
    },
    rpc,
    storage: { from: vi.fn(() => ({ getPublicUrl })) },
  } as unknown as SupabaseClient;

  return { client, from, rpc, calls, getPublicUrl };
}
