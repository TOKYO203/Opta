# OPTA — diagnostic de production Cloudflare

Date : 27 décembre 2026  
Statut : diagnostic en lecture seule — aucun changement de configuration ni déploiement

## Résumé exécutif

Le signalement historique « le smoke test post-déploiement reçoit 404 sur `/healthz` » n'est pas reproduit dans les événements Cloudflare disponibles au 27 décembre 2026.

Les journaux Cloudflare montrent deux réponses HTTP **200** sur `GET /healthz` pour le Worker `opta`, dont une sur la version actuellement déployée `e632fe94-5874-4b83-b396-fedae389abd9`. L'architecture Cloudflare confirme que cette version reçoit 100 % du trafic workers.dev observé par la configuration du déploiement.

Conclusion : **ne pas redéployer pour corriger /healthz sur la seule base de l'ancien échec**. Il faut d'abord relancer un test HTTP indépendant depuis un environnement réseau fonctionnel et vérifier le résultat du workflow historique.

## Éléments vérifiés

### Configuration et version

- Worker : `opta`.
- URL publique conservée : `https://opta.carabin.workers.dev`.
- Déploiement actif consulté en lecture seule : `4a3212c2-dcc2-4e63-a381-b99acaadd340`.
- Version à 100 % : `e632fe94-5874-4b83-b396-fedae389abd9`.
- Workers.dev activé.
- Logs et traces activés.
- Source actuellement présente sur la branche : `apps/web/workers/app.ts`, avec une branche explicite `/healthz` qui renvoie `200`, corps `ok`, `cache-control: no-store` et en-têtes de sécurité.
- Configuration Wrangler : `main = "./workers/app.ts"`.

### Observations de télémétrie Cloudflare

Requête observée sur la version active :

- Route : `GET /healthz`
- Version : `e632fe94-5874-4b83-b396-fedae389abd9`
- Statut : **200**
- Outcome Worker : `ok`
- Ray ID : `a70a57d10dd9ffae`

Une seconde requête `GET /healthz` a aussi renvoyé **200** sur la version `96d07fb9-6e93-4084-a5d5-3e76450d145e`, qui n'est pas la version actuellement indiquée comme active à 100 %.

Autres routes observées sur la version active :
- `GET /` : 200.
- `GET /catalogue` : 200.

Un événement `GET /vendeurs` renvoie 404 sur la version précédente `96d07fb9-6e93-4084-a5d5-3e76450d145e`, avec une erreur interne du routeur React Router (`getInternalRouterError`). Cette observation ne prouve pas que la version active présente encore ce défaut : il faut tester la version active spécifiquement.

## Limites du diagnostic

- Le test HTTP direct depuis l'environnement d'exécution de cette session a échoué avant connexion, avec une erreur de résolution DNS. Il ne permet donc ni de confirmer ni d'infirmer la réponse publique actuelle.
- La télémétrie consultée est disponible et montre des événements récents, mais les journaux ne remplacent pas un test synthétique indépendant de bout en bout.
- La cause exacte de l'ancien échec post-déploiement n'est pas établie. Hypothèses à départager : test exécuté contre une version/URL différente, propagation ou timing du déploiement, ou échec transitoire du test.
- Le 404 historique de `/vendeurs` concerne une version antérieure ; ne pas le confondre avec le signalement `/healthz`.

## Prochaines vérifications sans risque

1. Relancer depuis GitHub Actions un workflow de diagnostic non-déployant qui teste l'URL exacte `https://opta.carabin.workers.dev` et consigne le statut, le corps et le Ray ID pour `/healthz`, `/`, `/catalogue`, `/vendeurs`, `/vendeurs/candidature`, `/livreurs/candidature` et `/confidentialite`.
2. Tester séparément `/vendeurs` sur la version active ; examiner le stack trace complet si un 404 interne persiste.
3. Comparer le résultat avec le smoke test du workflow de déploiement historique.
4. Ne corriger le code qu'après reproduction et test de non-régression.

## Décision

- `/healthz` : **200 observé sur la version active dans les logs Cloudflare** ; validation HTTP indépendante encore nécessaire.
- `/` et `/catalogue` : 200 observés sur la version active.
- `/vendeurs` : ancien 404 observé sur une version précédente ; statut actuel à confirmer.
- Aucun changement de Worker, domaine, compte Cloudflare, secret ou déploiement n'a été effectué.
