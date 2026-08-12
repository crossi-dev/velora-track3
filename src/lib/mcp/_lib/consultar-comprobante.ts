// src/lib/mcp/_lib/consultar-comprobante.ts — AFIP WSFE FECompConsultar request builder.
//
// This repo has NO existing AFIP webservice client for querying comprobantes —
// building one for real would require new WSAA auth + SOAP plumbing + certs/secrets,
// which is out of scope here. This is honestly a PURE request-descriptor builder,
// analogous to how build_afip_qr already works (builds a payload, does not call AFIP).
// It validates/normalizes its input and returns the exact FECompConsultar request key
// a real integration would send — field names (CbteTipo, PuntoVenta, CbteNro,
// CuitRepresentada) are FECompConsultar's real public WSFE field names, documented in
// AFIP's public WSFE manual; using them as structural labels is not a live fetch and
// requires no credentials.
//
// Always returns a result (valid: boolean) — never throws — mirroring the
// validate_cuit / validate_cbu "always returns a result" pattern in this repo.

import { parseCuit, type CuitParseResult } from "@/lib/cuit";

export interface ConsultarComprobanteInput {
  /** Requesting business CUIT (11 digits, any format). */
  cuit: string;
  /** Punto de venta of the comprobante being queried (1–9999). */
  ptoVta: number;
  /** WSFE tipoComprobante code of the comprobante being queried. */
  cbteTipo: number;
  /** Sequential number of the comprobante being queried. */
  cbteNro: number;
}

export interface FeCompConsultarRequest {
  CuitRepresentada: string;
  PuntoVenta: number;
  CbteTipo: number;
  CbteNro: number;
}

export interface ConsultarComprobanteResult {
  valid: boolean;
  /** Always false — this builds the request, it does not perform a live AFIP call. */
  live: false;
  note: string;
  errors: string[];
  cuit: CuitParseResult;
  /** The FECompConsultar request key, or null when validation failed. */
  request: FeCompConsultarRequest | null;
  service: "FECompConsultar";
}

const LIVE_CALL_NOTE =
  "This validates and builds the AFIP WSFE FECompConsultar request key. It does NOT " +
  "perform a live AFIP call — no AFIP querying credentials/webservice client exist " +
  "in this deployment.";

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

/**
 * Validates and builds the AFIP WSFE FECompConsultar request descriptor for a
 * comprobante lookup. Pure — no network I/O.
 */
export function buildComprobanteQuery(input: ConsultarComprobanteInput): ConsultarComprobanteResult {
  const cuitResult = parseCuit(input.cuit);
  const errors: string[] = [];

  if (!cuitResult.valid) {
    errors.push(`Invalid cuit: ${cuitResult.error}`);
  }
  if (!isPositiveInteger(input.ptoVta)) {
    errors.push("ptoVta must be a positive integer.");
  }
  if (!isPositiveInteger(input.cbteTipo)) {
    errors.push("cbteTipo must be a positive integer (WSFE tipoComprobante code).");
  }
  if (!isPositiveInteger(input.cbteNro)) {
    errors.push("cbteNro must be a positive integer.");
  }

  const valid = errors.length === 0;

  return {
    valid,
    live: false,
    note: LIVE_CALL_NOTE,
    errors,
    cuit: cuitResult,
    request: valid
      ? {
          CuitRepresentada: cuitResult.normalized,
          PuntoVenta: input.ptoVta,
          CbteTipo: input.cbteTipo,
          CbteNro: input.cbteNro,
        }
      : null,
    service: "FECompConsultar",
  };
}
