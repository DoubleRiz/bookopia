import {
  HAUTEUR_DOUBLE_PAGE_MM,
  LARGEUR_DOUBLE_PAGE_MM,
  type Rectangle,
} from "./cadrage";
import { clePolice, type ClePolice } from "./polices";
import { MM_PAR_POINT, type Theme } from "./typographie";

export const TAILLE_NUMERO_MM = 8 * MM_PAR_POINT;

// Alignés sur la marge extérieure des photos (12 mm). Les photos de la zone utile descendent
// jusqu'à 198 mm : le numéro tient dessous, à 7 mm de la coupe.
const MARGE_MM = 12;
const LIGNE_DE_BASE_MM = 203;
// Place réservée au numéro : trois chiffres au plus large, de la hauteur des chiffres à la ligne de base.
const PLACE = { largeur: 8, haut: 200, bas: LIGNE_DE_BASE_MM };

export type NumeroDePage = {
  numero: number;
  // Point d'ancrage, dans le repère de la double page : le début du texte à gauche, sa fin à droite.
  x: number;
  y: number;
  cote: "gauche" | "droite";
};

// Les numéros à dessiner sur l'intérieure de rang n : 2n à gauche, 2n + 1 à droite.
// Un cadre photo, même vide, qui couvre la place du numéro le supprime ; la page compte quand même.
// Un cadre texte ne peut pas la couvrir : placer_cadre_texte le tient à 12 mm du bas.
// L'écran et le PDF appellent tous les deux cette fonction.
export function numerosDePage(
  rang: number,
  emplacements: (Rectangle & { nature: "photo" | "texte" })[],
): NumeroDePage[] {
  const numeros: NumeroDePage[] = [
    { numero: 2 * rang, x: MARGE_MM, y: LIGNE_DE_BASE_MM, cote: "gauche" },
    {
      numero: 2 * rang + 1,
      x: LARGEUR_DOUBLE_PAGE_MM - MARGE_MM,
      y: LIGNE_DE_BASE_MM,
      cote: "droite",
    },
  ];
  return numeros.filter(({ x, cote }) => {
    const debut = cote === "gauche" ? x : x - PLACE.largeur;
    return !emplacements.some(
      (cadre) =>
        cadre.nature === "photo" &&
        cadre.x < debut + PLACE.largeur &&
        cadre.x + cadre.largeur > debut &&
        cadre.y < PLACE.bas &&
        Math.min(cadre.y + cadre.hauteur, HAUTEUR_DOUBLE_PAGE_MM) > PLACE.haut,
    );
  });
}

// Les numéros s'écrivent dans la police de légende du thème.
export function policeDesNumeros(theme: Theme): ClePolice {
  const cle = clePolice(theme.typographie.legende);
  // Déjà refusé par themeSchema : ce cas ne survient qu'avec un thème construit à la main.
  if (!cle) throw new Error("Police de légende inconnue");
  return cle;
}
