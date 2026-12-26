import { describe, expect, it } from "vitest";
import { numerosDePage } from "./numeros-page";

const photo = (x: number, y: number, largeur: number, hauteur: number) => ({
  nature: "photo" as const,
  x,
  y,
  largeur,
  hauteur,
});

const numeros = (...args: Parameters<typeof numerosDePage>) =>
  numerosDePage(...args).map(({ numero }) => numero);

describe("numerosDePage", () => {
  it("donne 2n à gauche et 2n + 1 à droite, alignés sur les marges", () => {
    expect(numerosDePage(3, [])).toEqual([
      { numero: 6, x: 12, y: 203, cote: "gauche" },
      { numero: 7, x: 408, y: 203, cote: "droite" },
    ]);
  });

  it("garde les numéros sous les photos de la zone utile", () => {
    // Gabarit « Trio ».
    expect(
      numeros(1, [photo(12, 12, 188, 186), photo(220, 110, 188, 88)]),
    ).toEqual([2, 3]);
  });

  it("ne numérote pas une page couverte par une photo", () => {
    expect(numeros(1, [photo(0, 0, 420, 210)])).toEqual([]);
    expect(numeros(1, [photo(0, 0, 200, 210)])).toEqual([3]);
    expect(numeros(1, [photo(220, 0, 200, 210)])).toEqual([2]);
  });

  it("garde les numéros sous une photo panoramique", () => {
    expect(numeros(1, [photo(0, 0, 420, 140)])).toEqual([2, 3]);
  });

  it("ignore les cadres texte", () => {
    expect(numeros(1, [{ ...photo(0, 0, 420, 210), nature: "texte" }])).toEqual(
      [2, 3],
    );
  });
});
