/**
 * Minimal thenable query-builder stub for unit-testing Drizzle-based services
 * without a real database connection.
 *
 * Every chained method (select/from/where/insert/values/...) returns the same
 * stub object; awaiting it at any point in the chain resolves to the next
 * entry in `resultQueue`. Queue results in the exact order the code under
 * test awaits them (one entry per logical `db.<verb>(...)` call).
 */
export function createDbStub(resultQueue: unknown[]) {
  let cursor = 0;
  const next = () => Promise.resolve(resultQueue[cursor++] ?? []);

  const chain: Record<string, unknown> = {
    select: () => chain,
    from: () => chain,
    where: () => chain,
    limit: () => chain,
    orderBy: () => chain,
    innerJoin: () => chain,
    leftJoin: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    values: () => chain,
    set: () => chain,
    returning: () => next(),
    onConflictDoNothing: () => next(),
    transaction: async (cb: (tx: unknown) => unknown) => cb(chain),
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      next().then(resolve, reject),
  };
  return chain;
}
