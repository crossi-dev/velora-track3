"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/cbu.test.cjs

// Unit tests for src/lib/cbu.ts — validateCbu.
//
// Fixture CBU "0070596700590001234561" was generated with the same weighted-sum
// algorithm implemented in cbu.ts (see the script used to derive it — not hand-typed),
// so both check digits are genuinely correct per the documented formula:
//   block1 = "0070596" + dv1(7)  → "00705967"
//   block2 = "0059000123456" + dv2(1) → "00590001234561"

const assert = require("node:assert/strict");
const test = require("node:test");

const { validateCbu } = require("../../src/lib/cbu.ts");

const VALID_CBU = "0070596700590001234561";

// ── Valid CBU ────────────────────────────────────────────────────────────────

test("validateCbu — real/plausible valid CBU passes both blocks", () => {
  const r = validateCbu(VALID_CBU);
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.bankCode, "007");
  assert.equal(r.branchCode, "0596");
  assert.equal(r.block1CheckDigit, "7");
  assert.equal(r.accountNumber, "0059000123456");
  assert.equal(r.block2CheckDigit, "1");
});

test("validateCbu — accepts input with hyphens/spaces", () => {
  const spaced = "0070 5967 0059 0001 2345 61";
  const r = validateCbu(spaced);
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.normalized, VALID_CBU);
});

// ── Corrupted block 1 check digit ───────────────────────────────────────────

test("validateCbu — corrupted block 1 check digit is rejected", () => {
  const bad = VALID_CBU.slice(0, 7) + "9" + VALID_CBU.slice(8); // flip DV1 (was 7)
  assert.notEqual(bad[7], VALID_CBU[7]);
  const r = validateCbu(bad);
  assert.equal(r.valid, false);
  assert.ok(r.error?.includes("bloque 1"), `expected block-1 error, got: ${r.error}`);
});

// ── Corrupted block 2 check digit ───────────────────────────────────────────

test("validateCbu — corrupted block 2 check digit is rejected", () => {
  const lastDigit = Number(VALID_CBU[21]);
  const badLast = ((lastDigit + 1) % 10).toString();
  const bad = VALID_CBU.slice(0, 21) + badLast;
  const r = validateCbu(bad);
  assert.equal(r.valid, false);
  assert.ok(r.error?.includes("bloque 2"), `expected block-2 error, got: ${r.error}`);
});

// ── Wrong length ─────────────────────────────────────────────────────────────

test("validateCbu — too short is rejected", () => {
  const r = validateCbu(VALID_CBU.slice(0, 20));
  assert.equal(r.valid, false);
  assert.ok(r.error?.includes("22"));
});

test("validateCbu — too long is rejected", () => {
  const r = validateCbu(VALID_CBU + "99");
  assert.equal(r.valid, false);
  assert.ok(r.error?.includes("22"));
});

// ── Non-digit characters (after stripping, becomes wrong length) ───────────

test("validateCbu — non-digit garbage collapses to invalid length", () => {
  const r = validateCbu("abcd-efgh-ijkl-mnop-qrst-uv");
  assert.equal(r.valid, false);
});

// ── Empty input ──────────────────────────────────────────────────────────────

test("validateCbu — empty string is rejected", () => {
  const r = validateCbu("");
  assert.equal(r.valid, false);
  assert.ok(r.error?.toLowerCase().includes("vacío"));
});
