// src/lib/mcp/_lib/to-afip-date.ts — YYYY-MM-DD → AFIP YYYYMMDD date converter.
//
// Mirrors the inline pattern already used in emit-invoice.ts / afip-qr.ts callers
// (`new Date(ts).toISOString().slice(0, 10).replace(/-/g, "")`), but takes a
// caller-supplied date STRING (not a trusted timestamp) so it validates the input
// is a real calendar date rather than assuming it.

export interface ToAfipDateResult {
  valid: boolean;
  input: string;
  /** AFIP-formatted date (YYYYMMDD), or null when input is invalid. */
  afipDate: string | null;
  error?: string;
}

/**
 * Converts a "YYYY-MM-DD" date string to AFIP's "YYYYMMDD" format.
 * Rejects malformed input AND syntactically-shaped-but-impossible dates
 * (e.g. "2024-02-30", "2024-13-01") — not just NaN passthrough.
 */
export function toAfipDate(input: string): ToAfipDateResult {
  const trimmed = (input ?? "").trim();

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      input: trimmed,
      afipDate: null,
      error: `Expected "YYYY-MM-DD" format, got: "${trimmed}".`,
    };
  }

  const [, yearStr, monthStr, dayStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Date.UTC silently normalizes out-of-range components (e.g. month=13 rolls
  // into the next year, day=30 in February rolls into March) — comparing the
  // round-tripped components catches those instead of accepting a rolled date.
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

  if (!isRealDate) {
    return {
      valid: false,
      input: trimmed,
      afipDate: null,
      error: `"${trimmed}" is not a real calendar date.`,
    };
  }

  return { valid: true, input: trimmed, afipDate: `${yearStr}${monthStr}${dayStr}` };
}
