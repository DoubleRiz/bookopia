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
