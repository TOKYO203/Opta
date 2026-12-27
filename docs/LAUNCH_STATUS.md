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
- Le workflow CI précédent testait `/healthz` via `vite preview`. Or Vite Preview sert l'application SSR et n'exécute pas l'entrée Worker Cloudflare : ce contrôle était placé dans le mauvais environnement.
- Une branche de correction `fix/opta-worker-validation` sépare maintenant les smoke tests SSR des tests du Worker local avec Wrangler, ajoute le contrôle du Worker sur les pushs de `main`, et conserve le contrôle des en-têtes de sécurité dans le test Worker. Cette correction est en attente de CI et de revue ; elle n'est pas fusionnée.

## Supabase
- Projet Supabase OPTA indépendant : `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Migrations appliquées observées précédemment : schéma catalogue initial, index de catégorie, restriction des droits publics à la lecture et limitation des colonnes publiques.
- La migration `20261227163000_add_partner_applications_and_operations.sql` est présente dans le dépôt mais n'est pas appliquée à Supabase.
- Elle ajoute les candidatures, profils vendeurs, soumissions produits, contrôles qualité, commandes COD, remboursements, missions de livraison et événements d'audit.
- Revue SQL à poursuivre avant application : vérifier les privilèges effectifs des rôles d'administration et les fonctions de trigger, les transitions d'état, les règles de validation et le processus de traitement administratif. Les tables opérationnelles n'ont pas encore de workflow d'administration livré.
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
- Exécuter et examiner la CI de la branche `fix/opta-worker-validation`. Le smoke test Wrangler local doit confirmer le comportement réel du Worker.
- Après validation du Worker local, préparer un diagnostic de production sans redéployer.
- Terminer la revue SQL/RLS de la migration partenaire avant toute application.
- Définir un processus d'administration sécurisé pour consulter et traiter les candidatures.
- Revue humaine de l'accessibilité, du responsive design, de la performance réelle et de l'ergonomie mobile encore à effectuer.
- Ne pas annoncer les formulaires comme actifs tant que l'enregistrement réel et la protection des données ne sont pas testés.

## Garde-fous
- Aucun merge sans validation explicite.
- Aucun déploiement de production sans approbation explicite.
- Aucun domaine ni service payant sans accord explicite.
- Ne jamais exposer une clé Supabase service role ou un secret Cloudflare côté navigateur.
- Le Worker Cloudflare `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
