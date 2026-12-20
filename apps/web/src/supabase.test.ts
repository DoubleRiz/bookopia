import { beforeEach, describe, expect, it, vi } from "vitest";

// Les tests tournent sous Node : la fenêtre et le stockage de l'onglet sont simulés.
const stockage = new Map<string, string>();

async function chargerSur(pathname: string, hash: string) {
  vi.resetModules();
  vi.stubGlobal("window", { location: { pathname, hash } });
  return import("./supabase");
}

beforeEach(() => {
  stockage.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (cle: string) => stockage.get(cle) ?? null,
    setItem: (cle: string, valeur: string) => stockage.set(cle, valeur),
    removeItem: (cle: string) => stockage.delete(cle),
  });
  vi.stubEnv("VITE_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "cle-publique");
});

describe("retour du lien de l'e-mail sur E3", () => {
  it("note la récupération quand le lien ramène sur E3 avec un jeton", async () => {
    const module = await chargerSur(
      "/mot-de-passe",
      "#access_token=jeton&type=recovery",
    );
    expect(module.recuperationEnCours()).toBe(true);
  });

  it("ne note rien pour un fragment sans jeton", async () => {
    const module = await chargerSur("/mot-de-passe", "#type=recovery");
    expect(module.recuperationEnCours()).toBe(false);
  });

  it("ignore un fragment de récupération ouvert sur un autre écran", async () => {
    const module = await chargerSur("/", "#access_token=jeton&type=recovery");
    expect(module.recuperationEnCours()).toBe(false);
  });

  it("ne rend le code d'erreur du lien qu'une fois", async () => {
    const module = await chargerSur(
      "/mot-de-passe",
      "#error=access_denied&error_code=otp_expired",
    );
    expect(module.lireErreurDuLien()).toBe("otp_expired");
    expect(module.lireErreurDuLien()).toBeNull();
  });

  it("ignore l'erreur d'un lien qui ramène sur un autre écran", async () => {
    const module = await chargerSur(
      "/confirmation",
      "#error=access_denied&error_code=otp_expired",
    );
    expect(module.lireErreurDuLien()).toBeNull();
  });
});
