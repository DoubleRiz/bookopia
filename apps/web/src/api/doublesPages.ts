import {
  definitionGabaritSchema,
  type DocumentTexte,
  type DoublePageComposee,
  type GabaritAComposer,
  lireDocumentTexte,
} from "@bookopia/shared";
import { supabase } from "../supabase";
import { ErreurBase, verifier } from "./client";

// Les doubles pages du livre, dans l'ordre du livre. L'énuméré role est déclaré dans cet ordre :
// trier par role puis position donne couverture, intérieures, 4e.
async function lireDoublesPages(projetId: string) {
  const doublesPages = verifier(
    await supabase
      .from("double_page")
      .select(
        `id, role, position, gabarit_origine_id,
        emplacement (
          id, indice, nature, style_texte, x, y, largeur, hauteur,
          photo_id, cadrage_x, cadrage_y, cadrage_zoom, contenu_texte
        )`,
      )
      .eq("projet_id", projetId)
      .order("role")
      .order("position")
      .order("indice", { referencedTable: "emplacement" }),
  );
  return doublesPages ?? [];
}

type DoublePageLue = Awaited<ReturnType<typeof lireDoublesPages>>[number];

// Le texte d'un cadre est un document JSON que la base valide en structure seulement :
// Zod le relit ici, et un document mal formé échoue au chargement.
export type EmplacementDuLivre = Omit<
  DoublePageLue["emplacement"][number],
  "contenu_texte"
> & { contenu_texte: DocumentTexte | null };

export type DoublePageDuLivre = Omit<DoublePageLue, "emplacement"> & {
  emplacement: EmplacementDuLivre[];
};

export async function listerDoublesPages(
  projetId: string,
): Promise<DoublePageDuLivre[]> {
  return (await lireDoublesPages(projetId)).map((doublePage) => ({
    ...doublePage,
    emplacement: doublePage.emplacement.map((emplacement) => ({
      ...emplacement,
      contenu_texte: lireDocumentTexte(emplacement.contenu_texte),
    })),
  }));
}

// Les gabarits que le moteur peut choisir : intérieurs actifs que propose le modèle d'origine.
// Un gabarit mal formé échoue ici, au parse, avant toute écriture.
// Liste vide si le livre n'existe plus ou n'a plus de modèle : composer_livre refusera,
// c'est la base qui tranche.
export async function listerGabaritsDuLivre(
  projetId: string,
): Promise<GabaritAComposer[]> {
  const [ids, tous] = await Promise.all([
    gabaritsDuModele(projetId),
    lireGabaritsInterieurs(),
  ]);
  return tous.filter((gabarit) => ids.has(gabarit.id));
}

// Pour l'éditeur, une seule lecture du catalogue intérieur actif, tous modèles confondus :
// `tous` sert au choix manuel d'un gabarit, `duLivre` (ceux du modèle) à l'ajout.
export async function listerGabaritsDeLEditeur(projetId: string): Promise<{
  duLivre: GabaritAComposer[];
  tous: GabaritAComposer[];
}> {
  const [ids, tous] = await Promise.all([
    gabaritsDuModele(projetId),
    lireGabaritsInterieurs(),
  ]);
  return {
    duLivre: tous.filter((gabarit) => ids.has(gabarit.id)),
    tous,
  };
}

// Les gabarits que propose le modèle d'origine du livre (table modele_gabarit).
// Ensemble vide si le livre n'existe plus ou n'a plus de modèle.
async function gabaritsDuModele(projetId: string): Promise<Set<string>> {
  const projet = verifier(
    await supabase
      .from("projet")
      .select("modele_livre (modele_gabarit (gabarit_id))")
      .eq("id", projetId)
      .maybeSingle(),
  );
  return new Set(
    (projet?.modele_livre?.modele_gabarit ?? []).map((lien) => lien.gabarit_id),
  );
}

async function lireGabaritsInterieurs(): Promise<GabaritAComposer[]> {
  const gabarits = verifier(
    await supabase
      .from("gabarit")
      .select("id, nom, definition")
      .eq("actif", true)
      .eq("role", "interieur"),
  );
  return (gabarits ?? []).map((gabarit) => ({
    id: gabarit.id,
    nom: gabarit.nom,
    definition: definitionGabaritSchema.parse(gabarit.definition),
  }));
}

// Remplace les intérieures du livre par la composition du moteur. Renvoie leur nombre.
export async function enregistrerComposition(
  projetId: string,
  doublesPages: DoublePageComposee[],
): Promise<number> {
  const creees = verifier(
    await supabase.rpc("composer_livre", {
      p_projet_id: projetId,
      p_doubles_pages: doublesPages,
    }),
  );
  return creees ?? 0;
}

// Place un cadre texte : position et taille passent par la fonction SQL, qui revérifie les marges
// de sécurité, la taille minimale et les chevauchements.
export async function placerCadreTexte(
  emplacement: EmplacementDuLivre,
): Promise<void> {
  verifier(
    await supabase.rpc("placer_cadre_texte", {
      p_emplacement_id: emplacement.id,
      p_x: emplacement.x,
      p_y: emplacement.y,
      p_largeur: emplacement.largeur,
      p_hauteur: emplacement.hauteur,
    }),
  );
}

const geometrieDiffere = (a: EmplacementDuLivre, b: EmplacementDuLivre) =>
  a.x !== b.x ||
  a.y !== b.y ||
  a.largeur !== b.largeur ||
  a.hauteur !== b.hauteur;

// Écrit un emplacement tel que l'éditeur l'affiche : la photo, le cadrage, le texte, puis la
// géométrie d'un cadre texte si elle a changé depuis `avant`. La RLS et les contraintes de la table
// sont les seules gardiennes : photo d'un autre livre, cadrage hors bornes, texte invalide.
// Aucune ligne modifiée : l'emplacement n'existe plus.
export async function ecrireEmplacement(
  emplacement: EmplacementDuLivre,
  avant?: EmplacementDuLivre,
): Promise<void> {
  if (
    avant &&
    emplacement.nature === "texte" &&
    geometrieDiffere(emplacement, avant)
  ) {
    await placerCadreTexte(emplacement);
  }
  const modifie = verifier(
    await supabase
      .from("emplacement")
      .update({
        photo_id: emplacement.photo_id,
        cadrage_x: emplacement.cadrage_x,
        cadrage_y: emplacement.cadrage_y,
        cadrage_zoom: emplacement.cadrage_zoom,
        contenu_texte: emplacement.contenu_texte,
      })
      .eq("id", emplacement.id)
      .select("id")
      .maybeSingle(),
  );
  if (!modifie) {
    throw new ErreurBase("introuvable", "Emplacement disparu");
  }
}

// Les fonctions de structure tiennent les rangs 1..N sous le verrou du projet.
// Celles qui créent une double page renvoient son identifiant ; jamais null quand elles réussissent.
function identifiantCree(id: string | null): string {
  if (!id) {
    throw new ErreurBase("introuvable", "Aucune double page créée");
  }
  return id;
}

export async function insererDoublePage(
  projetId: string,
  gabaritId: string,
  position: number,
): Promise<string> {
  return identifiantCree(
    verifier(
      await supabase.rpc("inserer_double_page", {
        p_projet_id: projetId,
        p_gabarit_id: gabaritId,
        p_position: position,
      }),
    ),
  );
}

export async function deplacerDoublePage(
  doublePageId: string,
  position: number,
): Promise<void> {
  verifier(
    await supabase.rpc("deplacer_double_page", {
      p_double_page_id: doublePageId,
      p_position: position,
    }),
  );
}

export async function dupliquerDoublePage(
  doublePageId: string,
): Promise<string> {
  return identifiantCree(
    verifier(
      await supabase.rpc("dupliquer_double_page", {
        p_double_page_id: doublePageId,
      }),
    ),
  );
}

export async function supprimerDoublePage(doublePageId: string): Promise<void> {
  verifier(
    await supabase.rpc("supprimer_double_page", {
      p_double_page_id: doublePageId,
    }),
  );
}

// Les cadres sont recréés vides : l'éditeur a prévenu avant d'appeler.
export async function changerGabarit(
  doublePageId: string,
  gabaritId: string,
): Promise<void> {
  verifier(
    await supabase.rpc("changer_gabarit", {
      p_double_page_id: doublePageId,
      p_gabarit_id: gabaritId,
    }),
  );
}
