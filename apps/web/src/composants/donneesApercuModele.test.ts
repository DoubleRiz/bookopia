import type { DefinitionGabarit } from "@bookopia/shared";
import { describe, expect, it } from "vitest";
import { doublesPagesDApercu, type PhotoExemple } from "./donneesApercuModele";

const COUVERTURE: DefinitionGabarit = [
  { indice: 0, nature: "photo", x: 210, y: 0, largeur: 210, hauteur: 150 },
  {
    indice: 1,
    nature: "texte",
    style: "titre_page",
    x: 225,
    y: 160,
    largeur: 180,
    hauteur: 24,
  },
];

const QUATRIEME: DefinitionGabarit = [
  {
    indice: 0,
    nature: "texte",
    style: "legende",
    x: 15,
    y: 135,
    largeur: 180,
    hauteur: 50,
  },
];

const DUO: DefinitionGabarit = [
  { indice: 0, nature: "photo", x: 12, y: 34.5, largeur: 188, hauteur: 141 },
  { indice: 1, nature: "photo", x: 220, y: 34.5, largeur: 188, hauteur: 141 },
];

const PANORAMIQUE: DefinitionGabarit = [
  { indice: 0, nature: "photo", x: 0, y: 0, largeur: 420, hauteur: 140 },
];

function gabarit(
  id: string,
  nom: string,
  famille: string,
  definition: DefinitionGabarit,
) {
  return {
    id,
    nom,
    role: "interieur" as const,
    famille,
    actif: true,
    definition,
  };
}

const GABARITS = [
  gabarit("duo", "Duo", "rythme", DUO),
  gabarit("pano", "Panoramique", "rythme", PANORAMIQUE),
  gabarit("autre", "Autre famille", "genereux", PANORAMIQUE),
];

const MODELE = {
  id: "m1",
  famille: "rythme",
  nombre_doubles_pages_depart: 3,
  couverture: COUVERTURE,
  quatrieme: QUATRIEME,
};

const PAYSAGE: PhotoExemple = {
  id: "paysage",
  url: "p.webp",
  largeur_px: 400,
  hauteur_px: 300,
};
const PANO: PhotoExemple = {
  id: "pano",
  url: "q.webp",
  largeur_px: 300,
  hauteur_px: 100,
};
const PORTRAIT: PhotoExemple = {
  id: "portrait",
  url: "r.webp",
  largeur_px: 100,
  hauteur_px: 150,
};

describe("doublesPagesDApercu", () => {
  it("donne couverture, les intérieures de départ du modèle, puis la 4e", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, [PAYSAGE]);
    expect(livre.map((d) => [d.role, d.position])).toEqual([
      ["couverture", null],
      ["interieur", 1],
      ["interieur", 2],
      ["interieur", 3],
      ["quatrieme", null],
    ]);
    // Intérieures de la famille du modèle, à tour de rôle, triées par nom : Duo, Panoramique, Duo.
    expect(livre.slice(1, 4).map((d) => d.emplacement.length)).toEqual([
      2, 1, 2,
    ]);
  });

  it("remplit chaque cadre photo, centré et sans zoom", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, [PAYSAGE, PANO]);
    const cadresPhoto = livre
      .flatMap((d) => d.emplacement)
      .filter((e) => e.nature === "photo");
    expect(cadresPhoto.every((e) => e.photo_id !== null)).toBe(true);
    expect(cadresPhoto[0]).toMatchObject({
      cadrage_x: 0.5,
      cadrage_y: 0.5,
      cadrage_zoom: 1,
    });
  });

  it("choisit la photo aux proportions du cadre", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, [
      PORTRAIT,
      PANO,
      PAYSAGE,
    ]);
    const panoramique = livre[2]?.emplacement[0];
    expect(panoramique?.photo_id).toBe("pano");
  });

  it("varie les photos plutôt que répéter la meilleure", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, [PAYSAGE, PORTRAIT]);
    const duo = livre[1]?.emplacement.map((e) => e.photo_id);
    expect(new Set(duo).size).toBe(2);
  });

  it("écrit un texte d'exemple dans chaque cadre texte", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, [PAYSAGE]);
    const titre = livre[0]?.emplacement[1];
    expect(titre?.contenu_texte?.blocs[0]).toEqual({
      type: "paragraphe",
      segments: [{ texte: "Été 2026" }],
    });
    expect(livre.at(-1)?.emplacement[0]?.contenu_texte).not.toBeNull();
  });

  it("dessine le livre vide sans photo d'exemple", () => {
    const livre = doublesPagesDApercu(MODELE, GABARITS, []);
    const emplacements = livre.flatMap((d) => d.emplacement);
    expect(emplacements.every((e) => e.photo_id === null)).toBe(true);
    expect(emplacements.every((e) => e.contenu_texte === null)).toBe(true);
  });
});
