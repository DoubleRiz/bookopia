import {
  AuthApiError,
  AuthSessionMissingError,
  AuthWeakPasswordError,
} from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  changerMotDePasse,
  demanderReinitialisation,
  ErreurAuthentification,
  inscrire,
  renvoyerConfirmation,
} from "./authentification";
import { ErreurNonAuthentifie } from "./client";

// Faux client Supabase : le vrai exige des variables d'environnement et un serveur.
const supabase = vi.hoisted(() => ({
  auth: {
    signUp: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
  },
}));
const terminerRecuperation = vi.hoisted(() => vi.fn());
vi.mock("../supabase", () => ({ supabase, terminerRecuperation }));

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

describe("demanderReinitialisation", () => {
  it("demande l'e-mail avec un retour sur E3, à l'adresse du front", async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      data: {},
      error: null,
    });

    await demanderReinitialisation({ email: entree.email });

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenLastCalledWith(
      entree.email,
      { redirectTo: "https://bookopia.test/mot-de-passe" },
    );
  });

  it("tait le refus d'un envoi rapproché, qui trahirait l'existence du compte", async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      data: {},
      error: new AuthApiError(
        "For security purposes, you can only request this after 42 seconds.",
        429,
        "over_email_send_rate_limit",
      ),
    });

    await expect(
      demanderReinitialisation({ email: entree.email }),
    ).resolves.toBeUndefined();
  });

  it("laisse passer la limite par adresse IP, qui ne dit rien du compte", async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      data: {},
      error: new AuthApiError(
        "Request rate limit reached",
        429,
        "over_request_rate_limit",
      ),
    });

    await expect(
      demanderReinitialisation({ email: entree.email }),
    ).rejects.toMatchObject({ code: "over_request_rate_limit" });
  });
});

describe("changerMotDePasse", () => {
  beforeEach(() => {
    terminerRecuperation.mockClear();
  });

  it("enregistre le mot de passe et clôt la récupération", async () => {
    supabase.auth.updateUser.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });

    await changerMotDePasse({ motDePasse: "nouveau-mdp" });

    expect(supabase.auth.updateUser).toHaveBeenLastCalledWith({
      password: "nouveau-mdp",
    });
    expect(terminerRecuperation).toHaveBeenCalledOnce();
  });

  it("traduit un mot de passe identique à l'ancien", async () => {
    supabase.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError(
        "New password should be different from the old password.",
        422,
        "same_password",
      ),
    });

    await expect(
      changerMotDePasse({ motDePasse: "ancien-mdp" }),
    ).rejects.toMatchObject({ code: "same_password" });
    expect(terminerRecuperation).not.toHaveBeenCalled();
  });

  it("signale une session disparue (lien expiré entre-temps)", async () => {
    supabase.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    await expect(
      changerMotDePasse({ motDePasse: "nouveau-mdp" }),
    ).rejects.toBeInstanceOf(ErreurNonAuthentifie);
  });
});
