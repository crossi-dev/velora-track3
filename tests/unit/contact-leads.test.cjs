"use strict";
// Run with: node --require ./tests/phase4/register.cjs --test tests/unit/contact-leads.test.cjs

// Unit tests for src/lib/mcp/_lib/contact-leads.ts — classifyLeads.

const assert = require("node:assert/strict");
const test = require("node:test");

const { classifyLeads } = require("../../src/lib/mcp/_lib/contact-leads.ts");

test("classifyLeads — contact with hasPurchased:false is a lead", () => {
  const r = classifyLeads([{ name: "Ana", hasPurchased: false }]);
  assert.equal(r.total, 1);
  assert.equal(r.leads[0].leadReason, "not_purchased");
});

test("classifyLeads — contact with no hasPurchased field at all is a lead (absent = not purchased)", () => {
  const r = classifyLeads([{ name: "Beto" }]);
  assert.equal(r.total, 1);
  assert.equal(r.leads[0].leadReason, "not_purchased");
});

test("classifyLeads — contact with hasPurchased:true and no lead tag is NOT a lead", () => {
  const r = classifyLeads([{ name: "Carla", hasPurchased: true }]);
  assert.equal(r.total, 0);
  assert.deepEqual(r.leads, []);
});

test("classifyLeads — hasPurchased:true but tagged 'lead' IS still a lead", () => {
  const r = classifyLeads([{ name: "Dario", hasPurchased: true, tags: ["lead"] }]);
  assert.equal(r.total, 1);
  assert.equal(r.leads[0].leadReason, "tagged");
});

test("classifyLeads — tag matching is case-insensitive", () => {
  const r = classifyLeads([{ name: "Eli", hasPurchased: true, tags: ["Prospect"] }]);
  assert.equal(r.total, 1);
});

test("classifyLeads — mixed list returns only qualifying contacts, preserves totalContacts", () => {
  const contacts = [
    { name: "Ana", hasPurchased: false },
    { name: "Carla", hasPurchased: true },
    { name: "Dario", hasPurchased: true, tags: ["lead"] },
  ];
  const r = classifyLeads(contacts);
  assert.equal(r.totalContacts, 3);
  assert.equal(r.total, 2);
  assert.deepEqual(
    r.leads.map((l) => l.name).sort(),
    ["Ana", "Dario"],
  );
});

// ── Filters ──────────────────────────────────────────────────────────────────

test("classifyLeads — requirePhone excludes leads without a phone", () => {
  const contacts = [
    { name: "NoPhone", hasPurchased: false },
    { name: "HasPhone", hasPurchased: false, phone: "1122334455" },
  ];
  const r = classifyLeads(contacts, { requirePhone: true });
  assert.equal(r.total, 1);
  assert.equal(r.leads[0].name, "HasPhone");
});

test("classifyLeads — requireEmail excludes leads without an email", () => {
  const contacts = [
    { name: "NoEmail", hasPurchased: false },
    { name: "HasEmail", hasPurchased: false, email: "a@b.com" },
  ];
  const r = classifyLeads(contacts, { requireEmail: true });
  assert.equal(r.total, 1);
  assert.equal(r.leads[0].name, "HasEmail");
});

test("classifyLeads — custom leadTags overrides the default lead/prospect set", () => {
  const contacts = [{ name: "Fede", hasPurchased: true, tags: ["vip"] }];
  const withDefault = classifyLeads(contacts);
  assert.equal(withDefault.total, 0, "vip tag should not count under the default rule");

  const withCustom = classifyLeads(contacts, { leadTags: ["vip"] });
  assert.equal(withCustom.total, 1);
});

// ── Empty input ──────────────────────────────────────────────────────────────

test("classifyLeads — empty contact list returns empty leads", () => {
  const r = classifyLeads([]);
  assert.equal(r.total, 0);
  assert.equal(r.totalContacts, 0);
  assert.deepEqual(r.leads, []);
});
