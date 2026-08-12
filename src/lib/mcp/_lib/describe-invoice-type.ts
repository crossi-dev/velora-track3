// src/lib/mcp/_lib/describe-invoice-type.ts — pure invoice/nota type descriptor.
//
// Reuses the real WSFE type-mapping tables and Monotributo correction logic that
// emit_invoice/emit_nota already use in production (arca-real/emit-invoice.ts) —
// no separate/duplicated mapping table is maintained here.

import { resolveInvoiceType, mapTipo, mapNoteTipo } from "@/app/api/agents/fiscal/jsonrpc/_lib/arca-real/emit-invoice";
import type { TipoComprobante } from "@/app/api/agents/fiscal/jsonrpc/_lib/arca-real/types";

export interface DescribeInvoiceTypeInput {
  /** Requested invoice/nota letter, as the caller intends it before any Monotributo correction. */
  tipo: "A" | "B" | "C";
  /**
   * Business IVA condition — short codes (RI/MT/EX/CF) or long form ("Monotributista", ...).
   * Same semantics as resolveInvoiceType. Omit when unknown — no correction is applied.
   */
  condicionIva?: string | null;
  /** "factura" (default) describes a primary invoice; "nota" describes a NC/ND. */
  kind?: "factura" | "nota";
  /** Required when kind is "nota": credito = Nota Crédito, debito = Nota Débito. */
  noteKind?: "credito" | "debito";
}

export interface DescribeInvoiceTypeResult {
  ok: true;
  requestedTipo: "A" | "B" | "C";
  /** Tipo AFTER the Monotributo correction (Monotributistas can only emit type C). */
  correctedTipo: "A" | "B" | "C";
  wasCorrected: boolean;
  kind: "factura" | "nota";
  noteKind?: "credito" | "debito";
  /** WSFE numeric tipoComprobante code for the corrected type + kind. */
  wsfeTipoComprobante: TipoComprobante;
  /** Human-readable summary, e.g. "Factura B (código WSFE 6)". */
  label: string;
}

export interface DescribeInvoiceTypeError {
  ok: false;
  error: string;
}

/**
 * Describes the effective invoice/nota type for a requested tipo + business IVA
 * condition: applies the same Monotributo correction as emit_invoice/emit_nota,
 * then resolves the real WSFE numeric tipoComprobante code.
 */
export function describeInvoiceType(
  input: DescribeInvoiceTypeInput,
): DescribeInvoiceTypeResult | DescribeInvoiceTypeError {
  const kind = input.kind ?? "factura";

  if (kind === "nota" && !input.noteKind) {
    return { ok: false, error: "noteKind ('credito' or 'debito') is required when kind is 'nota'." };
  }

  const correctedTipo = resolveInvoiceType(input.tipo, input.condicionIva);
  const wasCorrected = correctedTipo !== input.tipo;

  // "RI" is passed deliberately, not the caller's real condicionIva: resolveInvoiceType
  // has ALREADY applied the Monotributo collapse above, so correctedTipo is the true
  // effective letter. mapTipo/mapNoteTipo only special-case condicionIva === "MT" to
  // force type C — passing any non-"MT" value here prevents a second, redundant
  // collapse while still producing the correct WSFE code for correctedTipo.
  const wsfeTipoComprobante =
    kind === "nota"
      ? mapNoteTipo(correctedTipo, input.noteKind as "credito" | "debito", "RI")
      : mapTipo(correctedTipo, "RI");

  const kindLabel =
    kind === "nota" ? (input.noteKind === "credito" ? "Nota de Crédito" : "Nota de Débito") : "Factura";

  return {
    ok: true,
    requestedTipo: input.tipo,
    correctedTipo,
    wasCorrected,
    kind,
    ...(kind === "nota" ? { noteKind: input.noteKind as "credito" | "debito" } : {}),
    wsfeTipoComprobante,
    label: `${kindLabel} ${correctedTipo} (código WSFE ${wsfeTipoComprobante})`,
  };
}
