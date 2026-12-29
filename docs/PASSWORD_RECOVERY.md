# Récupération du mot de passe OPTA

## Symptôme observé

- Email de récupération Supabase reçu et lien cliqué.
- Le lien `/auth/v1/verify` a accepté le jeton de récupération (connexion implicite réussie), mais le navigateur a été redirigé vers la racine `https://opta.carabin.workers.dev` au lieu de `/definir-mot-de-passe`.
- La page d'accueil s'affichait sans formulaire de nouveau mot de passe ; le jeton de récupération était donc présent dans le fragment d'URL de l'accueil, que l'ancienne page ignorait.
- Une seconde ouverture du même lien a échoué avec `One-time token not found` (lien déjà consommé).

## Cause

Les journaux Auth ont montré que le lien généré utilisait :

`redirect_to=https://opta.carabin.workers.dev`

Le code de `/mot-de-passe-oublie` demandait bien `https://opta.carabin.workers.dev/definir-mot-de-passe`, mais Supabase a utilisé l'URL de site par défaut. L'application n'avait aucun traitement du fragment de récupération sur la racine.

## Correctif

- `apps/web/app/lib/recovery.ts` : lecture des paramètres de fragment/requête, détection des jetons `recovery`/`invite` et des erreurs Auth, calcul de la route de secours, messages explicites.
- `apps/web/app/components/auth-recovery-redirect.tsx` : composant client monté dans `root.tsx` ; sur toute page autre que `/definir-mot-de-passe`, un fragment de récupération est redirigé vers `/definir-mot-de-passe` en conservant le fragment.
- `apps/web/app/routes/set-password.tsx` :
  - lit les jetons ou l'erreur depuis le fragment/la requête, puis retire immédiatement le fragment de l'URL avec `history.replaceState` ;
  - affiche le formulaire nouveau mot de passe + confirmation uniquement avec des jetons valides ;
  - sur un lien expiré/déjà utilisé, affiche « Ce lien de réinitialisation est expiré ou a déjà été utilisé… » avec un lien vers `/mot-de-passe-oublie` ;
  - pour une récupération, après `PUT /auth/v1/user` avec `{ password }` (équivalent REST de `supabase.auth.updateUser({ password })`), redirige vers `/connexion?reset=success` sans créer de session automatique ;
  - le parcours d'invitation conserve la connexion automatique et la destination par rôle.
- `apps/web/app/routes/login.tsx` : affiche le message de succès après la définition du mot de passe et permet de se connecter avec le nouveau mot de passe.
- `apps/web/app/lib/auth.ts` : `requestPasswordRecovery` centralise l'appel `/auth/v1/recover` avec le `redirect_to` dédié ; `setPasswordWithSession` reste l'appel sécurisé de mise à jour avec `Authorization: Bearer <access_token>`.

## Sécurité

- Aucun jeton n'est affiché ou journalisé ; le fragment est retiré de l'URL avant l'affichage du formulaire.
- Les jetons ne sont envoyés qu'à l'action serveur de même origine puis à Supabase Auth en HTTPS.
- La récupération ne définit pas de cookies de session ; l'utilisateur doit se reconnecter avec le nouveau mot de passe.
- Les rôles administrateur n'ont pas été modifiés et OPTIMUS n'a pas été touché.

## Tests

- `npm run check` : **94 tests, 94 réussites**, typecheck, build et `wrangler deploy --dry-run` réussis.
- Tests ajoutés dans `apps/web/tests/security-access.test.ts` : `redirect_to` dédié, redirection du fragment depuis la racine, messages de lien expiré, montage du composant racine, succès vers la connexion, absence d'auto-connexion en récupération.
- Test de production avec un compte de test (rôle client, supprimé ensuite) :
  1. connexion au compte de test ;
  2. ouverture d'une URL de récupération avec fragment `type=recovery` sur la racine ;
  3. redirection automatique vers `/definir-mot-de-passe`, formulaire présent, fragment retiré de l'URL ;
  4. définition d'un nouveau mot de passe, redirection vers `/connexion?reset=success`, message de succès, aucune cookie de session créée ;
  5. connexion réussie avec le nouveau mot de passe ;
  6. ouverture d'un fragment d'erreur `otp_expired`, message explicite et lien « Demander un nouveau lien ».
- Nettoyage : le compte de test et son profil/identité ont été supprimés ; seul le compte administrateur reste.

## Configuration Supabase recommandée

Le correctif applicatif gère le repli vers la racine. Pour que le lien de l'email arrive directement sur la route de réinitialisation, ajouter dans Supabase Auth :

- Authentication → URL Configuration → Site URL : `https://opta.carabin.workers.dev`
- Redirect URLs : `https://opta.carabin.workers.dev/definir-mot-de-passe`

Cette modification de configuration n'est pas indispensable au fonctionnement actuel : la racine redirige désormais vers le formulaire.

## État

- Correctif déployé le 29 décembre 2026 : commit `37da016`, run de production `52503825816` réussi.
- Le propriétaire peut demander un nouvel email de récupération ; l'ancien lien est déjà consommé.
