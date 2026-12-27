# OPTA — État du lancement

Date de mise à jour : 27 décembre 2026

## Adresse et coût
- Adresse publique conservée : https://opta.carabin.workers.dev
- Aucun domaine personnalisé acheté ou configuré.
- Le sous-domaine global Cloudflare reste inchangé afin de ne pas affecter les autres Workers du compte, notamment Optimus.
- Objectif : rester sur les offres gratuites disponibles. Aucun service payant ne sera activé sans validation explicite.

## Production — état à vérifier
- Worker ciblé : `opta`, URL : https://opta.carabin.workers.dev
- Dernier déploiement observé : workflow GitHub Actions `52151524359`, lancé manuellement le 27 décembre 2026 sur le commit `3aa8fe36fed33566d6135020f5b57c2bdae34900`.
- Wrangler a confirmé le déploiement et fourni la version Worker `e632fe94-5874-4b83-b396-fedae389abd9`.
- Le build, le typecheck, le dry-run et la commande de déploiement ont réussi.
- Le smoke test de production a échoué immédiatement sur `GET /healthz` avec HTTP 404. Les autres routes n'ont donc pas été testées par ce workflow.
- La télémétrie Cloudflare a ensuite montré `/healthz`, `/` et `/catalogue` en HTTP 200 sur la version active. Cela ne remplace pas un test synthétique externe de bout en bout.
- Les déploiements front-end du Worker `opta` sont autorisés après fusion vers `main`, CI verte, dry-run réussi et smoke tests post-déploiement, selon `docs/DEVELOPMENT_GUARDRAILS.md`.

## Application web
- React Router SSR, TypeScript et Vite dans `apps/web/`.
- Entrée Worker dédiée : `apps/web/workers/app.ts`, qui définit un endpoint Worker `/healthz`.
- Pages et formulaires présents dans `main` après fusion de la PR #4 : accueil, catalogue, information vendeurs, candidatures vendeur/livreur et confidentialité.
- Les formulaires de candidature ne sont pas opérationnels tant que les variables Supabase ne sont pas configurées et que le schéma/RLS n'a pas été validé.
- La PR #5 (`fix/opta-worker-validation`) exécute les contrôles HTTP sur le runtime Worker local Wrangler, et non sur `vite preview`, qui ne démarrait pas dans le premier essai.
- **CI validée** sur le commit `1fb306d969f9179f7c11ffd37f5b6ec023e961e8` : run GitHub Actions `52162827930` réussi. Le typecheck, le build, le dry-run Cloudflare et les smoke tests locaux des routes sont passés.
- La CI locale verte ne résout pas le 404 de la version déjà déployée en production ; ces deux environnements doivent rester distingués.
- La PR #5 reste en brouillon, non fusionnée.

## Supabase
- Projet Supabase OPTA indépendant : `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Inspection en lecture seule du registre des migrations : seules les quatre migrations du catalogue sont appliquées (`20261227115121`, `20261227120637`, `20261227121614`, `20261227121659`).
- Inspection du catalogue PostgreSQL : seules les tables publiques `categories` et `products` existent actuellement ; RLS est activé sur les deux.
- Politiques observées : lecture des catégories actives et des produits publiés pour `anon` et `authenticated`.
- La migration `20261227163000_add_partner_applications_and_operations.sql` est présente dans le dépôt mais n'est pas appliquée à Supabase.
- Une revue détaillée a été ajoutée dans `docs/SUPABASE_SECURITY_REVIEW.md`. Conclusion : **NO-GO**, migration à ne pas appliquer en l'état.
- Principaux points à résoudre : RLS incomplet sur les tables opérationnelles, absence de modèle d'administration et d'autorisations métier, transitions de statuts non contrôlées, validation qualité non liée à la dernière version soumise, intégrité commande/lignes/COD incomplète, identité des acteurs non vérifiée, anti-spam et conservation des données à préciser, tests des triggers `SECURITY INVOKER` manquants, `updated_at` non automatisé.
- La révocation des privilèges clients dans la migration réduit l'accès immédiat, mais ne remplace pas RLS comme défense en profondeur dans le schéma public exposé.
- Ne pas appliquer la migration et ne pas configurer de secrets Supabase avant revue complète et approbation explicite.
- Aucune Edge Function n'est actuellement déployée (dernier état vérifié).

## Fonctions non disponibles ou non validées
- Authentification applicative et espace client.
- Administration du catalogue et des vendeurs.
- Catalogue connecté et gestion opérationnelle des stocks.
- Panier, commandes, paiement, livraison et suivi.
- Téléversement des images vers Storage.
- Le paiement n'est pas à activer en production sans fournisseur, compte marchand, secrets et validation ; son développement en sandbox fait partie de la préparation de la plateforme.

La vitrine reste un produit de pré-lancement, pas une boutique transactionnelle. Le schéma COD ne signifie pas que les commandes ou les livraisons sont opérationnelles.

## Blocages et contrôles restants
- L'ancien échec de smoke test `/healthz` n'est pas reproduit dans les logs Cloudflare : la version active `e632fe94-5874-4b83-b396-fedae389abd9` a répondu HTTP 200. Une validation HTTP indépendante reste nécessaire.
- Le diagnostic en lecture seule est consigné dans `docs/PRODUCTION_DIAGNOSTIC.md`. Le test HTTP direct depuis l'environnement de cette session a été bloqué par une erreur DNS locale ; aucun redéploiement n'est justifié à ce stade.
- Un ancien événement `/vendeurs` en 404 concerne la version précédente `96d07fb9...` ; son statut sur la version active reste à confirmer.
- Un workflow manuel strictement en lecture seule a été ajouté : `.github/workflows/opta-production-smoke.yml`. Il teste les routes publiques sans déployer ni modifier de données. Il n'a pas encore été exécuté ; l'exécution manuelle doit être lancée depuis GitHub Actions.
- Définir les rôles opérationnels et la matrice de permissions avant de corriger la migration partenaire.
- Une proposition détaillée des rôles, permissions et machines à états est documentée dans `docs/ADMIN_RBAC_AND_STATE_MACHINES.md` (conception uniquement, non implémentée). Elle couvre candidatures, fiches produit, commandes/COD, missions et remboursements.
- Les seuils financiers, cumuls de rôles, politique de stock, preuve de livraison et conservation des données restent à valider avant conception SQL.
- Écrire les tests SQL/RLS et les tests de transitions de statut, puis tester les triggers sous les rôles réels.
- Définir un processus sécurisé pour consulter et traiter les candidatures.
- Revue humaine de l'accessibilité, du responsive design, de la performance réelle et de l'ergonomie mobile encore à effectuer.
- Ne pas annoncer les formulaires comme actifs tant que l'enregistrement réel et la protection des données ne sont pas testés.

## Garde-fous
## Garde-fous — politique actualisée
- Le développement, les commits, les PR et les corrections sont autonomes sur les branches OPTA.
- Le merge vers `main` est autorisé lorsque les conditions de `docs/DEVELOPMENT_GUARDRAILS.md` sont satisfaites.
- Le déploiement manuel du Worker `opta` est autorisé après fusion et contrôles réussis, avec smoke tests post-déploiement.
- Les migrations de production, changements de données, secrets, dépenses, DNS global et ouverture commerciale restent soumis à une validation explicite.
- Ne jamais exposer une clé Supabase service role ou un secret Cloudflare côté navigateur.
- Le Worker Cloudflare `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
- Référence normative complète : `docs/DEVELOPMENT_GUARDRAILS.md`.
