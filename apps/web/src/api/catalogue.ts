import { definitionGabaritSchema } from "@bookopia/shared";
import { supabase } from "../supabase";
import { verifier } from "./client";
import { lireTheme } from "./themes";

// Les modèles et les gabarits retirés du catalogue restent en base pour les livres qui les citent :
// seuls les actifs sont proposés.
export async function listerModeles() {
  const modeles = verifier(
    await requeteModeles(
      "id, nom, famille, nombre_doubles_pages_depart, theme(nom)",
    ),
  );
  return modeles ?? [];
}

// Les mêmes, avec de quoi dessiner leur aperçu : thème, couverture et 4e. Lecture à part :
// un thème ou un gabarit mal formé fait échouer l'aperçu, au parse, jamais la création.
export async function listerModelesAvecApercu() {
  const modeles = verifier(
    await requeteModeles(
      `id, nom, famille, nombre_doubles_pages_depart,
      theme (id, nom, palette, bordure_cadre, typographie),
      couverture:gabarit!modele_livre_gabarit_couverture_id_fkey (definition),
      quatrieme:gabarit!modele_livre_gabarit_quatrieme_id_fkey (definition)`,
    ),
  );
  return (modeles ?? []).map(({ theme, couverture, quatrieme, ...modele }) => ({
    ...modele,
    theme: lireTheme(theme),
    couverture: definitionGabaritSchema.parse(couverture.definition),
    quatrieme: definitionGabaritSchema.parse(quatrieme.definition),
  }));
}

// Pour la vitrine (E0) : le Visiteur lit les modèles, pas les thèmes (droits accordés à anon).
export async function listerModelesPublics() {
  const modeles = verifier(
    await requeteModeles("id, nom, famille, nombre_doubles_pages_depart"),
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
      .select("id, nom, role, famille, actif")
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
      .select("id, nom, role, famille, actif, definition")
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
