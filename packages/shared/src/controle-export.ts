import { dpiEffectif, niveauResolution, PLI_MM } from "./cadrage";
import type { RoleDoublePage, StyleTexte } from "./gabarit";
import { type DocumentTexte, estVide } from "./texte-riche";

export type EmplacementAControler = {
  id: string;
  nature: "photo" | "texte";
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  cadrage_x: number | null;
  cadrage_y: number | null;
  cadrage_zoom: number | null;
  photo: { largeur_px: number; hauteur_px: number } | null;
  style_texte: StyleTexte | null;
  contenu_texte: DocumentTexte | null;
};

export type DoublePageAControler = {
  id: string;
  role: RoleDoublePage;
  emplacements: EmplacementAControler[];
};

export type ControleExport = {
  faibles: { double_page_id: string; emplacement_id: string; dpi: number }[];
  vides: { double_page_id: string; emplacement_id: string }[];
  // Les textes placés, même en partie, sur la moitié de la couverture ou de la 4e
  // que la couverture à plat ne montre pas.
  hors_couverture: { double_page_id: string; emplacement_id: string }[];
};

// La première est la page droite de sa double page, la 4e la page gauche de la sienne.
function sortDeLaCouverture(
  role: RoleDoublePage,
  { x, largeur }: EmplacementAControler,
): boolean {
  if (role === "couverture") return x < PLI_MM;
  if (role === "quatrieme") return x + largeur > PLI_MM;
  return false;
}

// Ce que le Créateur doit savoir avant de lancer le rendu : les cadres photo sous 150 DPI
// et ceux restés vides (RG-20). Rien de tout cela ne bloque l'export (RG-16).
// Un cadre texte vide ne compte pas : un texte absent est un choix valable. Un texte écrit
// n'est signalé que s'il sort de la couverture imprimée, et jamais si le thème le masque :
// il n'est alors dessiné nulle part.
// Les listes suivent l'ordre reçu, c'est-à-dire celui du livre.
export function controlerExport(
  doublesPages: DoublePageAControler[],
  stylesMasques: StyleTexte[],
): ControleExport {
  const resultat: ControleExport = {
    faibles: [],
    vides: [],
    hors_couverture: [],
  };
  for (const doublePage of doublesPages) {
    for (const emplacement of doublePage.emplacements) {
      if (emplacement.nature !== "photo") {
        if (
          emplacement.style_texte &&
          !stylesMasques.includes(emplacement.style_texte) &&
          !estVide(emplacement.contenu_texte) &&
          sortDeLaCouverture(doublePage.role, emplacement)
        ) {
          resultat.hors_couverture.push({
            double_page_id: doublePage.id,
            emplacement_id: emplacement.id,
          });
        }
        continue;
      }
      const { photo } = emplacement;
      if (!photo) {
        resultat.vides.push({
          double_page_id: doublePage.id,
          emplacement_id: emplacement.id,
        });
        continue;
      }
      // Une photo posée a toujours un cadrage (contrainte de la base) : le neutre n'est qu'un filet.
      const dpi = dpiEffectif(
        {
          x: emplacement.x,
          y: emplacement.y,
          largeur: emplacement.largeur,
          hauteur: emplacement.hauteur,
          cadrage_x: emplacement.cadrage_x ?? 0.5,
          cadrage_y: emplacement.cadrage_y ?? 0.5,
          cadrage_zoom: emplacement.cadrage_zoom ?? 1,
        },
        photo,
      );
      if (niveauResolution(dpi) === "faible") {
        resultat.faibles.push({
          double_page_id: doublePage.id,
          emplacement_id: emplacement.id,
          dpi,
        });
      }
    }
  }
  return resultat;
}
