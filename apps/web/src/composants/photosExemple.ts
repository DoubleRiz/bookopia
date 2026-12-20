import chat from "../assets/exemples/chat.webp";
import chiot from "../assets/exemples/chiot.webp";
import corgi from "../assets/exemples/corgi.webp";
import enfant from "../assets/exemples/enfant.webp";
import gateau from "../assets/exemples/gateau.webp";
import gondole from "../assets/exemples/gondole.webp";
import paris from "../assets/exemples/paris.webp";
import rome from "../assets/exemples/rome.webp";
import venise from "../assets/exemples/venise.webp";
import type { PhotoExemple } from "./donneesApercuModele";

// Les photos qui remplissent les aperçus de modèle, servies avec l'application.
// Dimensions réelles des fichiers : l'aperçu les recadre comme le ferait l'éditeur.
export const PHOTOS_EXEMPLE: PhotoExemple[] = [
  { id: "venise", url: venise, largeur_px: 465, hauteur_px: 345 },
  { id: "paris", url: paris, largeur_px: 194, hauteur_px: 192 },
  { id: "rome", url: rome, largeur_px: 194, hauteur_px: 89 },
  { id: "gondole", url: gondole, largeur_px: 194, hauteur_px: 93 },
  { id: "enfant", url: enfant, largeur_px: 208, hauteur_px: 220 },
  { id: "gateau", url: gateau, largeur_px: 208, hauteur_px: 220 },
  { id: "chiot", url: chiot, largeur_px: 190, hauteur_px: 127 },
  { id: "corgi", url: corgi, largeur_px: 89, hauteur_px: 127 },
  { id: "chat", url: chat, largeur_px: 89, hauteur_px: 127 },
];
