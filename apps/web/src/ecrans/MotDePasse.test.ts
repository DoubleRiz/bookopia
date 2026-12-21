import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErreurNonAuthentifie, ErreurReseau } from "../api/client";

// Le client Supabase exige des variables d'environnement : le client et l'API sont remplacés.
vi.mock("../supabase", () => ({ supabase: {} }));
const changerMotDePasse = vi.fn();
const demanderReinitialisation = vi.fn();
vi.mock("../api/authentification", () => ({
  changerMotDePasse,
  demanderReinitialisation,
  etapeDeReinitialisation: vi.fn(),
}));
const { actionMotDePasse } = await import("./MotDePasse");

function envoyer(champs: Record<string, string>) {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  const request = new Request("http://localhost/mot-de-passe", {
    method: "POST",
    body: donnees,
  });
  return actionMotDePasse({ request, params: {}, context: {} } as never);
}

// Une redirection de react-router est une Response, renvoyée ou levée.
async function adresseDeRedirection(resultat: Promise<unknown>) {
  const reponse = await resultat.catch((e: unknown) => e);
  expect(reponse).toBeInstanceOf(Response);
  return (reponse as Response).headers.get("Location");
}

beforeEach(() => {
  changerMotDePasse.mockReset();
  changerMotDePasse.mockResolvedValue(undefined);
  demanderReinitialisation.mockReset();
  demanderReinitialisation.mockResolvedValue(undefined);
});

describe("actionMotDePasse, étape « demande »", () => {
  it("demande le lien et rend l'adresse pour le message de confirmation", async () => {
    await expect(
      envoyer({ etape: "demande", email: "createur@bookopia.test" }),
    ).resolves.toEqual({ envoye: "createur@bookopia.test" });
    expect(demanderReinitialisation).toHaveBeenCalledWith({
      email: "createur@bookopia.test",
    });
  });

  it("refuse une adresse invalide sous le champ, sans appeler Supabase Auth", async () => {
    const resultat = await envoyer({
      etape: "demande",
      email: "pas-une-adresse",
    });
    expect(resultat).toHaveProperty("champs.email");
    expect(demanderReinitialisation).not.toHaveBeenCalled();
  });

  it("affiche un message quand le serveur ne répond pas", async () => {
    demanderReinitialisation.mockRejectedValue(new ErreurReseau());
    const resultat = await envoyer({
      etape: "demande",
      email: "createur@bookopia.test",
    });
    expect(resultat).toHaveProperty(
      "message",
      expect.stringMatching(/serveur ne répond pas/),
    );
  });
});

describe("actionMotDePasse, étape « nouveau »", () => {
  it("enregistre le mot de passe puis mène aux livres", async () => {
    await expect(
      adresseDeRedirection(
        envoyer({ etape: "nouveau", motDePasse: "nouveau-mdp" }),
      ),
    ).resolves.toBe("/livres");
    expect(changerMotDePasse).toHaveBeenCalledWith({
      motDePasse: "nouveau-mdp",
    });
  });

  it("refuse un mot de passe trop court sous le champ, sans appeler Supabase Auth", async () => {
    const resultat = await envoyer({ etape: "nouveau", motDePasse: "court" });
    expect(resultat).toHaveProperty("champs.motDePasse");
    expect(changerMotDePasse).not.toHaveBeenCalled();
  });

  it("revient à la demande quand la session du lien est refusée", async () => {
    changerMotDePasse.mockRejectedValue(new ErreurNonAuthentifie());
    await expect(
      adresseDeRedirection(
        envoyer({ etape: "nouveau", motDePasse: "nouveau-mdp" }),
      ),
    ).resolves.toBe("/mot-de-passe");
  });
});
