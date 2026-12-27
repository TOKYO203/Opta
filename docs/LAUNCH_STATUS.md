# OPTA — État du lancement

Date de mise à jour : 27 décembre 2026

## Adresse et coût
- Adresse publique conservée : https://opta.carabin.workers.dev
- Aucun domaine personnalisé acheté ou configuré.
- Le sous-domaine global Cloudflare reste inchangé afin de ne pas affecter les autres Workers du compte, notamment Optimus.
- Objectif actuel : rester sur les offres gratuites disponibles. Les quotas et éventuels dépassements doivent être surveillés ; aucune offre payante ne sera activée sans validation explicite.

## Production actuellement déployée
- Worker Cloudflare `opta` actif sur `https://opta.carabin.workers.dev`.
- Déploiement vérifié le 27 décembre 2026 sur le commit `9ea903042440ccb6f76597fba82f30fc2da1e214`.
- Routes `/`, `/catalogue` et `/healthz` vérifiées après déploiement.
- La vitrine actuellement déployée est une application React Router SSR.
- Le workflow de validation a réussi : typecheck, build, dry-run Wrangler et smoke tests SSR.

## Application web
- React Router v8 SSR, TypeScript et Vite dans `apps/web/`.
- Entrée Worker dédiée `apps/web/workers/app.ts`.
- Page d'accueil et page catalogue de pré-lancement.
- En-têtes de sécurité appliqués par le Worker : nosniff, referrer-policy, frame-options et permissions-policy.
- Le Worker conserve une route `/healthz` non mise en cache.
- Le workflow de production est désormais prévu pour un déclenchement manuel uniquement ; une approbation explicite est requise avant chaque lancement.

## Supabase
- Projet Supabase `opta` indépendant, région `ap-south-1`.
- Schéma initial `categories` et `products` avec RLS activé.
- Lecture publique limitée aux catégories actives et produits publiés.
- Privilèges SQL publics limités à la lecture du catalogue ; aucun droit public de mutation, TRUNCATE ou TRIGGER.
- Lecture publique limitée aux colonnes nécessaires ; quantité exacte en stock et métadonnées internes masquées.
- Historique des migrations versionné dans `supabase/migrations/`.

## Non disponible
- Authentification applicative et espace client.
- Administration/catalogue connecté à la base.
- Panier, commandes, paiement, livraison et suivi.
- Téléversement des images vers Storage.
- Gestion de stock opérationnelle.

La page publique est une vitrine de pré-lancement, pas une boutique transactionnelle. Aucun prix, produit ou stock réel n'est simulé. Les fonctions commerciales ne doivent être annoncées qu'après implémentation et tests.

## Audit technique en cours
- Quatre vulnérabilités npm de sévérité élevée ont été signalées à l'installation ; dépendances concernées à identifier.
- Le lockfile npm n'est pas encore versionné.
- Contrôles complémentaires d'accessibilité, de sécurité, de responsive design et de performance à réaliser.
- La PR #2 reste ouverte et en brouillon ; aucune fusion n'est autorisée sans validation explicite.

## Infrastructure et garde-fous
- Hébergement : Cloudflare Workers.
- Base : Supabase PostgreSQL.
- Les clés secrètes ne sont pas intégrées au code source.
- Aucun domaine ni service payant sans accord explicite.
- Le Worker `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
