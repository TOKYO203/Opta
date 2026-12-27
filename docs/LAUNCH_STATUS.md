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
- Validation CI n°82 réussie sur la branche `feat/opta-mvp-launch` : typecheck, build, dry-run Wrangler, smoke tests SSR et audit npm (0 vulnérabilité connue au moment du contrôle).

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
- Audit npm du 27 décembre 2026 : 0 vulnérabilité rapportée après mise à jour de Wrangler vers `4.177.0`.
- Le lockfile a été généré et archivé dans l'artefact CI, mais il n'est pas encore versionné dans Git ; l'installation CI utilise donc encore `npm install` et doit être stabilisée avec `npm ci` après ajout du lockfile.
- Les contrôles complémentaires d'accessibilité, de responsive design, de performance réelle et d'ergonomie mobile restent à réaliser.
- La PR #2 reste ouverte et en brouillon ; aucune fusion n'est autorisée sans validation explicite.

## Infrastructure et garde-fous
- Hébergement : Cloudflare Workers.
- Base : Supabase PostgreSQL.
- Les clés secrètes ne sont pas intégrées au code source.
- Aucun domaine ni service payant sans accord explicite.
- Le Worker `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
