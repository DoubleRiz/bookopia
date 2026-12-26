import { beforeEach, describe, expect, it, vi } from "vitest";

// Faux Storage : le vrai exige des variables d'environnement et un serveur.
const stockage = {
  upload: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
  createSignedUrl: vi.fn(),
};
vi.mock("../supabase", () => ({
  supabase: { storage: { from: () => stockage } },
}));

const { deposerPdfs, lireFichiersPdf, supprimerPdfs } =
  await import("./exports");

const INTERIEUR = "u1/p1/cle.pdf";
const COUVERTURE = "u1/p1/cle-couverture.pdf";
const LIVRE = { id: "p1", titre: "Été à Rome" };

beforeEach(() => {
  vi.resetAllMocks();
  stockage.upload.mockResolvedValue({ error: null });
  stockage.remove.mockResolvedValue({ error: null });
  stockage.createSignedUrl.mockImplementation((chemin: string) =>
    Promise.resolve({
      data: { signedUrl: `http://stockage/${chemin}?token=jeton` },
      error: null,
    }),
  );
});

describe("les deux fichiers d'un export", () => {
  const pdfs = {
    interieur: new Uint8Array([1]),
    couverture: new Uint8Array([2]),
  };

  it("se déposent sous la même clé", async () => {
    await deposerPdfs("u1", "p1", "cle", pdfs);
    expect(
      stockage.upload.mock.calls.map(([chemin, octets]) => [chemin, octets]),
    ).toEqual([
      [INTERIEUR, pdfs.interieur],
      [COUVERTURE, pdfs.couverture],
    ]);
  });

  it("échouent ensemble si la couverture est refusée", async () => {
    stockage.upload
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "panne" } });
    await expect(deposerPdfs("u1", "p1", "cle", pdfs)).rejects.toThrow("panne");
  });

  it("se suppriment ensemble", async () => {
    await supprimerPdfs("u1", "p1", "cle");
    expect(stockage.remove).toHaveBeenCalledWith([INTERIEUR, COUVERTURE]);
  });
});

describe("lireFichiersPdf", () => {
  const fichier = (name: string, size: number) => ({
    name,
    metadata: { size },
  });

  it("rend l'intérieur et la couverture, au nom du livre", async () => {
    stockage.list.mockResolvedValue({
      data: [fichier("cle-couverture.pdf", 20), fichier("cle.pdf", 10)],
      error: null,
    });
    const fichiers = await lireFichiersPdf("u1", LIVRE, "cle");
    expect(
      fichiers.map(({ contenu, taille, url }) => ({
        contenu,
        taille,
        chemin: new URL(url).pathname,
        nom: new URL(url).searchParams.get("download"),
      })),
    ).toEqual([
      {
        contenu: "interieur",
        taille: 10,
        chemin: `/${INTERIEUR}`,
        nom: "Été à Rome - intérieur.pdf",
      },
      {
        contenu: "couverture",
        taille: 20,
        chemin: `/${COUVERTURE}`,
        nom: "Été à Rome - couverture.pdf",
      },
    ]);
  });

  it("reconnaît un ancien export, sans fichier de couverture", async () => {
    stockage.list.mockResolvedValue({
      data: [fichier("cle.pdf", 10)],
      error: null,
    });
    const fichiers = await lireFichiersPdf("u1", LIVRE, "cle");
    expect(fichiers.map(({ contenu, nom }) => [contenu, nom])).toEqual([
      ["livre", "Été à Rome.pdf"],
    ]);
  });

  it("échoue si la liste est illisible, plutôt que de cacher la couverture", async () => {
    stockage.list.mockResolvedValue({
      data: null,
      error: { message: "panne" },
    });
    await expect(lireFichiersPdf("u1", LIVRE, "cle")).rejects.toThrow("panne");
  });
});
