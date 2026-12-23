import {
  choisirGabaritsInterieurs,
  coutDuCadre,
  type DefinitionGabarit,
  documentDepuisTexte,
  PENALITE_REPETITION,
  type StyleTexte,
  type Tables,
} from "@bookopia/shared";
import type {
  DoublePageDuLivre,
  EmplacementDuLivre,
} from "../api/doublesPages";
import type { PhotoAffichee } from "./DoublePage";

// L'aperçu d'un modèle : le livre que donnerait ce modèle, ses cadres remplis de photos et de
// textes d'exemple. Un dessin seulement : rien n'est lu ni écrit en base, les identifiants
// sont inventés.

export type PhotoExemple = PhotoAffichee & { id: string; url: string };

type ModeleAApercevoir = Pick<
  Tables<"modele_livre">,
  "id" | "nombre_doubles_pages_depart"
> & {
  gabarits_ids: string[];
  couverture: DefinitionGabarit;
  quatrieme: DefinitionGabarit;
};

type GabaritInterieur = Pick<
  Tables<"gabarit">,
  "id" | "nom" | "role" | "actif"
> & { definition: DefinitionGabarit };

// Des textes de livre de vacances, pris à tour de rôle dans chaque style.
const TEXTES: Record<StyleTexte, string[]> = {
  titre_page: ["Été 2026", "Nos vacances", "Venise", "Retour à la maison"],
  titre: ["Premiers jours", "Au bord de l'eau", "Le grand jour", "En chemin"],
  legende: [
    "Venise, Rome et Paris",
    "Un après-midi en gondole",
    "Sept bougies, un seul souffle",
    "Le chat boude",
    "Déjà le chef",
  ],
};

// Le cadrage d'une photo qu'on vient de poser : centrée, sans zoom (comme composer_livre).
const CADRAGE_NEUTRE = { cadrage_x: 0.5, cadrage_y: 0.5, cadrage_zoom: 1 };

// Remplit les cadres photo de proche en proche : pour chaque cadre, la photo qui y perd le moins
// d'image, pénalisée à chaque reprise pour que le livre varie. Même coût que le moteur de gabarits.
class Remplisseur {
  private reprises = new Map<string, number>();
  private rangs: Record<StyleTexte, number> = {
    titre_page: 0,
    titre: 0,
    legende: 0,
  };

  // Sans photo d'exemple, le livre est dessiné vide : cadres photo et texte en attente.
  constructor(private photos: PhotoExemple[]) {}

  photoPour(cadre: { largeur: number; hauteur: number }): PhotoExemple | null {
    let meilleure: PhotoExemple | null = null;
    let meilleurCout = Number.POSITIVE_INFINITY;
    for (const photo of this.photos) {
      const cout =
        coutDuCadre(
          { largeur_px: photo.largeur_px, hauteur_px: photo.hauteur_px },
          cadre,
        ) +
        PENALITE_REPETITION * (this.reprises.get(photo.id) ?? 0);
      if (cout < meilleurCout) {
        meilleure = photo;
        meilleurCout = cout;
      }
    }
    if (meilleure) {
      this.reprises.set(
        meilleure.id,
        (this.reprises.get(meilleure.id) ?? 0) + 1,
      );
    }
    return meilleure;
  }

  textePour(style: StyleTexte): string {
    if (this.photos.length === 0) return "";
    const textes = TEXTES[style];
    const texte = textes[this.rangs[style] % textes.length] ?? "";
    this.rangs[style] += 1;
    return texte;
  }
}

function doublePageRemplie(
  role: DoublePageDuLivre["role"],
  position: number | null,
  definition: DefinitionGabarit,
  remplisseur: Remplisseur,
  cle: string,
): DoublePageDuLivre {
  return {
    id: cle,
    role,
    position,
    gabarit_origine_id: null,
    emplacement: definition.map(({ style, ...cadre }): EmplacementDuLivre => {
      const base = {
        ...cadre,
        id: `${cle}-${cadre.indice}`,
        style_texte: style ?? null,
        photo_id: null,
        cadrage_x: null,
        cadrage_y: null,
        cadrage_zoom: null,
        contenu_texte: null,
      };
      if (cadre.nature === "photo") {
        const photo = remplisseur.photoPour(cadre);
        return photo
          ? { ...base, ...CADRAGE_NEUTRE, photo_id: photo.id }
          : base;
      }
      return style
        ? {
            ...base,
            contenu_texte: documentDepuisTexte(remplisseur.textePour(style)),
          }
        : base;
    }),
  };
}

// Couverture, intérieures de départ (celles que creer_projet recevra), 4e : l'ordre du livre.
export function doublesPagesDApercu(
  modele: ModeleAApercevoir,
  gabarits: GabaritInterieur[],
  photos: PhotoExemple[],
): DoublePageDuLivre[] {
  const remplisseur = new Remplisseur(photos);
  const definitions = new Map(
    gabarits.map((gabarit) => [gabarit.id, gabarit.definition]),
  );
  const cle = (suffixe: string) => `apercu-${modele.id}-${suffixe}`;
  // Remplies dans l'ordre du livre : la couverture a le premier choix des photos.
  const couverture = doublePageRemplie(
    "couverture",
    null,
    modele.couverture,
    remplisseur,
    cle("couverture"),
  );
  const interieures = choisirGabaritsInterieurs(gabarits, modele).flatMap(
    (id, rang) => {
      const definition = definitions.get(id);
      return definition
        ? [
            doublePageRemplie(
              "interieur",
              rang + 1,
              definition,
              remplisseur,
              cle(`${rang + 1}`),
            ),
          ]
        : [];
    },
  );
  return [
    couverture,
    ...interieures,
    doublePageRemplie(
      "quatrieme",
      null,
      modele.quatrieme,
      remplisseur,
      cle("quatrieme"),
    ),
  ];
}

// Les photos d'exemple, par identifiant, comme DoublePage les attend.
export function photosParId(
  photos: PhotoExemple[],
): Map<string, PhotoAffichee> {
  return new Map(photos.map((photo) => [photo.id, photo]));
}
