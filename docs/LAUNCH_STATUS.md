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
- La disponibilité actuelle des routes publiques n'a pas pu être vérifiée indépendamment depuis cette session. Ne pas présenter la production comme validée.
- Aucun nouveau déploiement ne doit être déclenché sans approbation explicite.

## Application web
- React Router SSR, TypeScript et Vite dans `apps/web/`.
- Entrée Worker dédiée : `apps/web/workers/app.ts`, qui définit un endpoint Worker `/healthz`.
- Pages et formulaires présents dans `main` après fusion de la PR #4 : accueil, catalogue, information vendeurs, candidatures vendeur/livreur et confidentialité.
- Les formulaires de candidature ne sont pas opérationnels tant que les variables Supabase ne sont pas configurées et que le schéma/RLS n'a pas été validé.
- La PR #5 (`fix/opta-worker-validation`) corrige le dispositif de test : le premier essai a montré que `vite preview` ne démarrait pas le serveur attendu pour ce build Cloudflare (connexion refusée sur 127.0.0.1:4173). Le contrôle des routes a donc été regroupé sur le runtime Worker local Wrangler, qui exécute réellement `apps/web/workers/app.ts`.
- Le nouveau test couvre `/healthz`, ses en-têtes de sécurité, puis les routes accueil, catalogue, vendeurs, candidatures et confidentialité. La nouvelle exécution CI est attendue ; aucune validation n'est acquise à ce stade.
- La PR #5 reste en brouillon, non fusionnée.

## Supabase
- Projet Supabase OPTA indépendant : `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Migrations appliquées observées précédemment : schéma catalogue initial, index de catégorie, restriction des droits publics à la lecture et limitation des colonnes publiques.
- La migration `20261227163000_add_partner_applications_and_operations.sql` est présente dans le dépôt mais n'est pas appliquée à Supabase.
- Elle ajoute les candidatures, profils vendeurs, soumissions produits, contrôles qualité, commandes COD, remboursements, missions de livraison et événements d'audit.
- Revue statique initiale de la migration :
  - RLS est activé uniquement sur `seller_applications` et `courier_applications`. Les autres tables n'ont pas RLS activé ; leurs privilèges sont néanmoins révoqués pour `public`, `anon` et `authenticated`. Il faut vérifier les privilèges effectifs des rôles d'exploitation et d'administration avant ouverture.
  - Aucun droit de lecture ou de mise à jour n'est accordé aux rôles `anon` et `authenticated` sur les tables opérationnelles. Le modèle d'accès administrateur n'est donc pas livré par cette migration.
  - Les triggers `require_approved_seller_application`, `require_approved_courier_application` et `require_approved_quality_check` sont en `SECURITY INVOKER` et interrogent des tables protégées. Leur comportement doit être testé sous les rôles exacts qui effectueront les opérations, plutôt que supposé fonctionnel.
  - Les statuts sont limités à des valeurs autorisées, mais les transitions métier ne sont pas séquencées : la migration ne bloque pas à elle seule des sauts d'état non autorisés.
  - Les fonctions de trigger ne couvrent pas l'ensemble des contrôles opérationnels attendus (notamment les permissions et le parcours d'administration).
- Conclusion : migration non prête pour application. Préparer des tests SQL avec rôles anon/authenticated/service_role et une matrice de transitions avant toute correction définitive.
- Ne pas appliquer la migration et ne pas configurer de secrets Supabase avant revue complète et approbation explicite.
- Aucune Edge Function n'est actuellement déployée (dernier état vérifié).

## Fonctions non disponibles ou non validées
- Authentification applicative et espace client.
- Administration du catalogue et des vendeurs.
- Catalogue connecté et gestion opérationnelle des stocks.
- Panier, commandes, paiement, livraison et suivi.
- Téléversement des images vers Storage.
- Le paiement reste volontairement hors périmètre pour le moment.

La vitrine reste un produit de pré-lancement, pas une boutique transactionnelle. Le schéma COD ne signifie pas que les commandes ou les livraisons sont opérationnelles.

## Blocages et contrôles restants
- Diagnostiquer pourquoi la version Worker déployée renvoie 404 sur `/healthz`, alors que la route existe dans `apps/web/workers/app.ts`. La cause n'est pas encore établie.
- Vérifier le nouveau run CI de la PR #5 ; le test Wrangler local doit confirmer le comportement réel du Worker.
- Après validation du Worker local, préparer un diagnostic de production sans redéployer.
- Construire une matrice de tests SQL/RLS et un modèle d'administration sécurisé avant application de la migration partenaire.
- Définir un processus sécurisé pour consulter et traiter les candidatures.
- Revue humaine de l'accessibilité, du responsive design, de la performance réelle et de l'ergonomie mobile encore à effectuer.
- Ne pas annoncer les formulaires comme actifs tant que l'enregistrement réel et la protection des données ne sont pas testés.

## Garde-fous
- Aucun merge sans validation explicite.
- Aucun déploiement de production sans approbation explicite.
- Aucun domaine ni service payant sans accord explicite.
- Ne jamais exposer une clé Supabase service role ou un secret Cloudflare côté navigateur.
- Le Worker Cloudflare `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
