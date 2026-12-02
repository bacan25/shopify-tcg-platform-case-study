/**
 * Rarity normalizer for trading-card data.
 *
 * Different sources spell the same rarity differently ("Quarter Century
 * Secret Rare", "QCSR", "25th Secret"). Matching prices across sources only
 * works once every spelling maps to one canonical key. Unknown spellings
 * return null on purpose: a missed match is visible and fixable, a wrong
 * match silently prices a card with another card's price.
 *
 * Original sample written for this repository to illustrate a pattern used in
 * a private production codebase. It contains no code from that codebase.
 */

const ALIASES: Record<string, string[]> = {
  "common": ["common", "c"],
  "rare": ["rare", "r"],
  "super-rare": ["super rare", "sr"],
  "ultra-rare": ["ultra rare", "ur"],
  "secret-rare": ["secret rare", "secret", "scr"],
  "prismatic-secret-rare": ["prismatic secret rare", "prismatic secret", "pscr"],
  "quarter-century-secret-rare": ["quarter century secret rare", "quarter century secret", "25th secret rare", "25th secret", "qcsr", "qcscr"],
  "starlight-rare": ["starlight rare", "starlight", "slr", "str"],
  "ghost-rare": ["ghost rare", "ghost", "gr"],
  "collectors-rare": ["collectors rare", "collector s rare", "cr"],
};

/** Lowercase, drop accents and punctuation, collapse whitespace. */
export function clean(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const LOOKUP = new Map<string, string>();
for (const [key, spellings] of Object.entries(ALIASES)) {
  for (const s of spellings) LOOKUP.set(clean(s), key);
}

export function normalizeRarity(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return LOOKUP.get(clean(raw)) ?? null;
}

/** True when two sources describe the same rarity. Unknown never matches. */
export function sameRarity(a: string, b: string): boolean {
  const ka = normalizeRarity(a);
  return ka !== null && ka === normalizeRarity(b);
}
