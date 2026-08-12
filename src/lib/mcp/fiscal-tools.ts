// src/lib/mcp/fiscal-tools.ts — Stateful fiscal MCP tool registrations.
//
// Registers nine tenant-scoped tools on a McpServer instance:
//   - get_fiscal_readiness : checks whether the business can emit real ARCA invoices.
//   - emit_invoice         : emits a factura electrónica (real or sandbox).
//   - emit_nota            : emits a NC/ND (Nota Crédito / Débito) against an original invoice.
//   - describe_invoice_type: resolves the effective invoice/nota type + WSFE numeric code.
//   - split_iva            : splits a 21%-IVA-inclusive total into { neto, iva }.
//   - to_afip_date         : converts a YYYY-MM-DD date to AFIP's YYYYMMDD format.
//   - build_afip_qr        : builds the AFIP RG 4291/2018 QR URL for an invoice.
//   - consultar_comprobante: validates + builds an AFIP WSFE FECompConsultar request
//                            (query descriptor only — no live AFIP client exists here).
//   - consultar_padron     : validates + builds an AFIP padrón query descriptor
//                            (query descriptor only — no live AFIP client exists here).
//
// These tools require a resolved businessId (from the auth gate) and are only
// registered when one is provided. Pure tools (validate_cuit, validate_cuil,
// validate_cbu, format_ars, parse_ar_amount) live in server.ts and are always
// registered regardless of businessId.
//
// Business row fetch pattern mirrors handle-fiscal-rpc.ts:
//   1. One prisma.business.findUnique scoped to businessId.
//   2. Pass the prefetched row into getFiscalReadiness to avoid a double DB round-trip.
//
// emit_invoice / emit_nota do NOT persist an Invoice row. This MCP path is standalone —
// persistCaeAndQr is for the sale-linked ADK path (emit-invoice-tool.ts) only.
//
// The optional `backend` parameter decouples these tools from the Velora implementation.
// Omitting it (the default) selects the active backend via createFiscalBackend() which
// reads FISCAL_BACKEND env (default "velora") — zero behavioural change for existing callers.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TipoComprobante } from "@/app/api/agents/fiscal/jsonrpc/_lib/arca-real/types";
import { splitIva21 } from "@/app/api/agents/fiscal/jsonrpc/_lib/arca-real/emit-invoice";
import { buildAfipQrUrl } from "@/app/api/agents/fiscal/jsonrpc/_lib/arca-real/afip-qr";
import type { FiscalBackend } from "./_lib/fiscal-backend.port";
import { createFiscalBackend } from "./_lib/fiscal-backend.factory";
import { errResponse } from "./_lib/mcp-responses";
import { describeInvoiceType } from "./_lib/describe-invoice-type";
import { toAfipDate } from "./_lib/to-afip-date";
import { buildComprobanteQuery } from "./_lib/consultar-comprobante";
import { buildPadronQuery } from "./_lib/consultar-padron";

// ── Input schema for emit_invoice ─────────────────────────────────────────────

const EmitInvoiceInputSchema = {
  customerCuit: z
    .string()
    .describe("Customer CUIT/CUIL (11 digits, any format — hyphens and spaces stripped)."),
  amountARS: z.number().positive().describe("Invoice total in Argentine pesos (ARS)."),
  tipo: z
    .enum(["A", "B", "C"])
    .describe(
      "Invoice type per AFIP RG 2485: A = IVA discriminado (B2B), " +
        "B = consumidor final, C = monotributo.",
    ),
  concept: z.string().optional().describe("Items or concept description (optional)."),
  requestId: z
    .string()
    .optional()
    .describe(
      "Optional nonce to distinguish this call from another economically-identical " +
        "emission (same customerCuit/amountARS/tipo) within the same business. Generate " +
        "a fresh value (e.g. a UUID) for each genuinely NEW invoice — omit it, or reuse " +
        "the SAME value, only when retrying an emission you already attempted. Without " +
        "this, two real invoices with identical amounts to the same customer would " +
        "silently collapse into one AFIP emission.",
    ),
};

// ── Registration helper ───────────────────────────────────────────────────────

/**
 * Registers get_fiscal_readiness, emit_invoice, and emit_nota on the given server.
 * Called only when a verified businessId is available from the auth gate.
 *
 * @param backend - Optional FiscalBackend override. Defaults to createFiscalBackend()
 *   which reads FISCAL_BACKEND env (default "velora"). Pass an explicit instance in
 *   tests or when injecting an alternative backend — server.ts call site is unchanged.
 */
export function registerFiscalTools(
  server: McpServer,
  businessId: string,
  backend: FiscalBackend = createFiscalBackend(),
): void {
  // ── Tool: get_fiscal_readiness ─────────────────────────────────────────────
  server.registerTool(
    "get_fiscal_readiness",
    {
      title: "Get fiscal readiness",
      description:
        "Use this before `emit_invoice`/`emit_nota`, or when the owner asks why invoicing is not working — shows which ARCA fields and credentials are missing. " +
        "Checks whether the business is ready to emit real ARCA electronic invoices. " +
        "Returns { ready, missing, guidance } where ready=true means all fiscal fields " +
        "and the ARCA certificate are configured. When ready=false, missing lists what " +
        "is absent and guidance provides step-by-step setup instructions in Spanish. " +
        "guidance is an empty string (not null) when ready=true.",
      inputSchema: {},
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    async () => {
      const result = await backend.getFiscalReadiness({ tenantId: businessId });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
      };
    },
  );

  // ── Tool: emit_invoice ─────────────────────────────────────────────────────
  server.registerTool(
    "emit_invoice",
    {
      title: "Emit invoice (ARCA)",
      description:
        "Use this when the owner needs to issue a standalone official electronic invoice (factura electrónica) not linked to an existing sale, OR for a sale recorded via `register_sale` whose customer is a consumidor final (NO CUIT/taxId on file) — those sales do NOT auto-emit to ARCA, so this is the way to produce an official comprobante for them. " +
        "Do NOT call this for a `register_sale` sale whose customer HAS a CUIT/taxId: that sale already triggers the real ARCA emission automatically, and this standalone tool does NOT persist to or dedupe against the sale's Invoice row, so calling it would register a DUPLICATE comprobante with AFIP. " +
        "Emits an ARCA (formerly AFIP)-compliant electronic invoice (factura electrónica) " +
        "for the authenticated business and returns the CAE authorization code. Routes to the " +
        "real ARCA/WSFE pipeline when ARCA_REAL_MODE=true and a credential exists; " +
        "otherwise falls back to sandbox. Does NOT create an Invoice row in Velora's DB — " +
        "this is a standalone emission for MCP callers.",
      inputSchema: EmitInvoiceInputSchema,
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: false, idempotentHint: false, destructiveHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        const resolvedConcept = args.concept ?? "Productos y/o servicios";
        const result = await backend.emitInvoice({
          tenantId: businessId,
          customerCuit: args.customerCuit,
          amountARS: args.amountARS,
          tipo: args.tipo,
          concept: resolvedConcept,
          requestId: args.requestId,
        });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result) }],
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // #10: surface distinct error codes so callers know whether a retry is safe.
        // EMIT_TRANSPORT_ERROR — retryable only after FECompConsultar confirms no number was consumed.
        // EMIT_AFIP_REJECTED   — permanent; AFIP rejected the request, no number consumed.
        // FISCAL_MISCONFIGURED — misconfiguration; fix credential before retrying.
        // EMIT_IN_FLIGHT       — concurrent emission; retry after a few seconds.
        const code = msg.startsWith("EMIT_TRANSPORT_ERROR") ? "EMIT_TRANSPORT_ERROR"
          : (msg.startsWith("EMIT_AFIP_REJECTED") || msg.includes("FECAESolicitar rechazado")) ? "EMIT_AFIP_REJECTED"
          : msg.startsWith("FISCAL_MISCONFIGURED") ? "FISCAL_MISCONFIGURED"
          : msg.startsWith("EMIT_IN_FLIGHT") ? "EMIT_IN_FLIGHT"
          : "EMIT_FAILED";
        return errResponse(code, msg);
      }
    },
  );

  // ── Tool: emit_nota ────────────────────────────────────────────────────────
  server.registerTool(
    "emit_nota",
    {
      title: "Emit credit/debit note (ARCA)",
      description:
        "Use this when the owner needs to issue a credit note (Nota Crédito, to reduce) or debit note (Nota Débito, to increase) against an EXISTING AFIP invoice. " +
        "Do NOT use this to issue a primary invoice — use `emit_invoice` for that. " +
        "Emits an ARCA-compliant Nota Crédito (NC) or Nota Débito (ND) against an " +
        "original AFIP invoice and returns the CAE authorization code. " +
        "AFIP requires the associated invoice datos (tipo, puntoVenta, nro) — " +
        "emission is rejected without them. Routes to the real ARCA/WSFE pipeline " +
        "when ARCA_REAL_MODE=true and a credential exists; otherwise falls back to sandbox. " +
        "Does NOT create an Invoice row in Velora's DB.",
      inputSchema: {
        customerCuit: z
          .string()
          .describe("Customer CUIT/CUIL (11 digits, any format — hyphens and spaces stripped)."),
        amountARS: z.number().positive().describe("Note total in Argentine pesos (ARS)."),
        tipo: z
          .enum(["A", "B", "C"])
          .describe(
            "Invoice type letter for this nota (A/B/C — auto-corrected for Monotributistas). " +
              "Should match the series of the original invoice.",
          ),
        kind: z
          .enum(["credito", "debito"])
          .describe(
            "Note kind: credito = Nota Crédito (reduces the original invoice amount), " +
              "debito = Nota Débito (increases the original invoice amount).",
          ),
        associatedInvoice: z
          .object({
            // tipo must be the ORIGINAL FACTURA code only: 1=Factura A, 6=Factura B, 11=Factura C.
            // AFIP validates referential integrity server-side — note codes are rejected here.
            tipo: z
              .enum(["1", "6", "11"])
              .describe("WSFE tipoComprobante of the ORIGINAL factura being credited/debited: \"1\"=Factura A, \"6\"=Factura B, \"11\"=Factura C. String enum because Gemini function-calling only supports string enums; converted to a number in the handler. Note codes are not valid here."),
            ptoVta: z.number().int().positive().describe("Punto de venta of the original invoice (1–9999)."),
            nro: z.number().int().positive().describe("Sequential number of the original invoice."),
          })
          .describe("AFIP-required reference to the original invoice being credited or debited."),
        concept: z.string().optional().describe("Items or concept description (optional)."),
        requestId: z
          .string()
          .optional()
          .describe(
            "Optional nonce to distinguish this call from another economically-identical " +
              "nota (same customerCuit/amountARS/tipo/associatedInvoice) — generate a fresh " +
              "value for each genuinely NEW nota, omit or reuse it only when retrying.",
          ),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: false, idempotentHint: false, destructiveHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        const resolvedConcept = args.concept ?? "Productos y/o servicios";
        const result = await backend.emitNota({
          tenantId: businessId,
          customerCuit: args.customerCuit,
          amountARS: args.amountARS,
          tipo: args.tipo,
          kind: args.kind,
          // z.enum(["1","6","11"]) guarantees a valid code; Number() converts the
          // Gemini-compatible string enum back to the numeric WSFE TipoComprobante.
          cbteAsoc: {
            tipo: Number(args.associatedInvoice.tipo) as TipoComprobante,
            ptoVta: args.associatedInvoice.ptoVta,
            nro: args.associatedInvoice.nro,
          },
          concept: resolvedConcept,
          requestId: args.requestId,
        });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result) }],
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const code = msg.startsWith("EMIT_TRANSPORT_ERROR") ? "EMIT_TRANSPORT_ERROR"
          : (msg.startsWith("EMIT_AFIP_REJECTED") || msg.includes("FECAESolicitar rechazado")) ? "EMIT_AFIP_REJECTED"
          : msg.startsWith("FISCAL_MISCONFIGURED") ? "FISCAL_MISCONFIGURED"
          : msg.startsWith("EMIT_IN_FLIGHT") ? "EMIT_IN_FLIGHT"
          : "EMIT_FAILED";
        return errResponse(code, msg);
      }
    },
  );

  // ── Tool: describe_invoice_type ────────────────────────────────────────────
  server.registerTool(
    "describe_invoice_type",
    {
      title: "Describe invoice/nota type",
      description:
        "Use this before `emit_invoice`/`emit_nota` to preview which invoice type will " +
        "actually be emitted and its WSFE numeric code — e.g. to warn a Monotributista " +
        "owner that their requested type A/B will be silently corrected to C. " +
        "Resolves the effective invoice or nota (NC/ND) type for a requested tipo + " +
        "business IVA condition, applying the same Monotributo correction emit_invoice/" +
        "emit_nota use internally, and returns the real AFIP WSFE numeric tipoComprobante " +
        "code. Does not emit anything — read-only.",
      inputSchema: {
        tipo: z
          .enum(["A", "B", "C"])
          .describe("Requested invoice/nota letter per AFIP RG 2485, before any correction."),
        condicionIva: z
          .string()
          .optional()
          .describe(
            "Business IVA condition — short code (RI/MT/EX/CF) or long form " +
              "(\"Monotributista\", ...). Omit when unknown — no correction is applied.",
          ),
        kind: z
          .enum(["factura", "nota"])
          .optional()
          .describe("\"factura\" (default) describes a primary invoice; \"nota\" describes a NC/ND."),
        noteKind: z
          .enum(["credito", "debito"])
          .optional()
          .describe("Required when kind is \"nota\": credito = Nota Crédito, debito = Nota Débito."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const result = describeInvoiceType(args);
      if (!result.ok) {
        return errResponse("INVALID_INPUT", result.error);
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    },
  );

  // ── Tool: split_iva ────────────────────────────────────────────────────────
  server.registerTool(
    "split_iva",
    {
      title: "Split 21% IVA",
      description:
        "Use this to preview the neto/IVA breakdown AFIP will require for a Factura A/B " +
        "(21% IVA) before calling `emit_invoice`. Not applicable to Monotributo (Factura C), " +
        "which carries no IVA. " +
        "Splits a 21%-IVA-inclusive total into { neto, iva } using integer-cent rounding, " +
        "guaranteeing neto + iva === total exactly (avoids the floating-point drift AFIP " +
        "rejects as error 10016).",
      inputSchema: {
        total: z.number().positive().describe("Total amount in ARS, IVA included (21%)."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const result = splitIva21(args.total);
      return { content: [{ type: "text" as const, text: JSON.stringify({ total: args.total, ...result }) }] };
    },
  );

  // ── Tool: to_afip_date ─────────────────────────────────────────────────────
  server.registerTool(
    "to_afip_date",
    {
      title: "Convert date to AFIP format",
      description:
        "Use this to convert a normal date into the exact string format AFIP's WSFE/QR " +
        "fields require before building a request by hand. " +
        "Converts a \"YYYY-MM-DD\" date string into AFIP's \"YYYYMMDD\" format. Rejects " +
        "malformed input and impossible calendar dates (e.g. \"2024-02-30\") — check the " +
        "`valid` field; `afipDate` is null when invalid.",
      inputSchema: {
        date: z.string().describe("Date in \"YYYY-MM-DD\" format."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const result = toAfipDate(args.date);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    },
  );

  // ── Tool: build_afip_qr ────────────────────────────────────────────────────
  server.registerTool(
    "build_afip_qr",
    {
      title: "Build AFIP invoice QR URL",
      description:
        "Use this after `emit_invoice`/`emit_nota` returns a CAE, to generate the QR " +
        "code URL that AFIP RG 4291/2018 requires to appear on the printed/PDF invoice. " +
        "Builds the AFIP-compliant QR URL for an electronic invoice from its issued " +
        "fields (cuit, ptoVta, tipoCmp, nroComp, fecha, importe, CAE, etc.). Pure " +
        "construction — does not call AFIP or verify the CAE is real.",
      inputSchema: {
        cuit: z.string().describe("Business CUIT (11 digits, any format)."),
        ptoVta: z.number().int().positive().describe("Punto de venta (1–9999)."),
        tipoCmp: z.number().int().positive().describe("WSFE tipoComprobante code: 1=A, 6=B, 11=C (and note codes)."),
        nroComp: z.number().int().positive().describe("Sequential invoice number returned by WSFE."),
        fecha: z.string().describe("Invoice date in YYYY-MM-DD format."),
        importe: z.number().positive().describe("Total invoice amount in ARS."),
        moneda: z.string().default("PES").describe("ISO 4217 currency code — \"PES\" for ARS per AFIP spec."),
        ctz: z.number().positive().default(1).describe("Exchange rate (1 for ARS domestic invoices)."),
        tipoDocRec: z
          .number()
          .int()
          .describe("Recipient document type code: 80=CUIT, 86=CUIL, 96=DNI, 99=no identifica."),
        nroDocRec: z.number().int().nonnegative().describe("Recipient document number (0 for consumidor final)."),
        tipoCodAut: z.enum(["E", "A"]).default("E").describe("\"E\" = CAE (used by Velora), \"A\" = CAEA."),
        codAut: z.string().describe("14-digit CAE code returned by WSFE FECAESolicitar."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const url = buildAfipQrUrl(args);
      return { content: [{ type: "text" as const, text: JSON.stringify({ url }) }] };
    },
  );

  // ── Tool: consultar_comprobante ────────────────────────────────────────────
  server.registerTool(
    "consultar_comprobante",
    {
      title: "Build AFIP comprobante query",
      description:
        "IMPORTANT: this does NOT perform a live AFIP lookup — this deployment has no " +
        "AFIP querying webservice client configured. Use this only to validate/normalize " +
        "the inputs and preview the exact AFIP WSFE FECompConsultar request key a real " +
        "integration would send. " +
        "Validates cuit (via the same check-digit math as validate_cuit), ptoVta, " +
        "cbteTipo, and cbteNro, and returns the request descriptor. Check the `valid` " +
        "field and the `live: false` flag — `request` is null when validation fails.",
      inputSchema: {
        cuit: z.string().describe("Requesting business CUIT (11 digits, any format)."),
        ptoVta: z.number().int().positive().describe("Punto de venta of the comprobante being queried."),
        cbteTipo: z.number().int().positive().describe("WSFE tipoComprobante code of the comprobante being queried."),
        cbteNro: z.number().int().positive().describe("Sequential number of the comprobante being queried."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const result = buildComprobanteQuery(args);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    },
  );

  // ── Tool: consultar_padron ─────────────────────────────────────────────────
  server.registerTool(
    "consultar_padron",
    {
      title: "Build AFIP padrón query",
      description:
        "IMPORTANT: this does NOT perform a live AFIP lookup — this deployment has no " +
        "AFIP querying webservice client configured. Use this only to validate the CUIT " +
        "and preview the padrón (ws_sr_padron_a13) query descriptor a real integration " +
        "would send. " +
        "Check the `valid` field and the `live: false` flag.",
      inputSchema: {
        cuit: z.string().describe("CUIT to look up in the padrón (11 digits, any format)."),
      },
      // Spec ToolAnnotations: https://modelcontextprotocol.io/specification/2025-06-18/schema
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
    },
    (args) => {
      const result = buildPadronQuery(args);
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
    },
  );
}
