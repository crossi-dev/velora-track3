"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/afip-qr.test.cjs

// Unit tests for buildAfipQrUrl (src/app/api/agents/fiscal/jsonrpc/_lib/arca-real/afip-qr.ts)
// — the function the new build_afip_qr MCP tool wraps directly. No prior dedicated test
// existed for this pure function (only exercised indirectly via a wiring test).

const assert = require("node:assert/strict");
const test = require("node:test");

const { buildAfipQrUrl } = require(
  "../../src/app/api/agents/fiscal/jsonrpc/_lib/arca-real/afip-qr.ts",
);

const BASE_INPUT = {
  cuit: "20123456789",
  ptoVta: 3,
  tipoCmp: 6,
  nroComp: 145,
  fecha: "2026-08-12",
  importe: 1500.5,
  moneda: "PES",
  ctz: 1,
  tipoDocRec: 96,
  nroDocRec: 30123456,
  tipoCodAut: "E",
  codAut: "70123456789012",
};

test("buildAfipQrUrl — returns the AFIP QR base URL", () => {
  const url = buildAfipQrUrl(BASE_INPUT);
  assert.ok(url.startsWith("https://www.afip.gob.ar/fe/qr/?p="), `got: ${url}`);
});

test("buildAfipQrUrl — encodes a payload that round-trips to the original fields", () => {
  const url = buildAfipQrUrl(BASE_INPUT);
  const base64 = url.split("?p=")[1];
  const decoded = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));

  assert.equal(decoded.ver, 1);
  assert.equal(decoded.fecha, BASE_INPUT.fecha);
  assert.equal(decoded.cuit, Number(BASE_INPUT.cuit));
  assert.equal(decoded.ptoVta, BASE_INPUT.ptoVta);
  assert.equal(decoded.tipoCmp, BASE_INPUT.tipoCmp);
  assert.equal(decoded.nroComp, BASE_INPUT.nroComp);
  assert.equal(decoded.importe, BASE_INPUT.importe);
  assert.equal(decoded.moneda, BASE_INPUT.moneda);
  assert.equal(decoded.ctz, BASE_INPUT.ctz);
  assert.equal(decoded.tipoDocRec, BASE_INPUT.tipoDocRec);
  assert.equal(decoded.nroDocRec, BASE_INPUT.nroDocRec);
  assert.equal(decoded.tipoCodAut, BASE_INPUT.tipoCodAut);
  assert.equal(decoded.codAut, Number(BASE_INPUT.codAut));
});

test("buildAfipQrUrl — cuit and codAut are encoded as numbers, not strings", () => {
  const url = buildAfipQrUrl(BASE_INPUT);
  const base64 = url.split("?p=")[1];
  const decoded = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
  assert.equal(typeof decoded.cuit, "number");
  assert.equal(typeof decoded.codAut, "number");
});
