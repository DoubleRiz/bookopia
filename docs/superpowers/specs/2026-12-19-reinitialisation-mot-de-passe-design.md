# Réinitialisation du mot de passe (E3)

Lot L9 · Sécurité & tests. Étape BK-136. Écrans E1 (connexion) et E3 (réinitialisation, `/mot-de-passe`). S'appuie sur BK-119 (configuration de Supabase Auth). Aucune règle de gestion RG ne s'applique : la règle du mot de passe est celle de l'inscription (8 à 128 caractères, et la composition imposée par le projet hébergé).

**Statut : décisions validées par Gautier le 2026-12-19** (une seule adresse, refus d'envoi rapproché masqué).

## Constat

- E3 figure dans les spécifications fonctionnelles (§1, adresse `/mot-de-passe`) et dans le parcours du mémoire (E1 → E3). Le routeur n'a aucune route de réinitialisation, et aucun appel à `resetPasswordForEmail` ou `updateUser` n'existe.
- BK-119 a réglé le projet hébergé : `site_url` et les adresses de retour sont limités à `https://bookopia-silk.vercel.app`, et `secure_password_change` est activé. Supabase Auth accepte n'importe quel chemin sous l'hôte de `site_url` : `/mot-de-passe` est donc accepté sans rien changer en ligne.
- supabase-js est en flux implicite, son réglage par défaut. Le lien de l'e-mail passe par `/auth/v1/verify` puis revient sur l'adresse demandée avec `#access_token=…&type=recovery`. supabase-js ouvre alors la session et efface le fragment. Un lien expiré ou déjà utilisé revient avec `#error=access_denied&error_code=otp_expired`.

## Parcours

1. Sur E1, un lien « Mot de passe oublié ? » mène à `/mot-de-passe`.
2. E3, étape « demande » : le Créateur saisit son adresse. La réponse est toujours la même : « Si un compte existe pour cette adresse, un e-mail va partir. […] Rien reçu d'ici quelques minutes ? Réessayez plus tard. »
3. Le lien de l'e-mail ramène sur `/mot-de-passe`, avec une session de récupération ouverte. E3 passe à l'étape « nouveau mot de passe ».
4. Après l'enregistrement, le Créateur arrive sur ses livres : la session est déjà ouverte.
5. Un lien expiré ou déjà utilisé ramène à l'étape « demande », avec le message : « Ce lien ne fonctionne plus. Demandez-en un nouveau ci-dessous. »

## Décisions

### 1. Une seule adresse pour les deux étapes

| Option | Coût |
|---|---|
| **Retenue : `/mot-de-passe` porte les deux étapes**, choisies par le loader | Conforme aux spécifications. Il faut savoir que la session vient du lien de l'e-mail (§ 3) |
| `/mot-de-passe` et `/mot-de-passe/nouveau` | Plus simple, mais c'est un écart avec les spécifications, à déclarer |

Le titre de l'onglet suit l'étape : « Mot de passe oublié » ou « Nouveau mot de passe ».

### 2. Une seule réponse, refus d'envoi rapproché compris

Supabase Auth répond de la même façon que l'adresse ait un compte ou non. Il y a une exception : il refuse un deuxième e-mail vers une même adresse dans le délai `max_frequency` (60 s en ligne) avec `over_email_send_rate_limit`. Ce délai n'est compté que pour un compte existant. Afficher ce refus révélerait donc l'existence du compte.

Décision : ce refus est traité comme un envoi réussi, avec le même message. La limite par adresse IP (`over_request_rate_limit`) reste affichée : elle ne dit rien du compte.

Coût : le même code sert au quota d'e-mails de tout le projet (2 par heure avec le SMTP par défaut). Quand ce quota est atteint, rien ne part, même pour une première demande, et le Créateur ne le sait pas. Le message ne promet donc pas un envoi : il dit qu'un e-mail « va partir » et invite à réessayer plus tard si rien n'arrive. Un SMTP propre sur le projet hébergé est un prérequis de la mise en ligne de E3 (voir Hors périmètre).

### 3. Reconnaître la session de récupération

Rien ne distingue une session ouverte par le lien d'une connexion ordinaire une fois le fragment effacé. L'événement `PASSWORD_RECOVERY` de supabase-js n'est émis qu'après l'initialisation, dans un `setTimeout`, donc après le premier loader possible.

Décision : `supabase.ts` lit le fragment de l'adresse **avant** `createClient`, seulement si la page s'ouvre sur `/mot-de-passe`. Si `type=recovery` et un `access_token` y figurent, il le note dans `sessionStorage`. Le code `error_code` est gardé pour un seul affichage de E3 : un retour sur E3 plus tard dans l'onglet ne montre plus l'alerte. Le loader de E3 attend la session (`getSession`), puis :

| Session | Marque de récupération | Étape affichée |
|---|---|---|
| ouverte | présente | nouveau mot de passe |
| absente | présente | demande, avec « lien expiré » (la marque est effacée) |
| — | absente | demande, avec « lien expiré » si le fragment portait `error_code` (au premier affichage seulement) |

`sessionStorage` garde la marque si l'onglet est rechargé, et la limite à l'onglet ouvert par le lien. Elle est effacée après l'enregistrement du nouveau mot de passe, à la déconnexion et à la suppression du compte.

La marque ne sert qu'à choisir l'étape : elle n'ouvre aucun droit, puisque `updateUser` exige une session valide. Elle peut survivre au parcours, par exemple si le Créateur quitte E3 sans enregistrer et se reconnecte ensuite dans le même onglet. Coût assumé : un retour sur `/mot-de-passe` propose alors le formulaire du nouveau mot de passe, à un Créateur déjà connecté.

Si Supabase Auth refuse la session au moment d'enregistrer (`session_not_found`, `bad_jwt`, `reauthentication_needed`), supabase-js la garde en local. Elle est donc fermée (`signOut` local) avant de revenir à l'étape « demande », sinon le loader reproposerait le même formulaire en boucle.

Si l'adresse de retour est refusée, Supabase Auth renvoie sur le Site URL, hors de `/mot-de-passe` : la marque n'est pas posée, et le Créateur arrive connecté sur l'accueil, sans E3.

Alternative écartée : passer supabase-js en flux PKCE. Il faudrait changer le retour de `/confirmation`, déjà testé, et le lien ne marcherait plus s'il est ouvert dans un autre navigateur que celui de la demande.

## Erreurs du nouveau mot de passe

| Code de Supabase Auth | Affichage |
|---|---|
| `weak_password` | Sous le champ : la règle du projet hébergé (message existant) |
| `same_password` | Sous le champ : « Choisissez un mot de passe différent de l'ancien » |
| session absente ou refusée (`session_not_found`, `bad_jwt`, `reauthentication_needed`) | Session locale fermée, retour à l'étape « demande » avec « Ce lien ne fonctionne plus » |
| réseau | Message global existant |

## Tests

- `shared` : schémas `demandeReinitialisationSchema` et `nouveauMotDePasseSchema` (mêmes bornes que l'inscription).
- `web`, unitaire : adresse de retour construite depuis `window.location.origin`, refus d'envoi rapproché masqué, traduction de `same_password`, fermeture de la session refusée, lecture du fragment (sur E3 seulement, erreur lue une fois), action de E3.
- e2e (`e2e/mot-de-passe.spec.ts`), sur Supabase local : parcours complet avec l'e-mail lu dans la boîte de test (Mailpit, port 54324), connexion avec le nouveau mot de passe, ancien refusé, lien réutilisé refusé ; même réponse pour une adresse inconnue ; lien d'erreur `otp_expired`.
- La CI démarrait Supabase sans Mailpit (`-x …,mailpit,…`) : il y est gardé, sinon l'envoi de l'e-mail échoue et le parcours complet ne peut pas lire le lien. Coût : un conteneur de plus au démarrage du job e2e.

## Hors périmètre

- Un SMTP propre sur le projet hébergé : déjà noté dans BK-119. Le SMTP par défaut limite à 2 e-mails par heure pour tout le projet ; c'est un prérequis de la mise en ligne de E3 (décision 2).
- Un modèle d'e-mail de réinitialisation en français : le modèle par défaut de Supabase est en anglais. À proposer comme étape à part.
