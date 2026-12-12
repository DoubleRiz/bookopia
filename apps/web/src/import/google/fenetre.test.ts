import { describe, expect, it, vi } from "vitest";
import {
  adresseAutoclose,
  afficherSelecteur,
  caracteristiques,
  type Navigateur,
  reserverFenetre,
} from "./fenetre";

const URI = "https://photos.google.com/picker/s1";

function fausseFenetre(fermee = false) {
  return {
    closed: fermee,
    opener: {} as unknown,
    location: { href: "about:blank" },
    focus: vi.fn(),
    close: vi.fn(),
  };
}

function fauxNavigateur(rendue: ReturnType<typeof fausseFenetre> | null) {
  const open = vi.fn(() => rendue as unknown as Window | null);
  const navigateur: Navigateur = {
    open,
    screenX: 100,
    screenY: 50,
    outerWidth: 1400,
    outerHeight: 900,
  };
  return { navigateur, open };
}

describe("adresseAutoclose", () => {
  it("ajoute /autoclose à l'adresse du sélecteur", () => {
    expect(adresseAutoclose(URI)).toBe(`${URI}/autoclose`);
  });

  it("ne double pas la barre finale", () => {
    expect(adresseAutoclose(`${URI}/`)).toBe(`${URI}/autoclose`);
  });
});

describe("caracteristiques", () => {
  it("centre la fenêtre sur celle de l'application", () => {
    const { navigateur } = fauxNavigateur(null);
    expect(caracteristiques(navigateur)).toBe(
      "popup,width=1000,height=720,left=300,top=140",
    );
  });

  it("ne sort pas de l'écran quand l'application est plus petite", () => {
    const { navigateur } = fauxNavigateur(null);
    expect(
      caracteristiques({ ...navigateur, screenX: 0, outerWidth: 400 }),
    ).toContain("left=0");
  });
});

describe("reserverFenetre", () => {
  it("coupe le lien entre la page de Google et l'application", () => {
    const fenetre = fausseFenetre();
    const { navigateur } = fauxNavigateur(fenetre);
    expect(reserverFenetre(navigateur)).toBe(fenetre);
    expect(fenetre.opener).toBeNull();
  });

  it("rend null quand le navigateur bloque la fenêtre", () => {
    const { navigateur } = fauxNavigateur(null);
    expect(reserverFenetre(navigateur)).toBeNull();
  });
});

describe("afficherSelecteur", () => {
  it("charge le sélecteur dans la fenêtre réservée au clic", () => {
    const reservee = fausseFenetre();
    const { navigateur, open } = fauxNavigateur(null);
    const fenetre = afficherSelecteur(
      URI,
      reservee as unknown as Window,
      navigateur,
    );
    expect(fenetre).toBe(reservee);
    expect(open).not.toHaveBeenCalled();
    expect(reservee.location.href).toBe(`${URI}/autoclose`);
    expect(reservee.focus).toHaveBeenCalled();
  });

  it("ouvre une nouvelle fenêtre si la réservée a été fermée", () => {
    const fermee = fausseFenetre(true);
    const neuve = fausseFenetre();
    const { navigateur, open } = fauxNavigateur(neuve);
    expect(
      afficherSelecteur(URI, fermee as unknown as Window, navigateur),
    ).toBe(neuve);
    expect(open).toHaveBeenCalledOnce();
    expect(neuve.location.href).toBe(`${URI}/autoclose`);
  });

  it("rend null si le navigateur bloque l'ouverture", () => {
    const { navigateur } = fauxNavigateur(null);
    expect(afficherSelecteur(URI, null, navigateur)).toBeNull();
  });
});
