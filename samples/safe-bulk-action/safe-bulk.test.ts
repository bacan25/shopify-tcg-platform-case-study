import { test } from "node:test";
import assert from "node:assert/strict";
import { confirm, dryRun, fingerprint, StalePlanError, type Product } from "./safe-bulk.ts";

const catalog = (): Product[] => [
  { id: "p1", title: "Card A", price: 10, tags: ["secret-rare"] },
  { id: "p2", title: "Card B", price: 25.5, tags: [] },
];

test("dry-run computes changes without touching the products", () => {
  const products = catalog();
  const plan = dryRun(products, { kind: "price_percent", percent: 10 });
  assert.equal(plan.changes.length, 2);
  assert.deepEqual(plan.changes[0], { id: "p1", field: "price", before: 10, after: 11 });
  assert.equal(products[0].price, 10);
});

test("no-op changes are left out of the plan", () => {
  const plan = dryRun(catalog(), { kind: "add_tag", tag: "secret-rare" });
  assert.deepEqual(plan.changes.map((c) => c.id), ["p2"]);
});

test("the fingerprint does not depend on result order", () => {
  const a = dryRun(catalog(), { kind: "price_percent", percent: -5 });
  const b = dryRun([...catalog()].reverse(), { kind: "price_percent", percent: -5 });
  assert.equal(a.fingerprint, b.fingerprint);
  assert.equal(fingerprint(a.changes), a.fingerprint);
});

test("confirm writes the previewed changes when nothing changed", async () => {
  const change = { kind: "price_percent", percent: 10 } as const;
  const preview = dryRun(catalog(), change);
  const written: string[] = [];
  const count = await confirm(preview, catalog(), change, async (c) => { written.push(c.id); });
  assert.equal(count, 2);
  assert.deepEqual(written, ["p1", "p2"]);
});

test("confirm refuses and writes nothing if the catalog changed after the preview", async () => {
  const change = { kind: "price_percent", percent: 10 } as const;
  const preview = dryRun(catalog(), change);
  const moved = catalog();
  moved[1].price = 30; // someone edited a price between preview and confirm
  const written: string[] = [];
  await assert.rejects(confirm(preview, moved, change, async (c) => { written.push(c.id); }), StalePlanError);
  assert.equal(written.length, 0);
});

test("confirm refuses if a new product started matching the query", async () => {
  const change = { kind: "add_tag", tag: "sale" } as const;
  const preview = dryRun(catalog(), change);
  const grown = [...catalog(), { id: "p3", title: "Card C", price: 4, tags: [] }];
  await assert.rejects(confirm(preview, grown, change, async () => {}), StalePlanError);
});
