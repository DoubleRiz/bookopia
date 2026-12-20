import { describe, expect, it, vi } from "vitest";
import { ErreurAuthentification } from "./api/authentification";
import { erreurDeFormulaire } from "./session";

// Faux client Supabase : le vrai exige des variables d'environnement, absentes de la CI.
vi.mock("./supabase", () => ({ supabase: {} }));

describe("erreurDeFormulaire", () => {
  it("dit ce qu'un mot de passe refusé par Supabase Auth doit contenir", () => {
    const resultat = erreurDeFormulaire(
      new ErreurAuthentification("weak_password"),
    );

    expect(resultat.champs?.motDePasse).toEqual([
      "8 caractères minimum, dont une minuscule, une majuscule et un chiffre",
    ]);
  });
});

describe("erreurDeFormulaire, nouveau mot de passe", () => {
  it("demande un mot de passe différent de l'ancien", () => {
    expect(
      erreurDeFormulaire(new ErreurAuthentification("same_password")),
    ).toEqual({
      champs: {
        motDePasse: ["Choisissez un mot de passe différent de l'ancien"],
      },
    });
  });
});

describe("erreurDeFormulaire, confirmation d'e-mail", () => {
  it("explique qu'une adresse doit être confirmée avant la connexion", () => {
    expect(
      erreurDeFormulaire(new ErreurAuthentification("email_not_confirmed"))
        .message,
    ).toMatch(/pas encore confirmée/);
  });

  it("demande de patienter quand un e-mail vient d'être envoyé", () => {
    expect(
      erreurDeFormulaire(
        new ErreurAuthentification("over_email_send_rate_limit"),
      ).message,
    ).toMatch(/Patientez une minute/);
  });
});
