"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/to-afip-date.test.cjs

// Unit tests for src/lib/mcp/_lib/to-afip-date.ts — toAfipDate.

const assert = require("node:assert/strict");
const test = require("node:test");

const { toAfipDate } = require("../../src/lib/mcp/_lib/to-afip-date.ts");

test("toAfipDate — converts a valid date to YYYYMMDD", () => {
  const r = toAfipDate("2026-08-12");
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.afipDate, "20260812");
});

test("toAfipDate — converts a leap-day date correctly", () => {
  const r = toAfipDate("2024-02-29");
  assert.equal(r.valid, true, `expected valid; got error: ${r.error}`);
  assert.equal(r.afipDate, "20240229");
});

test("toAfipDate — rejects a non-existent leap day (2023 not a leap year)", () => {
  const r = toAfipDate("2023-02-29");
  assert.equal(r.valid, false);
  assert.equal(r.afipDate, null);
});

test("toAfipDate — rejects a nonexistent day-of-month (Feb 30)", () => {
  const r = toAfipDate("2024-02-30");
  assert.equal(r.valid, false);
  assert.equal(r.afipDate, null);
});

test("toAfipDate — rejects an out-of-range month", () => {
  const r = toAfipDate("2024-13-01");
  assert.equal(r.valid, false);
});

test("toAfipDate — rejects malformed input (wrong separators)", () => {
  const r = toAfipDate("12/08/2026");
  assert.equal(r.valid, false);
  assert.ok(r.error?.includes("YYYY-MM-DD"));
});

test("toAfipDate — rejects already-AFIP-formatted input (no dashes)", () => {
  const r = toAfipDate("20260812");
  assert.equal(r.valid, false);
});

test("toAfipDate — rejects empty string", () => {
  const r = toAfipDate("");
  assert.equal(r.valid, false);
});
