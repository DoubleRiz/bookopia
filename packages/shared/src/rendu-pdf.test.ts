import { documentDepuisTexte } from "./texte-riche";
import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  type PDFPage,
  PDFRawStream,
} from "pdf-lib";
import { describe, expect, it } from "vitest";
import { octetsDePolice } from "./polices-de-test";
import {
  type EmplacementARendre,
  type LivreARendre,
  rendre as rendreLivre,
} from "./rendu-pdf";
import type { Theme } from "./typographie";

// La plupart des tests regardent l'intérieur.
const rendre = async (livre: LivreARendre) =>
  (await rendreLivre(livre)).interieur;

// En-tête JPEG minimal : pdf-lib n'en lit que les dimensions, sans décoder l'image.
// Pas de fichier binaire dans le dépôt, et un octet de remplissage par photo pour les distinguer.
function jpeg(largeur: number, hauteur: number, marque: number): Uint8Array {
  return new Uint8Array([
    0xff,
    0xd8, // SOI
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08, // SOF0, longueur 17, 8 bits
    hauteur >> 8,
    hauteur & 0xff,
    largeur >> 8,
    largeur & 0xff,
    0x03,
    0x01,
    0x22,
    0x00,
    0x02,
    0x11,
    0x01,
    0x03,
    0x11,
    0x01,
    0xff,
    0xfe,
    0x00,
    0x03,
    marque, // COM
    0xff,
    0xd9, // EOI
  ]);
}

const MM = 72 / 25.4;

const POLICES = {
  "eb-garamond-500": octetsDePolice("eb-garamond-500"),
  "eb-garamond-400-italique": octetsDePolice("eb-garamond-400-italique"),
};

const photo = (marque: number) => ({
  octets: jpeg(3000, 2000, marque),
  largeur_px: 3000,
  hauteur_px: 2000,
});

const centre = { cadrage_x: 0.5, cadrage_y: 0.5, cadrage_zoom: 1 };
const sansTexte = { style_texte: null, contenu_texte: null };

const CLASSIQUE: Theme = {
  palette: { fond: "#FAF7F2", texte: "#3E3856" },
  bordure_cadre: null,
  typographie: {
    titre: {
      police: "EB Garamond",
      graisse: 500,
      italique: false,
      taille_pt: 18,
    },
    legende: {
      police: "EB Garamond",
      graisse: 400,
      italique: true,
      taille_pt: 10,
    },
    alignement: "centre",
    ancrage: "haut",
    styles_masques: [],
  },
};

// Le gabarit « Trio », trois photos.
function livreDeTroisPhotos(): LivreARendre {
  return {
    theme: CLASSIQUE,
    polices: POLICES,
    doubles_pages: [
      {
        role: "interieur",
        emplacements: [
          {
            x: 12,
            y: 12,
            largeur: 188,
            hauteur: 186,
            nature: "photo",
            photo: photo(1),
            ...centre,
            ...sansTexte,
          },
          {
            x: 220,
            y: 12,
            largeur: 188,
            hauteur: 88,
            nature: "photo",
            photo: photo(2),
            ...centre,
            ...sansTexte,
          },
          {
            x: 220,
            y: 110,
            largeur: 188,
            hauteur: 88,
            nature: "photo",
            photo: photo(3),
            ...centre,
            ...sansTexte,
          },
        ],
      },
    ],
  };
}

function boite(page: PDFPage, nom: "Media" | "Bleed" | "Trim") {
  const { x, y, width, height } =
    nom === "Media"
      ? page.getMediaBox()
      : nom === "Bleed"
        ? page.getBleedBox()
        : page.getTrimBox();
  return [x, y, width, height].map((valeur) => Math.round(valeur / MM));
}

async function imagesDu(pdf: Uint8Array): Promise<Uint8Array[]> {
  const document = await PDFDocument.load(pdf);
  return document.context
    .enumerateIndirectObjects()
    .map(([, objet]) => objet)
    .filter(
      (objet): objet is PDFRawStream =>
        objet instanceof PDFRawStream &&
        objet.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"),
    )
    .map((flux) => flux.contents);
}

// Les opérateurs de chaque page, décompressés : Tj dessine une ligne de texte, S un trait,
// Do une image.
async function operateursParPage(pdf: Uint8Array): Promise<string[]> {
  const document = await PDFDocument.load(pdf);
  return document.getPages().map((page) => {
    const contenus = page.node.get(PDFName.of("Contents"));
    const references =
      contenus instanceof PDFArray ? contenus.asArray() : [contenus];
    return references
      .map((reference) => document.context.lookup(reference))
      .filter((flux): flux is PDFRawStream => flux instanceof PDFRawStream)
      .map((flux) =>
        new TextDecoder("latin1").decode(decodePDFRawStream(flux).decode()),
      )
      .join("\n");
  });
}

const operateursDe = async (pdf: Uint8Array) =>
  (await operateursParPage(pdf)).join("\n");

const compter = (operateurs: string, operateur: string) =>
  operateurs
    .split("\n")
    .filter((ligne) => ligne === operateur || ligne.endsWith(` ${operateur}`))
    .length;

const parPage = async (pdf: Uint8Array, operateur: string) =>
  (await operateursParPage(pdf)).map((page) => compter(page, operateur));

// Où tombent les choses sur chaque page du PDF, en millimètres depuis son bord gauche :
// les découpes (début et fin), les images et les textes (abscisse de départ).
const enMm = (points: string | undefined) =>
  Math.round((Number(points) / MM) * 10) / 10;

async function abscissesParPage(pdf: Uint8Array) {
  return (await operateursParPage(pdf)).map((page) => ({
    decoupes: [...page.matchAll(/^(\S+) \S+ (\S+) \S+ re$/gm)].map(
      ([, x, largeur]) => [enMm(x), enMm(x) + enMm(largeur)],
    ),
    images: [
      ...page.matchAll(
        /^1 0 0 1 (\S+) \S+ cm\n(?:.* cm\n)*?(?:\S+) 0 0 \S+ 0 0 cm\n(?:.* cm\n)*\S+ Do$/gm,
      ),
    ].map(([, x]) => enMm(x)),
    textes: [...page.matchAll(/^1 0 0 1 (\S+) \S+ Tm$/gm)].map(([, x]) =>
      enMm(x),
    ),
  }));
}

const pleine = (x: number, largeur: number): EmplacementARendre => ({
  x,
  y: 0,
  largeur,
  hauteur: 210,
  nature: "photo",
  photo: photo(9),
  ...centre,
  ...sansTexte,
});

describe("rendre", () => {
  it("donne deux pages par intérieure, entre deux pages blanches", async () => {
    const livre = livreDeTroisPhotos();
    livre.doubles_pages.push({ role: "interieur", emplacements: [] });
    // Trio : une photo à gauche, deux à droite. La double page suivante est vide.
    expect(await parPage(await rendre(livre), "Do")).toEqual([
      0, 1, 2, 0, 0, 0,
    ]);
  });

  it("pose le format fini d'une page et le fond perdu, en millimètres", async () => {
    const document = await PDFDocument.load(await rendre(livreDeTroisPhotos()));
    for (const page of document.getPages()) {
      expect(boite(page, "Media")).toEqual([0, 0, 216, 216]);
      expect(boite(page, "Bleed")).toEqual([0, 0, 216, 216]);
      expect(boite(page, "Trim")).toEqual([3, 3, 210, 210]);
    }
  });

  it("dessine sur ses deux pages une photo qui traverse le pli, intégrée une fois", async () => {
    const livre = livreDeTroisPhotos();
    livre.doubles_pages = [
      { role: "interieur", emplacements: [pleine(0, 420)] },
    ];
    const pdf = await rendre(livre);
    expect(await parPage(pdf, "Do")).toEqual([0, 1, 1, 0]);
    expect(await imagesDu(pdf)).toHaveLength(1);
    // La même image, décalée d'une page : chacune montre sa moitié, et 3 mm de l'autre au pli.
    const [, gauche, droite] = await abscissesParPage(pdf);
    expect(gauche?.images).toEqual([0]);
    expect(droite?.images).toEqual([-210]);
    expect(gauche?.decoupes[0]).toEqual([0, 216]);
    expect(droite?.decoupes[0]).toEqual([0, 216]);
  });

  it("numérote les pages, sauf sous une photo et sur les pages blanches", async () => {
    const livre = livreDeTroisPhotos();
    livre.doubles_pages.push({
      role: "interieur",
      emplacements: [pleine(0, 200)],
    });
    expect(await parPage(await rendre(livre), "Tj")).toEqual([
      0, 1, 1, 0, 1, 0,
    ]);
    // À 12 mm du bord extérieur, plus 3 mm de fond perdu ; à droite, le chiffre finit à 201 mm.
    const [, gauche, droite] = await abscissesParPage(await rendre(livre));
    expect(gauche?.textes).toEqual([15]);
    expect(droite?.textes[0]).toBeGreaterThan(198);
    expect(droite?.textes[0]).toBeLessThan(201);
  });

  it("met la 4e à gauche et la première à droite de la couverture à plat", async () => {
    const livre = livreDeTroisPhotos();
    livre.doubles_pages.unshift({
      role: "couverture",
      // La seconde est sur la moitié non imprimée.
      emplacements: [pleine(210, 210), pleine(0, 200)],
    });
    livre.doubles_pages.push({
      role: "quatrieme",
      emplacements: [pleine(0, 210)],
    });
    const { interieur, couverture } = await rendreLivre(livre);
    const document = await PDFDocument.load(couverture);
    expect(document.getPageCount()).toBe(1);
    const page = document.getPage(0);
    expect(boite(page, "Media")).toEqual([0, 0, 426, 216]);
    expect(boite(page, "Trim")).toEqual([3, 3, 420, 210]);
    expect(await parPage(couverture, "Do")).toEqual([2]);
    expect(await parPage(couverture, "Tj")).toEqual([0]);
    // La 4e s'arrête au pli, la première y commence. L'image de 324 mm est centrée sur chacune.
    const [aPlat] = await abscissesParPage(couverture);
    expect(aPlat?.decoupes).toEqual([
      [213, 426],
      [213, 426],
      [0, 213],
      [0, 213],
    ]);
    expect(aPlat?.images).toEqual([157.5, -55.5]);
    // L'intérieur ne contient que ses propres pages.
    expect(await parPage(interieur, "Do")).toEqual([0, 1, 2, 0]);
  });

  it("intègre chaque JPEG tel quel, sans le réencoder", async () => {
    const livre = livreDeTroisPhotos();
    const images = await imagesDu(await rendre(livre));
    const attendues = livre.doubles_pages[0]?.emplacements.map(
      (emplacement) => emplacement.photo?.octets,
    );
    expect(images).toHaveLength(3);
    expect(images).toEqual(expect.arrayContaining(attendues ?? []));
  });

  it("n'intègre qu'une fois une photo posée deux fois", async () => {
    const commune = photo(7);
    const livre = livreDeTroisPhotos();
    for (const emplacement of livre.doubles_pages[0]?.emplacements ?? []) {
      emplacement.photo = commune;
    }
    expect(await imagesDu(await rendre(livre))).toHaveLength(1);
  });

  it("rend un emplacement photo vide et ne dessine pas un emplacement texte vide", async () => {
    const livre: LivreARendre = {
      theme: CLASSIQUE,
      polices: POLICES,
      doubles_pages: [
        {
          role: "interieur",
          emplacements: [
            {
              x: 0,
              y: 0,
              largeur: 420,
              hauteur: 140,
              nature: "photo",
              photo: null,
              ...centre,
              ...sansTexte,
            },
            {
              x: 15,
              y: 155,
              largeur: 180,
              hauteur: 40,
              nature: "texte",
              photo: null,
              ...centre,
              ...sansTexte,
            },
          ],
        },
      ],
    };
    const document = await PDFDocument.load(await rendre(livre));
    expect(document.getPageCount()).toBe(4);
    expect(await imagesDu(await rendre(livre))).toHaveLength(0);
  });
});

describe("rendre, les textes", () => {
  // Un cadre photo vide au bas des deux pages : aucun numéro ne se mêle aux textes comptés.
  const SANS_NUMERO: EmplacementARendre = {
    x: 0,
    y: 199,
    largeur: 420,
    hauteur: 11,
    nature: "photo",
    photo: null,
    ...centre,
    ...sansTexte,
  };

  // Gabarit 08 : une photo vide, un titre, une légende.
  function livreAvecTextes(
    titre: string | null,
    legende: string | null,
    theme: Theme = CLASSIQUE,
  ): LivreARendre {
    const texte = (
      x: number,
      style: "titre" | "legende",
      contenu: string | null,
    ): EmplacementARendre => ({
      x,
      y: 155,
      largeur: 180,
      hauteur: 40,
      nature: "texte",
      photo: null,
      ...centre,
      style_texte: style,
      contenu_texte: documentDepuisTexte(contenu ?? ""),
    });
    return {
      theme,
      polices: POLICES,
      doubles_pages: [
        {
          role: "interieur",
          emplacements: [
            texte(15, "titre", titre),
            texte(225, "legende", legende),
            SANS_NUMERO,
          ],
        },
      ],
    };
  }

  async function policesDu(pdf: Uint8Array): Promise<number> {
    const document = await PDFDocument.load(pdf);
    return document.context
      .enumerateIndirectObjects()
      .filter(
        ([, objet]) =>
          objet instanceof PDFDict &&
          objet.get(PDFName.of("Type")) === PDFName.of("Font") &&
          objet.get(PDFName.of("Subtype")) === PDFName.of("Type0"),
      ).length;
  }

  it("dessine chaque ligne avec la police de son style", async () => {
    const pdf = await rendre(livreAvecTextes("Lisbonne", "Le Tage au matin"));
    expect(compter(await operateursDe(pdf), "Tj")).toBe(2);
    expect(await policesDu(pdf)).toBe(2);
  });

  it("n'intègre que les polices d'un texte dessiné", async () => {
    const pdf = await rendre(livreAvecTextes(null, "Le Tage au matin"));
    expect(compter(await operateursDe(pdf), "Tj")).toBe(1);
    expect(await policesDu(pdf)).toBe(1);
  });

  it("ne dessine rien pour un style masqué par le thème", async () => {
    const silence: Theme = {
      ...CLASSIQUE,
      typographie: {
        ...CLASSIQUE.typographie,
        styles_masques: ["titre", "legende"],
      },
    };
    const pdf = await rendre(
      livreAvecTextes("Lisbonne", "Le Tage au matin", silence),
    );
    expect(compter(await operateursDe(pdf), "Tj")).toBe(0);
    expect(await policesDu(pdf)).toBe(0);
  });

  it("coupe un texte trop long au bas du cadre", async () => {
    // Légende de 10 pt : 4,23 mm par ligne, neuf lignes dans 40 mm ; le texte en demande douze.
    const pdf = await rendre(
      livreAvecTextes(null, "Une longue légende qui ne tient pas. ".repeat(40)),
    );
    expect(compter(await operateursDe(pdf), "Tj")).toBe(9);
  });

  it("trace le filet du thème en haut des cadres texte écrits", async () => {
    const carnet: Theme = { ...CLASSIQUE, bordure_cadre: { filet_pt: 0.5 } };
    const sansFilet = compter(
      await operateursDe(await rendre(livreAvecTextes("Lisbonne", null))),
      "S",
    );
    const avecFilet = compter(
      await operateursDe(
        await rendre(livreAvecTextes("Lisbonne", null, carnet)),
      ),
      "S",
    );
    expect(avecFilet - sansFilet).toBe(1);
  });

  it("dessine chaque passage dans sa police et souligne ce qui l'est", async () => {
    const livre = livreAvecTextes(null, null);
    const legende = livre.doubles_pages[0]?.emplacements[1];
    if (!legende) throw new Error("Légende absente");
    legende.contenu_texte = {
      version: 1,
      blocs: [
        {
          type: "paragraphe",
          segments: [
            { texte: "Le Tage " },
            { texte: "au matin", souligne: true, couleur: "#8a3b2e" },
          ],
        },
      ],
    };
    const sansSoulignement = compter(
      await operateursDe(
        await rendre(livreAvecTextes(null, "Le Tage au matin")),
      ),
      "S",
    );
    const pdf = await rendre(livre);
    const operateurs = await operateursDe(pdf);
    // Deux fragments sur une ligne, un trait de soulignement de plus, la couleur du passage.
    expect(compter(operateurs, "Tj")).toBe(2);
    expect(compter(operateurs, "S") - sansSoulignement).toBe(1);
    // #8a3b2e : 138, 59 et 46 sur 255.
    expect(operateurs).toContain(`${138 / 255} ${59 / 255} ${46 / 255} rg`);
  });

  it("n'intègre que les polices des passages dessinés", async () => {
    const livre = livreAvecTextes(null, null);
    const legende = livre.doubles_pages[0]?.emplacements[1];
    if (!legende) throw new Error("Légende absente");
    // Titre en EB Garamond : la famille Nunito n'est pas fournie, le rendu doit échouer.
    legende.contenu_texte = {
      version: 1,
      blocs: [
        { type: "paragraphe", segments: [{ texte: "a", police: "Nunito" }] },
      ],
    };
    await expect(rendre(livre)).rejects.toThrow(
      "Police manquante : nunito-400",
    );
  });

  it("échoue plutôt que de substituer une police manquante", async () => {
    const livre = livreAvecTextes("Lisbonne", null);
    livre.polices = {};
    await expect(rendre(livre)).rejects.toThrow("Police manquante");
  });
});
