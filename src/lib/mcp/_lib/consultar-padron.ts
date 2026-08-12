// src/lib/mcp/_lib/consultar-padron.ts — AFIP padrón query descriptor builder.
//
// Same honesty constraint as consultar-comprobante.ts: this repo has no AFIP padrón
// webservice client (ws_sr_padron_a13), and building one is out of scope. This is a
// PURE request-descriptor builder — validates the CUIT and names the real public
// padrón service it would target, without performing any live call.

import { parseCuit, type CuitParseResult } from "@/lib/cuit";

export interface ConsultarPadronInput {
  /** CUIT to look up in the padrón (11 digits, any format). */
  cuit: string;
}

export interface ConsultarPadronResult {
  valid: boolean;
  /** Always false — this validates and builds the query, it does not perform a live AFIP call. */
  live: false;
  note: string;
  cuit: CuitParseResult;
  /** Real public AFIP padrón webservice this query would target. */
  service: "ws_sr_padron_a13";
}

const LIVE_CALL_NOTE =
  "This validates the CUIT and builds the AFIP padrón query descriptor (ws_sr_padron_a13). " +
  "It does NOT perform a live AFIP call — no AFIP querying credentials/webservice client " +
  "exist in this deployment.";

/**
 * Validates a CUIT and builds the AFIP padrón (ws_sr_padron_a13) query descriptor.
 * Pure — no network I/O.
 */
export function buildPadronQuery(input: ConsultarPadronInput): ConsultarPadronResult {
  const cuitResult = parseCuit(input.cuit);
  return {
    valid: cuitResult.valid,
    live: false,
    note: LIVE_CALL_NOTE,
    cuit: cuitResult,
    service: "ws_sr_padron_a13",
  };
}
