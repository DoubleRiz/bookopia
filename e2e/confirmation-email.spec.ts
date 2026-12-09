import { expect, test } from "@playwright/test";
import { MOT_DE_PASSE } from "./parcours";

// Confirmation d'e-mail, activée sur le projet hébergé mais pas en local (enable_confirmations =
// false, pour que les autres parcours s'inscrivent d'un clic). Les réponses de Supabase Auth du
// projet hébergé sont donc simulées (route.fulfill) ; le retour par un lien valide, lui, rejoue de
// vrais jetons émis par l'instance locale.

const adresse = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@bookopia.test`;

// Ce que rend /auth/v1/signup quand la confirmation est requise : l'utilisateur, sans session.
function utilisateurSansSession(email: string) {
  return {
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      id: "00000000-0000-4000-8000-000000000001",
      aud: "authenticated",
      role: "",
      email,
      created_at: new Date().toISOString(),
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
      identities: [],
    }),
  };
}

const erreurAuth = (status: number, code: string, msg: string) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify({ code: status, error_code: code, msg }),
});

test("après l'inscription, l'écran demande de confirmer l'adresse et permet de renvoyer l'e-mail", async ({
  page,
}) => {
  const email = adresse();
  let adresseDeRetour: string | null = null;
  await page.route("**/auth/v1/signup**", (route) => {
    adresseDeRetour = new URL(route.request().url()).searchParams.get(
      "redirect_to",
    );
    return route.fulfill(utilisateurSansSession(email));
  });
  let renvois = 0;
  await page.route("**/auth/v1/resend**", (route) => {
    renvois += 1;
    return renvois === 1
      ? route.fulfill({
          status: 200,
          contentType: "application/json",
          body: "{}",
        })
      : route.fulfill(
          erreurAuth(
            429,
            "over_email_send_rate_limit",
            "For security purposes, you can only request this after 58 seconds.",
          ),
        );
  });

  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Créateur de test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  // Plus de retour muet à la connexion : un titre focalisé, l'adresse, le titre d'onglet (RGAA 7.5, 8.6).
  const titre = page.getByRole("heading", {
    level: 1,
    name: "Vérifiez votre boîte mail",
  });
  await expect(titre).toBeFocused();
  await expect(page).toHaveURL(/\/inscription$/);
  await expect(page).toHaveTitle(/^Vérifiez votre boîte mail · /);
  await expect(page.getByText(email)).toBeVisible();
  expect(adresseDeRetour).toMatch(/\/confirmation$/);

  const renvoyer = page.getByRole("button", {
    name: "Renvoyer l'e-mail de confirmation",
  });
  await renvoyer.click();
  await expect(page.getByRole("status")).toHaveText(
    `Nouvel e-mail envoyé à ${email}.`,
  );

  // Un second renvoi trop rapproché : Supabase Auth refuse, l'écran dit pourquoi.
  await renvoyer.click();
  await expect(page.getByRole("alert")).toHaveText(/Patientez une minute/);

  // Mauvaise adresse : retour au formulaire, focus sur son titre.
  await page.getByRole("link", { name: "Recommencer l'inscription" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Créer un compte" }),
  ).toBeFocused();
  await expect(page).toHaveTitle(/^Créer un compte · /);
});

test("la connexion d'un compte non confirmé l'explique et propose un nouvel e-mail", async ({
  page,
}) => {
  const email = adresse();
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill(
      erreurAuth(400, "email_not_confirmed", "Email not confirmed"),
    ),
  );
  let renvoiDemande: unknown = null;
  await page.route("**/auth/v1/resend**", (route) => {
    renvoiDemande = route.request().postDataJSON();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });

  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(page.getByRole("alert")).toHaveText(/pas encore confirmée/);
  await page
    .getByRole("button", { name: "Renvoyer l'e-mail de confirmation" })
    .click();
  await expect(page.getByRole("status")).toHaveText(
    `Nouvel e-mail envoyé à ${email}.`,
  );
  expect(renvoiDemande).toMatchObject({ type: "signup", email });
});

test("un lien de confirmation expiré propose d'en recevoir un nouveau", async ({
  page,
}) => {
  const email = adresse();
  await page.route("**/auth/v1/resend**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );

  // Ce que Supabase Auth ajoute à l'adresse de retour quand le lien est périmé ou a déjà servi.
  await page.goto(
    "/confirmation#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Ce lien ne fonctionne plus" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Se connecter" })).toBeVisible();

  await page.getByLabel("Adresse e-mail").fill(email);
  await page
    .getByRole("button", { name: "Renvoyer l'e-mail de confirmation" })
    .click();
  await expect(page.getByRole("status")).toHaveText(
    `Nouvel e-mail envoyé à ${email}.`,
  );
});

test("un lien de confirmation valide ouvre la session et mène aux livres", async ({
  page,
  browser,
}) => {
  // Un compte local, inscrit d'un clic : ses jetons sont ceux qu'un lien de confirmation porterait.
  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Créateur de test");
  await page.getByLabel("Adresse e-mail").fill(adresse());
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/livres$/);
  const session = await page.evaluate(() => {
    const cle = Object.keys(localStorage).find((c) =>
      c.endsWith("-auth-token"),
    );
    return JSON.parse(localStorage.getItem(cle ?? "") ?? "null") as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      expires_at: number;
    };
  });

  // Un autre navigateur, sans session : celui où le Créateur ouvre son e-mail.
  const contexte = await browser.newContext();
  const ailleurs = await contexte.newPage();
  const fragment = new URLSearchParams({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: String(session.expires_in),
    expires_at: String(session.expires_at),
    token_type: "bearer",
    type: "signup",
  });
  await ailleurs.goto(`/confirmation#${fragment.toString()}`);
  await expect(ailleurs).toHaveURL(/\/livres$/);
  await expect(
    ailleurs.getByRole("button", { name: "Créer mon premier livre" }),
  ).toBeVisible();
  await contexte.close();
});
