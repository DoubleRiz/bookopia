import { rendre } from "@bookopia/shared/rendu-pdf";
import {
  deposerPdfs,
  enregistrerExport,
  lireExport,
  lireLivreARendre,
  supprimerPdfs,
  telechargerOriginal,
} from "../api/exports";
import { octetsDePolice } from "../polices";
import { charger } from "./charger";
import type { DependancesExport } from "./exporter";

// Branche l'orchestrateur sur Supabase : exporter.ts reste testable sans réseau.
export function dependancesExport(projet: {
  id: string;
  utilisateur_id: string;
}): DependancesExport {
  return {
    lireCleExport: async () =>
      (await lireExport(projet.id))?.cle_stockage ?? null,
    charger: async (onAvancement) =>
      charger(
        await lireLivreARendre(projet.id),
        {
          photo: (photo) =>
            telechargerOriginal(
              projet.utilisateur_id,
              projet.id,
              photo.cle_stockage,
            ),
          police: octetsDePolice,
        },
        { onAvancement },
      ),
    rendre,
    nouvelleCle: () => crypto.randomUUID(),
    deposerPdfs: (cle, pdfs) =>
      deposerPdfs(projet.utilisateur_id, projet.id, cle, pdfs),
    enregistrerExport: (cle) => enregistrerExport(projet.id, cle),
    supprimerPdfs: (cle) =>
      supprimerPdfs(projet.utilisateur_id, projet.id, cle),
  };
}
