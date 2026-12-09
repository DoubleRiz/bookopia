import { AuthApiError, AuthWeakPasswordError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ErreurAuthentification,
  inscrire,
  renvoyerConfirmation,
} from "./authentification";

// Faux client Supabase : le vrai exige des variables d'environnement et un serveur.
const supabase = vi.hoisted(() => ({
  auth: { signUp: vi.fn(), resend: vi.fn() },
}));
vi.mock("../supabase", () => ({ supabase }));

const entree = {
  email: "createur@bookopia.test",
  motDePasse: "motdepasse",
  nomAffichage: "Créateur",
};

beforeEach(() => {
  // Les tests tournent sous Node : seule l'origine de la fenêtre sert à l'adresse de confirmation.
  vi.stubGlobal("window", { location: { origin: "https://bookopia.test" } });
});

describe("inscrire", () => {
  it("traduit un mot de passe refusé par Supabase Auth en erreur que le formulaire sait afficher", async () => {
    // Ce que supabase-js renvoie pour une réponse 422 weak_password du projet hébergé.
    supabase.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthWeakPasswordError("Password is too weak", 422, [
        "characters",
      ]),
    });

    const echec = inscrire(entree);

    await expect(echec).rejects.toBeInstanceOf(ErreurAuthentification);
    await expect(echec).rejects.toMatchObject({ code: "weak_password" });
  });

  it("signale qu'une confirmation est requise quand Supabase Auth ne rend pas de session", async () => {
    supabase.auth.signUp.mockResolvedValue({
      data: { user: { id: "u1" }, session: null },
      error: null,
    });

    await expect(inscrire(entree)).resolves.toEqual({
      confirmationRequise: true,
    });
    expect(supabase.auth.signUp).toHaveBeenLastCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          emailRedirectTo: "https://bookopia.test/confirmation",
        }) as unknown,
      }),
    );
  });

  it("ne demande rien de plus quand la confirmation est désactivée (session rendue)", async () => {
    supabase.auth.signUp.mockResolvedValue({
      data: { user: { id: "u1" }, session: { access_token: "jeton" } },
      error: null,
    });

    await expect(inscrire(entree)).resolves.toEqual({
      confirmationRequise: false,
    });
  });
});

describe("renvoyerConfirmation", () => {
  it("redemande l'e-mail d'inscription avec la même adresse de retour", async () => {
    supabase.auth.resend.mockResolvedValue({ data: {}, error: null });

    await renvoyerConfirmation({ email: entree.email });

    expect(supabase.auth.resend).toHaveBeenLastCalledWith({
      type: "signup",
      email: entree.email,
      options: { emailRedirectTo: "https://bookopia.test/confirmation" },
    });
  });

  it("traduit un renvoi trop rapproché en erreur que le formulaire sait afficher", async () => {
    supabase.auth.resend.mockResolvedValue({
      data: {},
      error: new AuthApiError(
        "For security purposes, you can only request this after 42 seconds.",
        429,
        "over_email_send_rate_limit",
      ),
    });

    await expect(
      renvoyerConfirmation({ email: entree.email }),
    ).rejects.toMatchObject({ code: "over_email_send_rate_limit" });
  });
});
