"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/consultar-padron.test.cjs

// Unit tests for src/lib/mcp/_lib/consultar-padron.ts — buildPadronQuery.

const assert = require("node:assert/strict");
const test = require("node:test");

const { buildPadronQuery } = require("../../src/lib/mcp/_lib/consultar-padron.ts");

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

const VALID_CUIT = makeValidCuit("20", "12345678");

test("buildPadronQuery — valid CUIT builds the padrón query descriptor", () => {
  const r = buildPadronQuery({ cuit: VALID_CUIT });
  assert.equal(r.valid, true, `expected valid; got: ${JSON.stringify(r)}`);
  assert.equal(r.live, false);
  assert.equal(r.service, "ws_sr_padron_a13");
  assert.equal(r.cuit.normalized, VALID_CUIT);
  assert.ok(/does NOT perform a live AFIP call/i.test(r.note), `got note: ${r.note}`);
});

test("buildPadronQuery — invalid CUIT still returns success shape with valid:false", () => {
  const r = buildPadronQuery({ cuit: "garbage" });
  assert.equal(r.valid, false);
  assert.equal(r.live, false);
  assert.equal(r.service, "ws_sr_padron_a13");
  assert.ok(r.cuit.error, "expected parseCuit error to be surfaced");
});

test("buildPadronQuery — accepts hyphenated CUIT format", () => {
  const formatted = `${VALID_CUIT.slice(0, 2)}-${VALID_CUIT.slice(2, 10)}-${VALID_CUIT.slice(10)}`;
  const r = buildPadronQuery({ cuit: formatted });
  assert.equal(r.valid, true, `expected valid; got: ${JSON.stringify(r)}`);
  assert.equal(r.cuit.normalized, VALID_CUIT);
});
