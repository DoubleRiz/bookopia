import { type Browser, expect, type Page, test } from "@playwright/test";
import { MOT_DE_PASSE } from "./parcours";

// Réinitialisation du mot de passe (E1 → E3), sur Supabase local : le vrai e-mail part dans
// la boîte de test de la CLI (Mailpit), d'où le parcours lit le lien.
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const NOUVEAU_MOT_DE_PASSE = "nouveau-parcours-e2e";

const adresse = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@bookopia.test`;

const reponseIdentique = (email: string) =>
  `Si un compte existe pour ${email}, un e-mail va partir. Ouvrez le lien qu'il contient pour choisir un nouveau mot de passe. Rien reçu d'ici quelques minutes ? Réessayez plus tard.`;

// Lien du dernier e-mail reçu par cette adresse. L'envoi est asynchrone : on attend qu'il arrive.
async function lienRecu(email: string): Promise<string> {
  let lien = "";
  await expect
    .poll(
      async () => {
        const recherche = (await (
          await fetch(
            `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
          )
        ).json()) as { messages: { ID: string }[] };
        const dernier = recherche.messages[0];
        if (!dernier) return "";
        const message = (await (
          await fetch(`${MAILPIT}/api/v1/message/${dernier.ID}`)
        ).json()) as { HTML: string };
        lien =
          /href="([^"]*\/auth\/v1\/verify[^"]*)"/
            .exec(message.HTML)?.[1]
            ?.replaceAll("&amp;", "&") ?? "";
        return lien;
      },
      { message: `e-mail de réinitialisation pour ${email}` },
    )
    .not.toBe("");
  return lien;
}

async function inscrire(page: Page, email: string) {
  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Créateur de test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/livres$/);
}

// Une connexion dans un navigateur sans session.
async function seConnecter(
  browser: Browser,
  email: string,
  motDePasse: string,
) {
  const contexte = await browser.newContext();
  const page = await contexte.newPage();
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
  return { contexte, page };
}

test("le Créateur qui a oublié son mot de passe en choisit un nouveau depuis le lien reçu", async ({
  page,
  browser,
}) => {
  const email = adresse();
  await inscrire(page, email);

  // Un autre navigateur, sans session : celui du Créateur qui a oublié son mot de passe.
  const contexte = await browser.newContext();
  const oubli = await contexte.newPage();
  await oubli.goto("/connexion");
  await oubli.getByRole("link", { name: "Mot de passe oublié ?" }).click();

  await expect(oubli).toHaveURL(/\/mot-de-passe$/);
  await expect(oubli).toHaveTitle("Mot de passe oublié · Bookopia");
  await expect(
    oubli.getByRole("heading", { level: 1, name: "Mot de passe oublié" }),
  ).toBeFocused();

  await oubli.getByLabel("Adresse e-mail").fill(email);
  await oubli.getByRole("button", { name: "Recevoir un lien" }).click();
  await expect(oubli.getByRole("status")).toHaveText(reponseIdentique(email));

  // Le lien de l'e-mail ramène sur E3, avec une adresse de retour sur le front.
  const lien = await lienRecu(email);
  expect(new URL(lien).searchParams.get("redirect_to")).toMatch(
    /^http:\/\/localhost:\d+\/mot-de-passe$/,
  );
  await oubli.goto(lien);
  // supabase-js efface le fragment des jetons et laisse un « # » vide.
  await expect(oubli).toHaveURL(/\/mot-de-passe#?$/);
  await expect(oubli).toHaveTitle("Nouveau mot de passe · Bookopia");
  await expect(
    oubli.getByRole("heading", {
      level: 1,
      name: "Choisir un nouveau mot de passe",
    }),
  ).toBeVisible();

  // Un rechargement garde l'étape.
  await oubli.reload();
  const champ = oubli.getByLabel("Nouveau mot de passe");
  await expect(champ).toBeVisible();

  // L'ancien mot de passe est refusé par Supabase Auth.
  await champ.fill(MOT_DE_PASSE);
  await oubli
    .getByRole("button", { name: "Enregistrer le mot de passe" })
    .click();
  await expect(champ).toHaveAttribute("aria-invalid", "true");
  await expect(
    oubli.getByText("Choisissez un mot de passe différent de l'ancien"),
  ).toBeVisible();

  await champ.fill(NOUVEAU_MOT_DE_PASSE);
  await oubli
    .getByRole("button", { name: "Enregistrer le mot de passe" })
    .click();
  await expect(oubli).toHaveURL(/\/livres$/);
  await contexte.close();

  // Le nouveau mot de passe ouvre la session, l'ancien ne l'ouvre plus.
  const avecNouveau = await seConnecter(browser, email, NOUVEAU_MOT_DE_PASSE);
  await expect(avecNouveau.page).toHaveURL(/\/livres$/);
  await avecNouveau.contexte.close();

  const avecAncien = await seConnecter(browser, email, MOT_DE_PASSE);
  await expect(avecAncien.page.getByRole("alert")).toHaveText(
    "Adresse e-mail ou mot de passe incorrect",
  );
  await avecAncien.contexte.close();

  // Le lien a déjà servi : il ramène à la demande, avec un message sans détail technique.
  const ailleurs = await browser.newContext();
  const reutilise = await ailleurs.newPage();
  await reutilise.goto(lien);
  await expect(reutilise).toHaveURL(/\/mot-de-passe/);
  await expect(reutilise.getByRole("alert")).toHaveText(
    /Ce lien ne fonctionne plus/,
  );
  await expect(
    reutilise.getByRole("button", { name: "Recevoir un lien" }),
  ).toBeVisible();
  await ailleurs.close();
});

test("la réponse est la même pour une adresse sans compte", async ({
  page,
}) => {
  const email = adresse();
  await page.goto("/mot-de-passe");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir un lien" }).click();
  await expect(page.getByRole("status")).toHaveText(reponseIdentique(email));
});

test("un lien expiré propose d'en demander un nouveau, sans détail technique", async ({
  page,
}) => {
  // Ce que Supabase Auth ajoute à l'adresse de retour quand le lien est périmé ou a déjà servi.
  await page.goto(
    "/mot-de-passe#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
  );
  await expect(page.getByRole("alert")).toHaveText(
    "Ce lien ne fonctionne plus : il a expiré ou a déjà servi. Demandez-en un nouveau ci-dessous.",
  );
  await expect(page.getByText(/otp_expired|invalid/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Se connecter" })).toBeVisible();
});
