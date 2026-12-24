import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demanderJeton, oublierJeton } from "./connexion";

type Configuration = {
  callback: (reponse: { access_token?: string; error?: string }) => void;
  error_callback: (erreur: { type: string }) => void;
};

// Google répond dès la demande de jeton, comme la fenêtre de consentement le ferait.
function simulerGoogle(repondre: (configuration: Configuration) => void) {
  vi.stubGlobal("window", {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (configuration: Configuration) => ({
            requestAccessToken: () => repondre(configuration),
          }),
        },
      },
    },
  });
}

describe("demanderJeton", () => {
  beforeEach(() => {
    oublierJeton();
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "client-de-test");
    vi.stubGlobal("document", {
      createElement: () => ({}),
      head: { append: (balise: { onload: () => void }) => balise.onload() },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    ["popup_failed_to_open", "bloquee"],
    ["popup_closed", "fermee"],
    ["unknown", "indisponible"],
  ])("traduit l'erreur de fenêtre %s en motif %s", async (type, motif) => {
    simulerGoogle(({ error_callback }) => error_callback({ type }));
    await expect(demanderJeton()).rejects.toMatchObject({ motif });
  });

  it("distingue le refus de l'utilisateur", async () => {
    simulerGoogle(({ callback }) => callback({ error: "access_denied" }));
    await expect(demanderJeton()).rejects.toMatchObject({ motif: "refusee" });
  });

  it("ouvre la fenêtre sans attendre quand le script est chargé", async () => {
    const ouvrir = vi.fn(({ callback }: Configuration) =>
      callback({ access_token: "jeton" }),
    );
    simulerGoogle(ouvrir);
    const demande = demanderJeton();
    expect(ouvrir).toHaveBeenCalledOnce();
    await demande;
  });

  it("signale un script Google bloqué", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {
      createElement: () => ({ remove: () => undefined }),
      head: { append: (balise: { onerror: () => void }) => balise.onerror() },
    });
    await expect(demanderJeton()).rejects.toMatchObject({
      motif: "indisponible",
    });
  });

  it("rend le jeton accordé", async () => {
    simulerGoogle(({ callback }) => callback({ access_token: "jeton" }));
    await expect(demanderJeton()).resolves.toBe("jeton");
  });
});
