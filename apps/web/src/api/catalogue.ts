import { definitionGabaritSchema } from "@bookopia/shared";
import { supabase } from "../supabase";
import { verifier } from "./client";
import { lireTheme } from "./themes";

// Les modèles et les gabarits retirés du catalogue restent en base pour les livres qui les citent :
// seuls les actifs sont proposés. gabarits_ids : les gabarits du modèle (couverture, 4e, intérieurs).
export async function listerModeles() {
  const modeles = verifier(
    await requeteModeles(
      "id, nom, nombre_doubles_pages_depart, theme(nom), modele_gabarit (gabarit_id)",
    ),
  );
  return (modeles ?? []).map(({ modele_gabarit, ...modele }) => ({
    ...modele,
    gabarits_ids: modele_gabarit.map((lien) => lien.gabarit_id),
  }));
}

// Les mêmes, avec de quoi dessiner leur aperçu : thème, couverture et 4e. Lecture à part :
// un thème ou un gabarit mal formé fait échouer l'aperçu, au parse, jamais la création.
// Couverture et 4e sont les gabarits actifs du modèle qui ont ce rôle, comme pour creer_projet ;
// un modèle qui n'en a pas échoue de même, au parse.
export async function listerModelesAvecApercu() {
  const modeles = verifier(
    await requeteModeles(
      `id, nom, nombre_doubles_pages_depart,
      theme (id, nom, palette, bordure_cadre, typographie),
      modele_gabarit (gabarit (id, role, definition, actif))`,
    ),
  );
  return (modeles ?? []).map(({ theme, modele_gabarit, ...modele }) => {
    const gabarits = modele_gabarit.map((lien) => lien.gabarit);
    const definitionDu = (role: "couverture" | "quatrieme") =>
      definitionGabaritSchema.parse(
        gabarits.find((gabarit) => gabarit.actif && gabarit.role === role)
          ?.definition,
      );
    return {
      ...modele,
      gabarits_ids: gabarits.map((gabarit) => gabarit.id),
      theme: lireTheme(theme),
      couverture: definitionDu("couverture"),
      quatrieme: definitionDu("quatrieme"),
    };
  });
}

// Pour la vitrine (E0) : le Visiteur lit les modèles, pas les thèmes ni leurs gabarits
// (droits accordés à anon).
export async function listerModelesPublics() {
  const modeles = verifier(
    await requeteModeles("id, nom, nombre_doubles_pages_depart"),
  );
  return modeles ?? [];
}

// Le filtre et l'ordre communs aux deux lectures du catalogue de modèles.
// Les livres les plus fournis d'abord : le Livre vierge, pour partir de rien, ferme la liste.
function requeteModeles<Colonnes extends string>(colonnes: Colonnes) {
  return supabase
    .from("modele_livre")
    .select(colonnes)
    .eq("actif", true)
    .order("nombre_doubles_pages_depart", { ascending: false })
    .order("nom");
}

export async function listerGabaritsInterieurs() {
  const gabarits = verifier(
    await supabase
      .from("gabarit")
      .select("id, nom, role, actif")
      .eq("actif", true)
      .eq("role", "interieur"),
  );
  return gabarits ?? [];
}

// Les intérieurs actifs avec leur dessin, pour l'aperçu des modèles.
export async function listerGabaritsAApercevoir() {
  const gabarits = verifier(
    await supabase
      .from("gabarit")
      .select("id, nom, role, actif, definition")
      .eq("actif", true)
      .eq("role", "interieur"),
  );
  return (gabarits ?? []).map((gabarit) => ({
    ...gabarit,
    definition: definitionGabaritSchema.parse(gabarit.definition),
  }));
}

export type ModeleDuCatalogue = Awaited<
  ReturnType<typeof listerModeles>
>[number];
