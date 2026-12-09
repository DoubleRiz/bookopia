import { AuthWeakPasswordError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { ErreurAuthentification, inscrire } from "./authentification";

// Faux client Supabase : le vrai exige des variables d'environnement et un serveur.
const supabase = vi.hoisted(() => ({ auth: { signUp: vi.fn() } }));
vi.mock("../supabase", () => ({ supabase }));

describe("inscrire", () => {
  it("traduit un mot de passe refusé par Supabase Auth en erreur que le formulaire sait afficher", async () => {
    // Ce que supabase-js renvoie pour une réponse 422 weak_password du projet hébergé.
    supabase.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthWeakPasswordError("Password is too weak", 422, [
        "characters",
      ]),
    });

    const echec = inscrire({
      email: "createur@bookopia.test",
      motDePasse: "motdepasse",
      nomAffichage: "Créateur",
    });

    await expect(echec).rejects.toBeInstanceOf(ErreurAuthentification);
    await expect(echec).rejects.toMatchObject({ code: "weak_password" });
  });
});
