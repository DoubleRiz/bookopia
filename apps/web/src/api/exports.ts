import {
  type DoublePageAControler,
  type EmplacementAControler,
  lireDocumentTexte,
  type PdfsDuLivre,
  themeSchema,
} from "@bookopia/shared";
import type { LivreLu } from "../export/charger";
import { supabase } from "../supabase";
import { ErreurBase, verifier } from "./client";
import { cheminOriginal, type PhotoDeLaReserve } from "./photos";

// Chemin du bucket exports : le premier dossier est le Créateur, c'est ce que vérifie la règle Storage.
// Les deux fichiers d'un export partagent sa clé : la purge des orphelins les reconnaît à elle.
export function cheminPdf(
  utilisateurId: string,
  projetId: string,
  cle: string,
  fichier: keyof PdfsDuLivre,
) {
  const suffixe = fichier === "couverture" ? "-couverture" : "";
  return `${utilisateurId}/${projetId}/${cle}${suffixe}.pdf`;
}

// Le livre à rendre, dans l'ordre du livre. L'énuméré role est déclaré dans cet ordre :
// trier par role puis position donne couverture, intérieures, 4e.
export async function lireLivreARendre(projetId: string): Promise<LivreLu> {
  const projet = verifier(
    await supabase
      .from("projet")
      .select("theme (palette, bordure_cadre, typographie)")
      .eq("id", projetId)
      .single(),
  );
  const doublesPages = verifier(
    await supabase
      .from("double_page")
      .select(
        `role,
        emplacement (
          x, y, largeur, hauteur, nature, cadrage_x, cadrage_y, cadrage_zoom,
          style_texte, contenu_texte,
          photo (id, cle_stockage, largeur_px, hauteur_px)
        )`,
      )
      .eq("projet_id", projetId)
      .order("role")
      .order("position")
      .order("indice", { referencedTable: "emplacement" }),
  );
  if (!projet) {
    throw new ErreurBase("introuvable", "Livre introuvable");
  }
  return {
    // Le thème est un JSON que la base ne valide pas : mal formé, il échoue ici,
    // plutôt que de donner un fond noir ou une police de substitution dans le PDF.
    theme: themeSchema.parse(projet.theme),
    doubles_pages: (doublesPages ?? []).map((doublePage) => ({
      role: doublePage.role,
      emplacements: doublePage.emplacement.map((emplacement) => ({
        ...emplacement,
        contenu_texte: lireDocumentTexte(emplacement.contenu_texte),
      })),
    })),
  };
}

// Le livre pour l'écran d'export : de quoi nommer le livre, signer son PDF et dire s'il est à jour.
// Un identifiant inconnu ou celui d'un autre : null, la RLS ne laisse rien voir.
export async function lireProjetPourExport(projetId: string) {
  const projet = verifier(
    await supabase
      .from("projet")
      .select(
        "id, titre, utilisateur_id, modifie_le, theme (palette, bordure_cadre, typographie)",
      )
      .eq("id", projetId)
      .maybeSingle(),
  );
  return projet && { ...projet, theme: themeSchema.parse(projet.theme) };
}

// Les doubles pages dans l'ordre du livre, avec les dimensions des photos posées :
// de quoi contrôler les cadres avant le rendu (controlerExport).
// Chaque photo porte aussi de quoi signer sa vignette, pour l'afficher à côté du cadre signalé.
export async function lireDoublesPagesAControler(projetId: string): Promise<
  (Omit<DoublePageAControler, "emplacements"> & {
    position: number | null;
    emplacements: (EmplacementAControler & {
      photo:
        | (NonNullable<EmplacementAControler["photo"]> &
            Pick<PhotoDeLaReserve, "id" | "cle_stockage" | "format_vignette">)
        | null;
    })[];
  })[]
> {
  const doublesPages = verifier(
    await supabase
      .from("double_page")
      .select(
        `id, role, position,
        emplacement (
          id, nature, x, y, largeur, hauteur,
          cadrage_x, cadrage_y, cadrage_zoom, style_texte, contenu_texte,
          photo (id, cle_stockage, format_vignette, largeur_px, hauteur_px)
        )`,
      )
      .eq("projet_id", projetId)
      .order("role")
      .order("position")
      .order("indice", { referencedTable: "emplacement" }),
  );
  return (doublesPages ?? []).map((doublePage) => ({
    id: doublePage.id,
    role: doublePage.role,
    position: doublePage.position,
    emplacements: doublePage.emplacement.map((emplacement) => ({
      ...emplacement,
      contenu_texte: lireDocumentTexte(emplacement.contenu_texte),
    })),
  }));
}

export async function telechargerOriginal(
  utilisateurId: string,
  projetId: string,
  cle: string,
): Promise<Uint8Array> {
  const { data, error } = await supabase.storage
    .from("photos")
    .download(cheminOriginal(utilisateurId, projetId, cle));
  if (error) {
    throw new ErreurBase("stockage", error.message);
  }
  return new Uint8Array(await data.arrayBuffer());
}

// Le bucket refuse un fichier trop lourd (50 Mo) : l'écran le dit autrement qu'une coupure.
export class ErreurPdfTropLourd extends Error {
  constructor() {
    super("Le PDF dépasse la taille autorisée");
    this.name = "ErreurPdfTropLourd";
  }
}

async function deposerPdf(chemin: string, pdf: Uint8Array) {
  const { error } = await supabase.storage
    .from("exports")
    .upload(chemin, pdf, { contentType: "application/pdf" });
  if (error) {
    if (error.message.includes("maximum allowed size")) {
      throw new ErreurPdfTropLourd();
    }
    throw new ErreurBase("stockage", error.message);
  }
}

export async function deposerPdfs(
  utilisateurId: string,
  projetId: string,
  cle: string,
  { interieur, couverture }: PdfsDuLivre,
) {
  const chemin = (fichier: keyof PdfsDuLivre) =>
    cheminPdf(utilisateurId, projetId, cle, fichier);
  await deposerPdf(chemin("interieur"), interieur);
  await deposerPdf(chemin("couverture"), couverture);
}

// Sans erreur levée : un échec laisse un fichier orphelin, ce que l'architecture accepte.
export async function supprimerPdfs(
  utilisateurId: string,
  projetId: string,
  cle: string,
) {
  await supabase.storage
    .from("exports")
    .remove([
      cheminPdf(utilisateurId, projetId, cle, "interieur"),
      cheminPdf(utilisateurId, projetId, cle, "couverture"),
    ]);
}

// Le dernier PDF réussi du livre, null s'il n'a jamais été exporté.
export async function lireExport(projetId: string) {
  return verifier(
    await supabase
      .from("export")
      .select("cle_stockage, cree_le")
      .eq("projet_id", projetId)
      .maybeSingle(),
  );
}

// Remplace la ligne : au plus un export par livre (unicité sur projet_id).
export async function enregistrerExport(projetId: string, cle: string) {
  verifier(
    await supabase
      .from("export")
      .upsert(
        { projet_id: projetId, cle_stockage: cle },
        { onConflict: "projet_id" },
      ),
  );
}

export type FichierPdf = {
  // « livre » : un export d'avant la séparation, un seul PDF en doubles pages.
  contenu: "livre" | keyof PdfsDuLivre;
  nom: string;
  url: string;
  taille: number | null;
};

// Les PDF d'un export, prêts à télécharger. Sans fichier de couverture, c'est un ancien export.
// Les adresses valent une heure, comme les vignettes. Le nom proposé reprend le titre du livre.
export async function lireFichiersPdf(
  utilisateurId: string,
  projet: { id: string; titre: string },
  cle: string,
): Promise<FichierPdf[]> {
  const { data, error } = await supabase.storage
    .from("exports")
    .list(`${utilisateurId}/${projet.id}`, { search: cle });
  // Sans la liste, un export récent passerait pour un ancien, sans sa couverture : on échoue.
  if (error) {
    throw new ErreurBase("stockage", error.message);
  }
  const signer = async (
    contenu: FichierPdf["contenu"],
    nom: string,
  ): Promise<FichierPdf> => {
    const chemin = cheminPdf(
      utilisateurId,
      projet.id,
      cle,
      contenu === "couverture" ? "couverture" : "interieur",
    );
    const signature = await supabase.storage
      .from("exports")
      .createSignedUrl(chemin, 3600);
    if (signature.error) {
      throw new ErreurBase("stockage", signature.error.message);
    }
    // Le nom du fichier est ajouté ici : l'option download de supabase-js l'encode deux fois,
    // et un accent arriverait illisible (« int%C3%A9rieur »). Il ne fait pas partie de la signature.
    const url = new URL(signature.data.signedUrl);
    url.searchParams.set("download", nom);
    const taille: unknown = data.find(({ name }) => chemin.endsWith(`/${name}`))
      ?.metadata?.size;
    return {
      contenu,
      nom,
      url: url.href,
      taille: typeof taille === "number" ? taille : null,
    };
  };
  const aUneCouverture = data.some(
    ({ name }) => name === `${cle}-couverture.pdf`,
  );
  return aUneCouverture
    ? Promise.all([
        signer("interieur", `${projet.titre} - intérieur.pdf`),
        signer("couverture", `${projet.titre} - couverture.pdf`),
      ])
    : [await signer("livre", `${projet.titre}.pdf`)];
}
