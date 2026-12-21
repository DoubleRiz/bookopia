import type { Tables } from "./base";

type GabaritCandidat = Pick<Tables<"gabarit">, "id" | "nom" | "role" | "actif">;
// gabarits_ids : les gabarits intérieurs que le modèle propose (table modele_gabarit).
type ModeleACopier = Pick<
  Tables<"modele_livre">,
  "nombre_doubles_pages_depart"
> & { gabarits_ids: string[] };

// Intérieures de départ, à la création du livre, quand il n'a pas encore de photo :
// les intérieurs que propose le modèle, à tour de rôle. Le moteur (composerLivre) prend le relais.
// Tri par nom pour que deux créations depuis le même modèle donnent le même livre.
// Liste vide si rien ne convient : creer_projet refusera, c'est la base qui tranche.
export function choisirGabaritsInterieurs(
  gabarits: GabaritCandidat[],
  modele: ModeleACopier,
): string[] {
  const candidats = gabarits
    .filter(
      (gabarit) =>
        gabarit.actif &&
        gabarit.role === "interieur" &&
        modele.gabarits_ids.includes(gabarit.id),
    )
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((gabarit) => gabarit.id);

  if (candidats.length === 0) {
    return [];
  }
  const nombre = modele.nombre_doubles_pages_depart;
  const tours = Math.ceil(nombre / candidats.length);
  return Array.from({ length: tours }, () => candidats)
    .flat()
    .slice(0, nombre);
}
