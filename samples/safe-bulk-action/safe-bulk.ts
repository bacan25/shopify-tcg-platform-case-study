/**
 * Search → dry-run → confirm for destructive bulk actions.
 *
 * The dry-run computes every change without writing anything and returns a
 * fingerprint of that plan. On confirm, the plan is recomputed from the
 * current state of the catalog: if the fingerprint no longer matches (a price
 * changed, a product was deleted, a new one matched the query), nothing is
 * written and the caller has to preview again.
 *
 * Original sample written for this repository to illustrate a pattern used in
 * a private production codebase. It contains no code from that codebase.
 */
import { createHash } from "node:crypto";

export interface Product {
  id: string;
  title: string;
  price: number;
  tags: string[];
}

export type Change =
  | { kind: "price_percent"; percent: number }
  | { kind: "add_tag"; tag: string };

export interface PlannedChange {
  id: string;
  field: "price" | "tags";
  before: number | string[];
  after: number | string[];
}

export interface Plan {
  changes: PlannedChange[];
  fingerprint: string;
}

export class StalePlanError extends Error {
  constructor() {
    super("The catalog changed since the preview. Run the dry-run again before confirming.");
    this.name = "StalePlanError";
  }
}

/** JSON with sorted keys, so the same plan always hashes the same way. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

export function fingerprint(changes: PlannedChange[]): string {
  const ordered = [...changes].sort((a, b) => a.id.localeCompare(b.id) || a.field.localeCompare(b.field));
  return createHash("sha256").update(canonical(ordered)).digest("hex");
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function planFor(product: Product, change: Change): PlannedChange | null {
  if (change.kind === "price_percent") {
    const after = roundMoney(product.price * (1 + change.percent / 100));
    return after === product.price ? null : { id: product.id, field: "price", before: product.price, after };
  }
  if (product.tags.includes(change.tag)) return null;
  return { id: product.id, field: "tags", before: [...product.tags], after: [...product.tags, change.tag] };
}

/** Step 2: compute every change, write nothing. */
export function dryRun(matches: readonly Product[], change: Change): Plan {
  const changes = matches.map((p) => planFor(p, change)).filter((c): c is PlannedChange => c !== null);
  return { changes, fingerprint: fingerprint(changes) };
}

/**
 * Step 3: recompute the plan from the current catalog and only write if it is
 * identical to what the user previewed. Returns how many changes were written.
 */
export async function confirm(
  previewed: Pick<Plan, "fingerprint">,
  currentMatches: readonly Product[],
  change: Change,
  write: (c: PlannedChange) => Promise<void>,
): Promise<number> {
  const fresh = dryRun(currentMatches, change);
  if (fresh.fingerprint !== previewed.fingerprint) throw new StalePlanError();
  for (const c of fresh.changes) await write(c);
  return fresh.changes.length;
}
