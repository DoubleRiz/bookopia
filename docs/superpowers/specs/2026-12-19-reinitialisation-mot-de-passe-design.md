# Réinitialisation du mot de passe (E3)

Lot L9 · Sécurité & tests. Étape BK-136. Écrans E1 (connexion) et E3 (réinitialisation, `/mot-de-passe`). S'appuie sur BK-119 (configuration de Supabase Auth). Aucune règle de gestion RG ne s'applique : la règle du mot de passe est celle de l'inscription (8 à 128 caractères, et la composition imposée par le projet hébergé).

**Statut : décisions validées par Gautier le 2026-12-19** (une seule adresse, refus d'envoi rapproché masqué).

## Constat

- E3 figure dans les spécifications fonctionnelles (§1, adresse `/mot-de-passe`) et dans le parcours du mémoire (E1 → E3). Le routeur n'a aucune route de réinitialisation, et aucun appel à `resetPasswordForEmail` ou `updateUser` n'existe.
- BK-119 a réglé le projet hébergé : `site_url` et les adresses de retour sont limités à `https://bookopia-silk.vercel.app`, et `secure_password_change` est activé. Supabase Auth accepte n'importe quel chemin sous l'hôte de `site_url` : `/mot-de-passe` est donc accepté sans rien changer en ligne.
- supabase-js est en flux implicite, son réglage par défaut. Le lien de l'e-mail passe par `/auth/v1/verify` puis revient sur l'adresse demandée avec `#access_token=…&type=recovery`. supabase-js ouvre alors la session et efface le fragment. Un lien expiré ou déjà utilisé revient avec `#error=access_denied&error_code=otp_expired`.

## Parcours

1. Sur E1, un lien « Mot de passe oublié ? » mène à `/mot-de-passe`.
2. E3, étape « demande » : le Créateur saisit son adresse. La réponse est toujours la même : « Si un compte existe pour cette adresse, un e-mail vient de partir. »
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

Décision : ce refus est traité comme un envoi réussi, avec le même message. Coût : si le Créateur redemande trop tôt, rien ne part et il ne le sait pas, mais le premier e-mail est déjà en route. La limite par adresse IP (`over_request_rate_limit`) reste affichée : elle ne dit rien du compte.

### 3. Reconnaître la session de récupération

Rien ne distingue une session ouverte par le lien d'une connexion ordinaire une fois le fragment effacé. L'événement `PASSWORD_RECOVERY` de supabase-js n'est émis qu'après l'initialisation, dans un `setTimeout`, donc après le premier loader possible.

Décision : `supabase.ts` lit le fragment de l'adresse **avant** `createClient`. Si `type=recovery` y figure, il le note dans `sessionStorage`. Le loader de E3 attend la session (`getSession`), puis :

| Session | Marque de récupération | Étape affichée |
|---|---|---|
| ouverte | présente | nouveau mot de passe |
| absente | présente | demande, avec « lien expiré » (la marque est effacée) |
| — | absente | demande, avec « lien expiré » si le fragment portait `error_code` |

`sessionStorage` garde la marque si l'onglet est rechargé, et la limite à l'onglet ouvert par le lien. Elle est effacée après l'enregistrement du nouveau mot de passe et à la déconnexion. Une marque forgée (`#type=recovery` sans jeton valide) ne donne rien : sans session, c'est l'étape « demande ».

Alternative écartée : passer supabase-js en flux PKCE. Il faudrait changer le retour de `/confirmation`, déjà testé, et le lien ne marcherait plus s'il est ouvert dans un autre navigateur que celui de la demande.

## Erreurs du nouveau mot de passe

| Code de Supabase Auth | Affichage |
|---|---|
| `weak_password` | Sous le champ : la règle du projet hébergé (message existant) |
| `same_password` | Sous le champ : « Choisissez un mot de passe différent de l'ancien » |
| session absente (lien expiré entre-temps) | Message global : le lien ne fonctionne plus, avec un lien vers une nouvelle demande |
| réseau | Message global existant |

## Tests

- `shared` : schémas `demandeReinitialisationSchema` et `nouveauMotDePasseSchema` (mêmes bornes que l'inscription).
- `web`, unitaire : adresse de retour construite depuis `window.location.origin`, refus d'envoi rapproché masqué, traduction de `same_password`.
- e2e (`e2e/mot-de-passe.spec.ts`), sur Supabase local : parcours complet avec l'e-mail lu dans la boîte de test (Mailpit, port 54324), connexion avec le nouveau mot de passe, ancien refusé, lien réutilisé refusé ; même réponse pour une adresse inconnue ; lien d'erreur `otp_expired`.
- La CI démarrait Supabase sans Mailpit (`-x …,mailpit,…`) : il y est gardé, sinon l'envoi de l'e-mail échoue et le parcours complet ne peut pas lire le lien. Coût : un conteneur de plus au démarrage du job e2e.

## Hors périmètre

- Un SMTP propre sur le projet hébergé : déjà noté dans BK-119. Le SMTP par défaut limite à 2 e-mails par heure.
- Un modèle d'e-mail de réinitialisation en français : le modèle par défaut de Supabase est en anglais. À proposer comme étape à part.
