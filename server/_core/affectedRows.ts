/** mysql2 returns writes as [ResultSetHeader, fields]; the row count lives on the header. */
export function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const value = (header as { affectedRows?: unknown } | null)?.affectedRows;
  if (typeof value !== "number") throw new Error("Unexpected database write result");
  return value;
}
