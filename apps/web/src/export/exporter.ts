import type { LivreARendre, PdfsDuLivre } from "@bookopia/shared";

export type DependancesExport = {
  // Clé des PDF actuels du livre, null s'il n'a jamais été exporté.
  lireCleExport: () => Promise<string | null>;
  charger: (
    onAvancement: (faits: number, total: number) => void,
  ) => Promise<LivreARendre>;
  rendre: (livre: LivreARendre) => Promise<PdfsDuLivre>;
  nouvelleCle: () => string;
  // Une clé pour les deux fichiers, intérieur et couverture.
  deposerPdfs: (cle: string, pdfs: PdfsDuLivre) => Promise<void>;
  enregistrerExport: (cle: string) => Promise<void>;
  supprimerPdfs: (cle: string) => Promise<void>;
};

export type Etape =
  | { nom: "telechargement"; faits: number; total: number }
  | { nom: "composition" }
  | { nom: "enregistrement" };

// L'export réussit en entier ou n'écrit rien. Les fichiers d'abord, la ligne ensuite :
// la ligne export désigne toujours des fichiers qui existent, et les anciens PDF restent
// disponibles jusqu'à ce que les nouveaux soient enregistrés. Renvoie la clé des nouveaux PDF.
export async function exporter(
  dependances: DependancesExport,
  { onEtape }: { onEtape?: (etape: Etape) => void } = {},
): Promise<string> {
  const ancienne = await dependances.lireCleExport();
  const livre = await dependances.charger((faits, total) =>
    onEtape?.({ nom: "telechargement", faits, total }),
  );

  onEtape?.({ nom: "composition" });
  const pdfs = await dependances.rendre(livre);

  onEtape?.({ nom: "enregistrement" });
  // Clé neuve à chaque export : rien n'est jamais écrasé, les anciens fichiers servent jusqu'au bout.
  const cle = dependances.nouvelleCle();
  try {
    await dependances.deposerPdfs(cle, pdfs);
    await dependances.enregistrerExport(cle);
  } catch (erreur) {
    await dependances.supprimerPdfs(cle).catch(() => undefined);
    throw erreur;
  }

  if (ancienne) {
    // Un échec laisse un fichier orphelin, ce que l'architecture accepte.
    await dependances.supprimerPdfs(ancienne).catch(() => undefined);
  }
  return cle;
}
