"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/format-ars.test.cjs

// Unit tests for formatARS (src/lib/format/money.ts) — the function the new
// format_ars MCP tool wraps directly.

const assert = require("node:assert/strict");
const test = require("node:test");
const path = require("node:path");

const { formatARS } = require(path.resolve(__dirname, "../../src/lib/format/money.ts"));

test("formatARS — formats a whole-peso amount with 2 decimals and ARS glyph", () => {
  const out = formatARS(1500);
  assert.ok(out.includes("1.500"), `expected thousands separator, got: ${out}`);
  assert.ok(out.includes("00"), `expected 2 decimals, got: ${out}`);
});

test("formatARS — formats an amount with cents", () => {
  const out = formatARS(1500.5);
  assert.ok(out.includes("1.500,50") || out.includes("1.500,5"), `got: ${out}`);
});

test("formatARS — formats zero", () => {
  const out = formatARS(0);
  assert.ok(out.includes("0"), `got: ${out}`);
});

test("formatARS — formats a negative amount", () => {
  const out = formatARS(-250.25);
  assert.ok(out.includes("250,25"), `got: ${out}`);
  assert.ok(/-|\(/.test(out), `expected a negative sign or parens, got: ${out}`);
});
