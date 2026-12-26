import fontkit from "@pdf-lib/fontkit";
import { describe, expect, it } from "vitest";
import { type ClePolice, FICHIERS_POLICES } from "./polices";
import { octetsDePolice } from "./polices-de-test";

// Longueur de chaque glyphe, lue dans la table loca (format court : positions divisées par deux).
function longueursDesGlyphes(octets: Uint8Array): number[] {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const tables = new Map<string, { debut: number; longueur: number }>();
  for (let i = 0; i < vue.getUint16(4); i += 1) {
    const entree = 12 + 16 * i;
    const nom = String.fromCharCode(...octets.subarray(entree, entree + 4));
    tables.set(nom, {
      debut: vue.getUint32(entree + 8),
      longueur: vue.getUint32(entree + 12),
    });
  }
  const head = tables.get("head");
  const loca = tables.get("loca");
  if (!head || !loca) throw new Error("Tables head ou loca absentes");
  const long = vue.getInt16(head.debut + 50) === 1;
  const pas = long ? 4 : 2;
  const positions = Array.from({ length: loca.longueur / pas }, (_, i) =>
    long
      ? vue.getUint32(loca.debut + i * pas)
      : vue.getUint16(loca.debut + i * pas) * 2,
  );
  return positions.slice(1).map((fin, i) => fin - (positions[i] ?? 0));
}

describe("les fichiers de polices", () => {
  // Le sous-ensemble que fontkit intègre au PDF divise les positions des glyphes par deux :
  // un seul glyphe de longueur impaire décale les suivants, et des lettres disparaissent
  // à l'impression alors que l'écran les montre.
  it.each(Object.keys(FICHIERS_POLICES) as ClePolice[])(
    "%s n'a que des glyphes de longueur paire",
    (cle) => {
      const octets = octetsDePolice(cle);
      expect(() => fontkit.create(octets)).not.toThrow();
      expect(longueursDesGlyphes(octets).filter((l) => l % 2 !== 0)).toEqual(
        [],
      );
    },
  );
});
