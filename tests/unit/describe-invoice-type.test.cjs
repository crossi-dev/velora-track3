"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/describe-invoice-type.test.cjs

// Unit tests for src/lib/mcp/_lib/describe-invoice-type.ts — describeInvoiceType.
//
// Loads through the same module-hooks stubbing pattern as arca-iva-split.test.cjs
// (describe-invoice-type.ts imports resolveInvoiceType/mapTipo/mapNoteTipo from
// arca-real/emit-invoice.ts, which pulls in prisma/wsaa/wsfe as transitive deps).

const assert = require("node:assert/strict");
const test = require("node:test");

const {
  clearMockModules,
  resetSourceModules,
  setMockModule,
} = require("../phase4/module-hooks.cjs");

function loadDescribeInvoiceType() {
  resetSourceModules();
  clearMockModules();

  setMockModule("@/lib/prisma", { prisma: {} });
  setMockModule("@/lib/cloud-logger", { cloudLog: () => {} });
  setMockModule("@/infrastructure/crypto/mp-token-cipher", { decrypt: (v) => v });
  setMockModule("./wsaa", { getTicket: async () => ({}), evictTicket: () => {} });
  setMockModule("./wsfe", { emitInvoice: async () => ({}) });

  const mod = require("../../src/lib/mcp/_lib/describe-invoice-type.ts");
  return mod.describeInvoiceType;
}

// ── Plain factura, no correction ────────────────────────────────────────────

test("describeInvoiceType — Factura A for a Responsable Inscripto (no correction)", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "A", condicionIva: "RI" });
  assert.equal(r.ok, true);
  assert.equal(r.correctedTipo, "A");
  assert.equal(r.wasCorrected, false);
  assert.equal(r.wsfeTipoComprobante, 1);
  assert.equal(r.kind, "factura");
});

test("describeInvoiceType — Factura B maps to WSFE code 6", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "B", condicionIva: "RI" });
  assert.equal(r.ok, true);
  assert.equal(r.correctedTipo, "B");
  assert.equal(r.wsfeTipoComprobante, 6);
});

test("describeInvoiceType — Factura C maps to WSFE code 11", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "C", condicionIva: "RI" });
  assert.equal(r.ok, true);
  assert.equal(r.correctedTipo, "C");
  assert.equal(r.wsfeTipoComprobante, 11);
});

// ── Monotributo correction ──────────────────────────────────────────────────

test("describeInvoiceType — Monotributista requesting A is corrected to C", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "A", condicionIva: "MT" });
  assert.equal(r.ok, true);
  assert.equal(r.requestedTipo, "A");
  assert.equal(r.correctedTipo, "C");
  assert.equal(r.wasCorrected, true);
  assert.equal(r.wsfeTipoComprobante, 11);
});

test("describeInvoiceType — Monotributista long-form condicionIva is also corrected", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "B", condicionIva: "Monotributista" });
  assert.equal(r.ok, true);
  assert.equal(r.correctedTipo, "C");
  assert.equal(r.wasCorrected, true);
});

// ── Nota kind ────────────────────────────────────────────────────────────────

test("describeInvoiceType — Nota de Crédito B maps to WSFE code 8", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "B", condicionIva: "RI", kind: "nota", noteKind: "credito" });
  assert.equal(r.ok, true);
  assert.equal(r.wsfeTipoComprobante, 8);
  assert.equal(r.noteKind, "credito");
  assert.ok(r.label.includes("Nota de Crédito"), `got label: ${r.label}`);
});

test("describeInvoiceType — Nota de Débito A maps to WSFE code 2", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "A", condicionIva: "RI", kind: "nota", noteKind: "debito" });
  assert.equal(r.ok, true);
  assert.equal(r.wsfeTipoComprobante, 2);
});

test("describeInvoiceType — Nota for a Monotributista is corrected to C note codes", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "A", condicionIva: "MT", kind: "nota", noteKind: "credito" });
  assert.equal(r.ok, true);
  assert.equal(r.correctedTipo, "C");
  assert.equal(r.wsfeTipoComprobante, 13); // NC C
});

// ── Validation ───────────────────────────────────────────────────────────────

test("describeInvoiceType — nota without noteKind returns ok:false", () => {
  const describeInvoiceType = loadDescribeInvoiceType();
  const r = describeInvoiceType({ tipo: "B", condicionIva: "RI", kind: "nota" });
  assert.equal(r.ok, false);
  assert.ok(r.error.includes("noteKind"));
});
