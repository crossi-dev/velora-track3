"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/cuil.test.cjs

// Unit tests for src/lib/cuil.ts — validateCuil.
//
// Covers:
//   1. A valid person CUIL (prefix 20/23/24/27) passes.
//   2. A syntactically-valid company CUIT (prefix 30/33/34, correct check digit) is
//      REJECTED specifically because of the entity-type rule, not the checksum.
//   3. A bad check digit is rejected (checksum path, independent of entity-type rule).

const assert = require("node:assert/strict");
const test = require("node:test");

const { validateCuil } = require("../../src/lib/cuil.ts");

// ── Helper: compute the real AFIP check digit for a 10-digit prefix ────────────

function afipCheck(ten) {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ten[i]), 0);
  const rem = sum % 11;
  if (rem === 0) return 0;
  if (rem === 1) return 9;
  return 11 - rem;
}

function makeValid(prefix, body) {
  const ten = `${prefix}${body}`;
  const check = afipCheck(ten);
  return `${ten}${check}`;
}

// ── 1. Valid person CUIL passes ─────────────────────────────────────────────────

test("validateCuil — valid person CUIL (prefix 20) passes", () => {
  const raw = makeValid("20", "12345678");
  const r = validateCuil(raw);
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.isLegalEntity, false);
  assert.equal(r.personType, "fisica_masculina");
});

test("validateCuil — valid person CUIL (prefix 27) passes", () => {
  const raw = makeValid("27", "87654321");
  const r = validateCuil(raw);
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.isLegalEntity, false);
});

// ── 2. Syntactically-valid company CUIT is REJECTED by the entity-type rule ───

test("validateCuil — syntactically-valid company CUIT (prefix 30) is rejected as not a CUIL", () => {
  const raw = makeValid("30", "12345678");
  // Sanity: this number IS mathematically valid as a CUIT — checksum is not the issue.
  const { parseCuit } = require("../../src/lib/cuit.ts");
  const cuitCheck = parseCuit(raw);
  assert.equal(cuitCheck.valid, true, "fixture must have a correct check digit");

  const r = validateCuil(raw);
  assert.equal(r.valid, false);
  assert.equal(r.isLegalEntity, true);
  assert.ok(
    /jur[íi]dica|empresa|company/i.test(r.error ?? ""),
    `error should explain the entity-type rejection, got: ${r.error}`,
  );
});

test("validateCuil — syntactically-valid company CUIT (prefix 33) is rejected as not a CUIL", () => {
  const raw = makeValid("33", "11111118");
  const r = validateCuil(raw);
  assert.equal(r.valid, false);
  assert.equal(r.isLegalEntity, true);
});

test("validateCuil — syntactically-valid company CUIT (prefix 34) is rejected as not a CUIL", () => {
  const raw = makeValid("34", "22222226");
  const r = validateCuil(raw);
  assert.equal(r.valid, false);
  assert.equal(r.isLegalEntity, true);
});

// ── 3. Bad check digit is rejected (checksum path) ──────────────────────────────

test("validateCuil — bad check digit on a person prefix is rejected by checksum, not entity rule", () => {
  const raw = makeValid("20", "12345678");
  const lastDigit = Number(raw[10]);
  const badLast = ((lastDigit + 1) % 10).toString();
  const bad = raw.slice(0, 10) + badLast;

  const r = validateCuil(bad);
  assert.equal(r.valid, false);
  assert.equal(r.isLegalEntity, false, "person prefix must not trigger the entity-type rule");
  assert.ok(r.error?.toLowerCase().includes("verificador"), `expected checksum error, got: ${r.error}`);
});
