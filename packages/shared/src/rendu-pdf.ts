import fontkit from "@pdf-lib/fontkit";
import {
  clip,
  endPath,
  PDFDocument,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
} from "pdf-lib";
import {
  FOND_PERDU_MM,
  HAUTEUR_DOUBLE_PAGE_MM,
  LARGEUR_DOUBLE_PAGE_MM,
  placerPhoto,
  PLI_MM,
  type Rectangle,
} from "./cadrage";
import type { RoleDoublePage, StyleTexte } from "./gabarit";
import {
  DECALAGE_SOULIGNEMENT,
  EPAISSEUR_SOULIGNEMENT,
  tronquerPourTenir,
} from "./mise-en-lignes";
import { creerMesure } from "./mesure-police";
import {
  type NumeroDePage,
  numerosDePage,
  policeDesNumeros,
  TAILLE_NUMERO_MM,
} from "./numeros-page";
import type { ClePolice, MesureTexte } from "./polices";
import { type DocumentTexte, estVide } from "./texte-riche";
import { type Theme } from "./typographie";

export type PhotoARendre = {
  // L'original JPEG tel que déposé dans Storage : intégré sans réencodage.
  octets: Uint8Array;
  largeur_px: number;
  hauteur_px: number;
};

export type EmplacementARendre = Rectangle & {
  nature: "photo" | "texte";
  photo: PhotoARendre | null;
  cadrage_x: number;
  cadrage_y: number;
  cadrage_zoom: number;
  // Cadres texte seulement ; null pour une photo.
  style_texte: StyleTexte | null;
  contenu_texte: DocumentTexte | null;
};

export type DoublePageARendre = {
  role: RoleDoublePage;
  emplacements: EmplacementARendre[];
};

// Tout ce que le rendu doit savoir, déjà lu et téléchargé : aucun accès réseau ni base ici.
export type LivreARendre = {
  theme: Theme;
  // Les fichiers des polices du thème. Une police manquante fait échouer le rendu :
  // jamais de PDF avec une police de substitution.
  polices: Partial<Record<ClePolice, Uint8Array>>;
  // Dans l'ordre du livre : couverture, intérieures, 4e.
  doubles_pages: DoublePageARendre[];
};

const POINTS_PAR_MM = 72 / 25.4;
// Largeur de la tranche entre la 4e et la première. Zéro : un livre agrafé, sans dos.
// Un livre relié demandera la valeur de l'imprimeur, qui dépend du papier et du nombre de pages.
const LARGEUR_DOS_MM = 0;
const GRIS_EMPLACEMENT_VIDE = rgb(0.85, 0.85, 0.85);

const pt = (mm: number) => mm * POINTS_PAR_MM;

// La partie d'une double page qu'une page du PDF montre, en millimètres.
type Fenetre = {
  debut: number;
  fin: number;
  // Où tombe l'abscisse 0 de la double page, depuis le bord gauche de la page du PDF.
  origine: number;
};

// Côté pli, le débord de 3 mm montre la page voisine : une photo qui traverse le pli y continue.
const PAGE_GAUCHE: Fenetre = {
  debut: -FOND_PERDU_MM,
  fin: PLI_MM + FOND_PERDU_MM,
  origine: FOND_PERDU_MM,
};
const PAGE_DROITE: Fenetre = {
  debut: PLI_MM - FOND_PERDU_MM,
  fin: LARGEUR_DOUBLE_PAGE_MM + FOND_PERDU_MM,
  origine: FOND_PERDU_MM - PLI_MM,
};
// Sur la couverture à plat, chaque moitié s'arrête net au pli.
const QUATRIEME: Fenetre = {
  debut: -FOND_PERDU_MM,
  fin: PLI_MM,
  origine: FOND_PERDU_MM,
};
const PREMIERE: Fenetre = {
  debut: PLI_MM,
  fin: LARGEUR_DOUBLE_PAGE_MM + FOND_PERDU_MM,
  origine: FOND_PERDU_MM + LARGEUR_DOS_MM,
};

// Les gabarits ont leur origine en haut à gauche de la coupe, le PDF en bas à gauche de la page.
const xPdf = (fenetre: Fenetre, x: number) => pt(fenetre.origine + x);
const yPdf = (y: number) => pt(FOND_PERDU_MM + HAUTEUR_DOUBLE_PAGE_MM - y);

function versPdf(fenetre: Fenetre, zone: Rectangle) {
  return {
    x: xPdf(fenetre, zone.x),
    y: yPdf(zone.y + zone.hauteur),
    width: pt(zone.largeur),
    height: pt(zone.hauteur),
  };
}

function couleur(hexadecimal: string) {
  const valeur = Number.parseInt(hexadecimal.slice(1), 16);
  return rgb(
    ((valeur >> 16) & 0xff) / 255,
    ((valeur >> 8) & 0xff) / 255,
    (valeur & 0xff) / 255,
  );
}

// Une page au format fini donné, fond perdu en plus, à la couleur du thème.
// Les boîtes disent la coupe à l'imprimeur : pas de traits, plusieurs les refusent.
function ajouterPage(document: PDFDocument, largeurMm: number, theme: Theme) {
  const largeur = pt(largeurMm + 2 * FOND_PERDU_MM);
  const hauteur = pt(HAUTEUR_DOUBLE_PAGE_MM + 2 * FOND_PERDU_MM);
  const page = document.addPage([largeur, hauteur]);
  page.setBleedBox(0, 0, largeur, hauteur);
  page.setTrimBox(
    pt(FOND_PERDU_MM),
    pt(FOND_PERDU_MM),
    pt(largeurMm),
    pt(HAUTEUR_DOUBLE_PAGE_MM),
  );
  page.drawRectangle({
    x: 0,
    y: 0,
    width: largeur,
    height: hauteur,
    color: couleur(theme.palette.fond),
  });
  return page;
}

// L'image entière est dessinée, mise à l'échelle et décalée, sous un chemin de découpe
// au rectangle du cadre : seule la zone visible apparaît, et le JPEG n'est jamais réencodé.
function dessinerPhoto(
  page: PDFPage,
  fenetre: Fenetre,
  image: PDFImage,
  emplacement: EmplacementARendre & { photo: PhotoARendre },
) {
  const { cadre, zone } = placerPhoto(emplacement, emplacement.photo);
  const mmParPixel = cadre.largeur / zone.largeur;
  const imageEntiere = versPdf(fenetre, {
    x: cadre.x - zone.x * mmParPixel,
    y: cadre.y - zone.y * mmParPixel,
    largeur: emplacement.photo.largeur_px * mmParPixel,
    hauteur: emplacement.photo.hauteur_px * mmParPixel,
  });
  const decoupe = versPdf(fenetre, cadre);

  page.pushOperators(
    pushGraphicsState(),
    rectangle(decoupe.x, decoupe.y, decoupe.width, decoupe.height),
    clip(),
    endPath(),
  );
  page.drawImage(image, imageEntiere);
  page.pushOperators(popGraphicsState());
}

// Les polices du livre, intégrées à la première ligne qui s'en sert, en sous-ensemble :
// seuls les glyphes utilisés entrent dans le PDF.
function preparerPolices(document: PDFDocument, livre: LivreARendre) {
  const mesures = new Map<ClePolice, MesureTexte>();
  const integrees = new Map<ClePolice, Promise<PDFFont>>();
  const octetsDe = (cle: ClePolice) => {
    const octets = livre.polices[cle];
    if (!octets) throw new Error(`Police manquante : ${cle}`);
    return octets;
  };
  return {
    mesure(cle: ClePolice): MesureTexte {
      let mesure = mesures.get(cle);
      if (!mesure) {
        mesure = creerMesure(octetsDe(cle));
        mesures.set(cle, mesure);
      }
      return mesure;
    },
    integree(cle: ClePolice): Promise<PDFFont> {
      let police = integrees.get(cle);
      if (!police) {
        police = document.embedFont(octetsDe(cle), { subset: true });
        integrees.set(cle, police);
      }
      return police;
    },
  };
}

type Polices = ReturnType<typeof preparerPolices>;

// Les lignes qui tiennent dans le cadre, la dernière coupée par « … » si le texte est plus long.
// Un texte masqué par le thème ou vide n'est pas dessiné, ni son filet. Chaque fragment est
// dessiné dans sa police, sa taille et sa couleur ; drawText ne soulignant pas, le soulignement
// est un trait sous le fragment.
async function dessinerTexte(
  page: PDFPage,
  fenetre: Fenetre,
  emplacement: EmplacementARendre,
  theme: Theme,
  polices: Polices,
) {
  const { style_texte, contenu_texte } = emplacement;
  if (!style_texte || estVide(contenu_texte)) return;
  const dispose = tronquerPourTenir(
    { ...emplacement, style_texte, contenu_texte },
    theme,
    polices.mesure,
  );
  if (dispose.masque || dispose.lignes.length === 0) return;

  const encre = couleur(theme.palette.texte);
  const filet = theme.bordure_cadre?.filet_pt;
  if (filet) {
    const { x, y, width } = versPdf(fenetre, { ...emplacement, hauteur: 0 });
    page.drawLine({
      start: { x, y },
      end: { x: x + width, y },
      thickness: filet,
      color: encre,
    });
  }

  for (const ligne of dispose.lignes) {
    for (const fragment of ligne.fragments) {
      const x = xPdf(fenetre, fragment.x);
      const y = yPdf(fragment.y);
      const teinte = couleur(fragment.couleur);
      page.drawText(fragment.texte, {
        x,
        y,
        size: pt(fragment.taille_mm),
        font: await polices.integree(fragment.police),
        color: teinte,
      });
      if (fragment.souligne) {
        const dessous = y - pt(fragment.taille_mm * DECALAGE_SOULIGNEMENT);
        page.drawLine({
          start: { x, y: dessous },
          end: { x: x + pt(fragment.largeur), y: dessous },
          thickness: pt(fragment.taille_mm * EPAISSEUR_SOULIGNEMENT),
          color: teinte,
        });
      }
    }
  }
}

// Ce que les pages d'un même PDF partagent : les polices et les images, intégrées une fois.
async function preparerDocument(livre: LivreARendre) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const images = new Map<Uint8Array, Promise<PDFImage>>();
  return {
    document,
    theme: livre.theme,
    polices: preparerPolices(document, livre),
    // Une photo posée deux fois, ou qui traverse le pli, n'est intégrée qu'une fois :
    // le chargement partage ses octets.
    image(octets: Uint8Array): Promise<PDFImage> {
      let image = images.get(octets);
      if (!image) {
        image = document.embedJpg(octets);
        images.set(octets, image);
      }
      return image;
    },
  };
}

type Atelier = Awaited<ReturnType<typeof preparerDocument>>;

// Dessine la partie d'une double page que montre la fenêtre, découpée à ses bords.
// Un emplacement hors de la fenêtre est omis. Un emplacement photo vide est grisé ;
// un emplacement texte vide n'est pas dessiné.
async function dessinerDoublePage(
  page: PDFPage,
  fenetre: Fenetre,
  { emplacements }: DoublePageARendre,
  { theme, polices, image }: Atelier,
) {
  const decoupe = versPdf(fenetre, {
    x: fenetre.debut,
    y: -FOND_PERDU_MM,
    largeur: fenetre.fin - fenetre.debut,
    hauteur: HAUTEUR_DOUBLE_PAGE_MM + 2 * FOND_PERDU_MM,
  });
  page.pushOperators(
    pushGraphicsState(),
    rectangle(decoupe.x, decoupe.y, decoupe.width, decoupe.height),
    clip(),
    endPath(),
  );
  for (const emplacement of emplacements) {
    if (
      emplacement.x >= fenetre.fin ||
      emplacement.x + emplacement.largeur <= fenetre.debut
    ) {
      continue;
    }
    if (emplacement.nature === "texte") {
      await dessinerTexte(page, fenetre, emplacement, theme, polices);
      continue;
    }
    const { photo } = emplacement;
    if (!photo) {
      page.drawRectangle({
        ...versPdf(fenetre, emplacement),
        color: GRIS_EMPLACEMENT_VIDE,
      });
      continue;
    }
    dessinerPhoto(page, fenetre, await image(photo.octets), {
      ...emplacement,
      photo,
    });
  }
  page.pushOperators(popGraphicsState());
}

async function dessinerNumero(
  page: PDFPage,
  fenetre: Fenetre,
  { numero, x, y, cote }: NumeroDePage,
  { theme, polices }: Atelier,
) {
  const cle = policeDesNumeros(theme);
  const texte = String(numero);
  const largeur = polices.mesure(cle).largeur(texte, TAILLE_NUMERO_MM);
  page.drawText(texte, {
    x: xPdf(fenetre, cote === "gauche" ? x : x - largeur),
    y: yPdf(y),
    size: pt(TAILLE_NUMERO_MM),
    font: await polices.integree(cle),
    color: couleur(theme.palette.texte),
  });
}

// L'intérieur en pages simples. La première page d'un livre est à droite : une page blanche
// l'occupe, pour que les pages 2 et 3 se fassent face. Une autre complète la dernière feuille.
// Le numéro imprimé d'une page est donc son rang dans le fichier.
async function rendreInterieur(livre: LivreARendre): Promise<Uint8Array> {
  const atelier = await preparerDocument(livre);
  const nouvellePage = () =>
    ajouterPage(atelier.document, PLI_MM, atelier.theme);
  const interieures = livre.doubles_pages.filter(
    ({ role }) => role === "interieur",
  );

  nouvellePage();
  for (const [indice, doublePage] of interieures.entries()) {
    const numeros = numerosDePage(indice + 1, doublePage.emplacements);
    for (const [cote, fenetre] of [
      ["gauche", PAGE_GAUCHE],
      ["droite", PAGE_DROITE],
    ] as const) {
      const page = nouvellePage();
      await dessinerDoublePage(page, fenetre, doublePage, atelier);
      for (const numero of numeros.filter((n) => n.cote === cote)) {
        await dessinerNumero(page, fenetre, numero, atelier);
      }
    }
  }
  nouvellePage();

  return atelier.document.save();
}

// La couverture à plat : la 4e à gauche, la première à droite, sur une seule page.
// L'autre moitié de chacune des deux doubles pages n'est pas imprimée.
async function rendreCouverture(livre: LivreARendre): Promise<Uint8Array> {
  const atelier = await preparerDocument(livre);
  const page = ajouterPage(
    atelier.document,
    LARGEUR_DOUBLE_PAGE_MM + LARGEUR_DOS_MM,
    atelier.theme,
  );
  for (const doublePage of livre.doubles_pages) {
    if (doublePage.role === "interieur") continue;
    const fenetre = doublePage.role === "quatrieme" ? QUATRIEME : PREMIERE;
    await dessinerDoublePage(page, fenetre, doublePage, atelier);
  }
  return atelier.document.save();
}

export type PdfsDuLivre = { interieur: Uint8Array; couverture: Uint8Array };

// Rend le livre tel qu'un imprimeur l'attend : l'intérieur en pages simples, la couverture à plat.
export async function rendre(livre: LivreARendre): Promise<PdfsDuLivre> {
  return {
    interieur: await rendreInterieur(livre),
    couverture: await rendreCouverture(livre),
  };
}
