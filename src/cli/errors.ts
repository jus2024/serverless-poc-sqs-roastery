/** An error description that is never empty (network errors from the SDK often have an empty message). */
export function describeError(e: unknown): string {
  const err = e as Error & { code?: string; errors?: Error[]; $metadata?: { httpStatusCode?: number } };
  const parts = [err?.name, err?.code, err?.message, err?.errors?.map((x) => x.message || (x as { code?: string }).code).join(", "), err?.$metadata?.httpStatusCode]
    .filter((x) => x !== undefined && x !== null && String(x).length > 0);
  return parts.length ? [...new Set(parts.map(String))].join(": ") : String(e);
}
