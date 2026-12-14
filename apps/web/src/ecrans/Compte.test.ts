import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErreurNonAuthentifie, ErreurReseau } from "../api/client";

// Le client Supabase exige des variables d'environnement : le client et l'API sont remplacés.
vi.mock("../supabase", () => ({ supabase: {} }));
const modifierNomAffichage = vi.fn();
vi.mock("../api/compte", () => ({
  lireProfil: vi.fn(),
  modifierNomAffichage,
}));
const { actionCompte } = await import("./Compte");

function envoyer(nomAffichage: string) {
  const donnees = new FormData();
  donnees.set("nomAffichage", nomAffichage);
  const request = new Request("http://localhost/compte", {
    method: "POST",
    body: donnees,
  });
  return actionCompte({ request, params: {}, context: {} } as never);
}

beforeEach(() => {
  modifierNomAffichage.mockReset();
  modifierNomAffichage.mockResolvedValue(undefined);
});

describe("actionCompte", () => {
  it("enregistre le nom sans les espaces autour", async () => {
    await expect(envoyer("  Bob  ")).resolves.toEqual({ reussi: true });
    expect(modifierNomAffichage).toHaveBeenCalledWith({ nomAffichage: "Bob" });
  });

  it("refuse un nom vide sous le champ, sans appeler la base", async () => {
    const resultat = await envoyer("   ");
    expect(resultat.champs?.nomAffichage).toHaveLength(1);
    expect(modifierNomAffichage).not.toHaveBeenCalled();
  });

  it("affiche un message quand le serveur ne répond pas", async () => {
    modifierNomAffichage.mockRejectedValue(new ErreurReseau());
    const resultat = await envoyer("Bob");
    expect(resultat.message).toMatch(/serveur ne répond pas/);
  });

  it("renvoie à la connexion quand la session a expiré", async () => {
    modifierNomAffichage.mockRejectedValue(new ErreurNonAuthentifie());
    const reponse = await envoyer("Bob").catch((e: unknown) => e);
    expect(reponse).toBeInstanceOf(Response);
    expect((reponse as Response).headers.get("Location")).toBe(
      "/connexion?retour=%2Fcompte",
    );
  });
});
