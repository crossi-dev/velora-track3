"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/consultar-comprobante.test.cjs

// Unit tests for src/lib/mcp/_lib/consultar-comprobante.ts — buildComprobanteQuery.
//
// This is a pure request-descriptor builder (no live AFIP call — see file header),
// so tests assert on the built FECompConsultar request shape and the honesty fields
// (valid, live, note), not on any network behaviour.

const assert = require("node:assert/strict");
const test = require("node:test");

const { buildComprobanteQuery } = require("../../src/lib/mcp/_lib/consultar-comprobante.ts");

function afipCheck(ten) {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ten[i]), 0);
  const rem = sum % 11;
  if (rem === 0) return 0;
  if (rem === 1) return 9;
  return 11 - rem;
}
function makeValidCuit(prefix, body) {
  const ten = `${prefix}${body}`;
  return `${ten}${afipCheck(ten)}`;
}

const VALID_CUIT = makeValidCuit("30", "12345678");

test("buildComprobanteQuery — valid input builds the FECompConsultar request key", () => {
  const r = buildComprobanteQuery({ cuit: VALID_CUIT, ptoVta: 3, cbteTipo: 6, cbteNro: 145 });
  assert.equal(r.valid, true, `expected valid; errors: ${JSON.stringify(r.errors)}`);
  assert.equal(r.live, false);
  assert.equal(r.service, "FECompConsultar");
  assert.deepEqual(r.request, {
    CuitRepresentada: VALID_CUIT,
    PuntoVenta: 3,
    CbteTipo: 6,
    CbteNro: 145,
  });
  assert.ok(/does NOT perform a live AFIP call/i.test(r.note), `got note: ${r.note}`);
});

test("buildComprobanteQuery — never throws and never returns isError-shaped output for a bad CUIT", () => {
  const r = buildComprobanteQuery({ cuit: "not-a-cuit", ptoVta: 3, cbteTipo: 6, cbteNro: 145 });
  assert.equal(r.valid, false);
  assert.equal(r.request, null);
  assert.ok(r.errors.some((e) => e.toLowerCase().includes("cuit")));
  // Still an honest "live: false" descriptor, not an error throw.
  assert.equal(r.live, false);
});

test("buildComprobanteQuery — rejects non-positive ptoVta", () => {
  const r = buildComprobanteQuery({ cuit: VALID_CUIT, ptoVta: 0, cbteTipo: 6, cbteNro: 145 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.includes("ptoVta")));
});

test("buildComprobanteQuery — rejects non-integer cbteTipo", () => {
  const r = buildComprobanteQuery({ cuit: VALID_CUIT, ptoVta: 3, cbteTipo: 6.5, cbteNro: 145 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.includes("cbteTipo")));
});

test("buildComprobanteQuery — rejects negative cbteNro", () => {
  const r = buildComprobanteQuery({ cuit: VALID_CUIT, ptoVta: 3, cbteTipo: 6, cbteNro: -1 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.includes("cbteNro")));
});
