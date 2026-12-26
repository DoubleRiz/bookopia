import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  cadrageSchema,
  connexionSchema,
  creerProjetSchema,
  demandeReinitialisationSchema,
  deplacerDoublePageSchema,
  insererDoublePageSchema,
  inscriptionSchema,
  modifierNomAffichageSchema,
  nouveauMotDePasseSchema,
  PHOTOS_PAR_LIVRE_MAX,
  poserPhotoSchema,
  renommerProjetSchema,
  renvoiConfirmationSchema,
} from "./entrees";

// Identifiant du catalogue de départ : bien formé pour PostgreSQL, hors variante RFC.
const ID_CATALOGUE = "00000000-0000-4000-d000-000000000001";
const ID_PHOTO = "00000000-0000-4000-b000-000000000003";

const accepte =
  (schema: { safeParse: (v: unknown) => { success: boolean } }) =>
  (valeur: unknown) =>
    schema.safeParse(valeur).success;

describe("creerProjetSchema", () => {
  it("accepte un titre, un modèle du catalogue et les gabarits choisis", () => {
    expect(
      creerProjetSchema.parse({
        titre: "  Vacances  ",
        modeleLivreId: ID_CATALOGUE,
        gabaritsInterieursIds: [ID_PHOTO],
      }),
    ).toEqual({
      titre: "Vacances",
      modeleLivreId: ID_CATALOGUE,
      gabaritsInterieursIds: [ID_PHOTO],
    });
  });

  it("refuse un titre fait d'espaces et un identifiant mal formé", () => {
    const valide = accepte(creerProjetSchema);
    expect(
      valide({
        titre: "   ",
        modeleLivreId: ID_CATALOGUE,
        gabaritsInterieursIds: [],
      }),
    ).toBe(false);
    expect(
      valide({
        titre: "Livre",
        modeleLivreId: "abc",
        gabaritsInterieursIds: [],
      }),
    ).toBe(false);
  });
});

describe("renommerProjetSchema", () => {
  it("accepte un titre long et refuse un titre vide", () => {
    const valide = accepte(renommerProjetSchema);
    expect(valide({ titre: "x".repeat(500) })).toBe(true);
    expect(valide({ titre: "" })).toBe(false);
  });
});

describe("positions de double page", () => {
  it("commencent à 1 et sont entières", () => {
    const inserer = accepte(insererDoublePageSchema);
    expect(inserer({ gabaritId: ID_CATALOGUE, position: 1 })).toBe(true);
    expect(inserer({ gabaritId: ID_CATALOGUE, position: 0 })).toBe(false);
    expect(inserer({ gabaritId: ID_CATALOGUE, position: 1.5 })).toBe(false);

    const deplacer = accepte(deplacerDoublePageSchema);
    expect(deplacer({ position: 3 })).toBe(true);
    expect(deplacer({ position: -1 })).toBe(false);
  });
});

describe("cadrageSchema et poserPhotoSchema", () => {
  it("bornent le centre entre 0 et 1 et le zoom à 1 au moins", () => {
    const valide = accepte(cadrageSchema);
    expect(valide({ x: 0, y: 1, zoom: 1 })).toBe(true);
    expect(valide({ x: 1.1, y: 0.5, zoom: 1 })).toBe(false);
    expect(valide({ x: 0.5, y: -0.1, zoom: 1 })).toBe(false);
    expect(valide({ x: 0.5, y: 0.5, zoom: 0.9 })).toBe(false);
  });

  it("exige une photo et un cadrage valide", () => {
    const valide = accepte(poserPhotoSchema);
    expect(
      valide({ photoId: ID_PHOTO, cadrage: { x: 0.5, y: 0.5, zoom: 2 } }),
    ).toBe(true);
    expect(
      valide({ photoId: ID_PHOTO, cadrage: { x: 0.5, y: 0.5, zoom: 0 } }),
    ).toBe(false);
  });
});

describe("inscriptionSchema", () => {
  const inscription = {
    email: "  Alice@Exemple.FR ",
    motDePasse: "12345678",
    nomAffichage: " Alice ",
  };

  it("normalise l'email en minuscules et retire les espaces", () => {
    expect(inscriptionSchema.parse(inscription)).toEqual({
      email: "alice@exemple.fr",
      motDePasse: "12345678",
      nomAffichage: "Alice",
    });
  });

  // Ces messages s'affichent tels quels sous les champs (RGAA 11.11).
  it("dit quoi corriger, sans jargon, et donne un exemple d'adresse", () => {
    const refus = inscriptionSchema.safeParse({
      email: "alice",
      motDePasse: "court",
      nomAffichage: "  ",
    });
    expect(refus.error && z.flattenError(refus.error).fieldErrors).toEqual({
      email: ["Adresse e-mail invalide. Exemple : nom@domaine.fr"],
      motDePasse: [
        "8 caractères minimum, dont une minuscule, une majuscule et un chiffre",
      ],
      nomAffichage: ["Indiquez votre nom"],
    });
  });

  it("refuse un email invalide, un mot de passe trop court ou trop long, un nom vide ou trop long", () => {
    const valide = accepte(inscriptionSchema);
    expect(valide({ ...inscription, email: "alice" })).toBe(false);
    expect(valide({ ...inscription, motDePasse: "1234567" })).toBe(false);
    expect(valide({ ...inscription, motDePasse: "x".repeat(129) })).toBe(false);
    expect(valide({ ...inscription, nomAffichage: "  " })).toBe(false);
    expect(valide({ ...inscription, nomAffichage: "x".repeat(81) })).toBe(
      false,
    );
  });
});

describe("modifierNomAffichageSchema", () => {
  it("retire les espaces autour du nom", () => {
    expect(modifierNomAffichageSchema.parse({ nomAffichage: " Bob " })).toEqual(
      { nomAffichage: "Bob" },
    );
  });

  it("refuse un nom vide ou de plus de 80 caractères, comme la base", () => {
    const valide = accepte(modifierNomAffichageSchema);
    expect(valide({ nomAffichage: "   " })).toBe(false);
    expect(valide({ nomAffichage: "x".repeat(81) })).toBe(false);
    expect(valide({ nomAffichage: "x".repeat(80) })).toBe(true);
  });
});

describe("connexionSchema", () => {
  it("n'applique pas la longueur minimale de l'inscription", () => {
    expect(
      connexionSchema.parse({ email: "BOB@exemple.fr", motDePasse: "a" }),
    ).toEqual({ email: "bob@exemple.fr", motDePasse: "a" });
  });

  it("refuse un mot de passe vide", () => {
    expect(
      accepte(connexionSchema)({ email: "bob@exemple.fr", motDePasse: "" }),
    ).toBe(false);
  });
});

describe("renvoiConfirmationSchema", () => {
  it("normalise l'adresse comme à l'inscription et refuse une adresse invalide", () => {
    expect(
      renvoiConfirmationSchema.parse({ email: " Bob@Exemple.FR " }),
    ).toEqual({ email: "bob@exemple.fr" });
    expect(accepte(renvoiConfirmationSchema)({ email: "bob" })).toBe(false);
  });
});

describe("PHOTOS_PAR_LIVRE_MAX", () => {
  // La même valeur est écrite dans le trigger verifier_plafond_photos
  // (supabase/migrations/20261120100100_plafond_photos.sql) : changer l'une, c'est changer l'autre.
  it("vaut le plafond de la base", () => {
    expect(PHOTOS_PAR_LIVRE_MAX).toBe(100);
  });
});

describe("demandeReinitialisationSchema", () => {
  it("normalise l'adresse comme à l'inscription et refuse une adresse invalide", () => {
    expect(
      demandeReinitialisationSchema.parse({ email: " Bob@Exemple.FR " }),
    ).toEqual({ email: "bob@exemple.fr" });
    expect(accepte(demandeReinitialisationSchema)({ email: "bob" })).toBe(
      false,
    );
  });
});

describe("nouveauMotDePasseSchema", () => {
  it("applique les bornes de l'inscription", () => {
    const valide = accepte(nouveauMotDePasseSchema);
    expect(valide({ motDePasse: "12345678" })).toBe(true);
    expect(valide({ motDePasse: "1234567" })).toBe(false);
    expect(valide({ motDePasse: "x".repeat(129) })).toBe(false);
  });
});
