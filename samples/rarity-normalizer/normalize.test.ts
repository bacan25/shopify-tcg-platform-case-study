import { test } from "node:test";
import assert from "node:assert/strict";
import { clean, normalizeRarity, sameRarity } from "./normalize.ts";

test("three spellings of the same rarity map to one key", () => {
  for (const s of ["Quarter Century Secret Rare", "QCSR", "25th Secret"]) {
    assert.equal(normalizeRarity(s), "quarter-century-secret-rare");
  }
});

test("case, punctuation, accents and extra spaces are ignored", () => {
  assert.equal(clean("  Collector's   Rare! "), "collector s rare");
  assert.equal(normalizeRarity("STARLIGHT-RARE"), "starlight-rare");
  assert.equal(normalizeRarity("Súper Rare"), "super-rare");
});

test("similar names stay distinct", () => {
  assert.equal(normalizeRarity("Secret Rare"), "secret-rare");
  assert.equal(normalizeRarity("Prismatic Secret Rare"), "prismatic-secret-rare");
  assert.equal(sameRarity("Secret Rare", "Prismatic Secret Rare"), false);
});

test("unknown spellings return null and never match", () => {
  assert.equal(normalizeRarity("Mystery Foil"), null);
  assert.equal(normalizeRarity(""), null);
  assert.equal(sameRarity("Mystery Foil", "Mystery Foil"), false);
});

test("matching across sources", () => {
  assert.equal(sameRarity("QCSR", "Quarter Century Secret Rare"), true);
  assert.equal(sameRarity("SLR", "Ultra Rare"), false);
});
