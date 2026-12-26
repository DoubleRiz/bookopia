#!/usr/bin/env bash
# Sauvegarde les données (comptes compris) et les fichiers de Bookopia, puis vérifie la copie.
# La structure n'est pas copiée : elle est dans supabase/migrations/.
# Restauration : docs/architecture.md, « Sauvegarde et restauration ».
#
#   scripts/sauvegarder.sh <dossier>            base locale
#   scripts/sauvegarder.sh <dossier> --remote   projet hébergé lié au dépôt
#
# Le dossier doit être hors du dépôt : la copie contient des données personnelles.
set -euo pipefail

arreter() {
  echo "Échec : $1" >&2
  exit 1
}

if [ $# -lt 1 ] || [ $# -gt 2 ] || [ "${2:---remote}" != "--remote" ]; then
  arreter "usage : scripts/sauvegarder.sh <dossier> [--remote]"
fi
[ -d "$1" ] || arreter "le dossier $1 n'existe pas (disque non branché ?)"

depot="$(cd "$(dirname "$0")/.." && pwd -P)"
destination="$(cd "$1" && pwd -P)"
case "$destination/" in
  "$depot"/*) arreter "la copie contient des données personnelles, choisir un dossier hors du dépôt" ;;
esac

# Lance la CLI Supabase sur la cible choisie. Ses messages ne s'affichent qu'en cas d'échec.
cible="${2:-}"
journal="$(mktemp)"
# Le bash 3.2 de macOS rendrait 0 après un arrêt imprévu : seul le bout du script vaut succès.
reussi=non
trap 'code=$?; rm -f "$journal"; [ "$reussi" = oui ] || [ "$code" -ne 0 ] || code=1; exit "$code"' EXIT
lancer() {
  supabase "$@" --workdir "$depot" ${cible:+"$cible"} 2>"$journal" || {
    cat "$journal" >&2
    arreter "supabase $1 $2"
  }
}

compter() {
  local nombre
  nombre="$(lancer db query --read-only -o csv "$1" | tail -n 1 | tr -d '\r')"
  [[ "$nombre" =~ ^[0-9]+$ ]] || arreter "comptage illisible"
  echo "$nombre"
}

# Lisible par son seul propriétaire. Le nom « incomplete » reste si une étape échoue.
umask 077
date_copie="$(date +%Y-%m-%d_%H%M%S)"
copie="$destination/$date_copie-incomplete"
mkdir "$copie" "$copie/fichiers"

echo "Données…"
lancer db dump --data-only --use-copy \
  -x storage.buckets,storage.objects,storage.buckets_vectors,storage.vector_indexes \
  -f "$copie/donnees.sql" >/dev/null

comptes_attendus="$(compter "select count(*) from auth.users")"
comptes_copies="$(awk '/^COPY "auth"."users" /{dedans=1; next} /^\\\.$/{dedans=0} dedans{n++} END{print n+0}' "$copie/donnees.sql")"
[ "$comptes_copies" -eq "$comptes_attendus" ] ||
  arreter "$comptes_copies comptes copiés, $comptes_attendus dans la base"

for bucket in photos exports; do
  echo "Fichiers : ${bucket}…"
  attendus="$(compter "select count(*) from storage.objects where bucket_id = '$bucket'")"
  mkdir "$copie/fichiers/$bucket"
  # La CLI crée elle-même le sous-dossier du bucket dans fichiers/.
  if [ "$attendus" -gt 0 ]; then
    lancer storage cp -r -j 8 "ss:///$bucket" "$copie/fichiers" --experimental >/dev/null
  fi
  copies="$(find "$copie/fichiers/$bucket" -type f | wc -l | tr -d ' ')"
  [ "$copies" -eq "$attendus" ] ||
    arreter "$copies fichiers copiés dans $bucket, $attendus dans la base"
  echo "  $copies fichiers"
done

mv "$copie" "$destination/$date_copie"
echo "Sauvegarde vérifiée ($comptes_copies comptes) : $destination/$date_copie"
echo "Supprimer les copies de plus de 30 jours (politique de confidentialité)."
reussi=oui
