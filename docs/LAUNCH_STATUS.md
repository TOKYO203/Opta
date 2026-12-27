# OPTA — État du lancement

Date : 27 décembre 2026

## Adresse et coût
- Adresse publique conservée : https://opta.carabin.workers.dev
- Aucun domaine personnalisé acheté ou configuré.
- Le sous-domaine global Cloudflare reste inchangé afin de ne pas affecter les autres Workers du compte, notamment Optimus.
- Objectif actuel : rester sur les offres gratuites disponibles. Les quotas et éventuels dépassements doivent être surveillés ; aucune offre payante ne sera activée sans validation explicite.

## Déployé
- Page publique de présentation sur Cloudflare Workers.
- Route de contrôle `/healthz`.
- Projet Supabase `opta` indépendant, région `ap-south-1`.
- Schéma initial `categories` et `products` avec RLS activé.
- Lecture publique limitée aux catégories actives et produits publiés.

## Application React Router — en construction
- Squelette React Router v8 SSR, TypeScript et Vite ajouté dans `apps/web/`.
- Entrée Worker dédiée `apps/web/workers/app.ts`, route `/healthz`, shell français et page d'accueil migrée.
- Configuration Cloudflare Vite plugin et observabilité déclarées.
- L'ancien `apps/web/worker.js` est conservé comme référence de la vitrine actuellement déployée.
- Workflow GitHub Actions de validation ajouté : installation des dépendances, génération d'un lockfile temporaire, typecheck, build, dry-run Wrangler et smoke tests HTTP sur la page SSR et `/healthz`.
- **Non validé à ce stade :** le workflow n'a pas encore fourni de résultat ; le lockfile doit être récupéré/revu puis committé, et les tests HTTP locaux restent à effectuer.
- **Non déployé :** l'adresse publique actuelle continue de servir la vitrine statique.

- Privilèges SQL durcis : rôles publics limités à la lecture du catalogue ; aucun droit de mutation, de TRUNCATE ou de TRIGGER.
- Lecture publique limitée aux colonnes nécessaires ; quantité exacte en stock et métadonnées internes masquées.
- Tests SQL sous le rôle `anon` : lecture des colonnes publiques réussie ; lecture de `stock_quantity` refusée comme attendu.
- Historique des migrations réaligné sur les versions réellement enregistrées dans Supabase.
- Advisor sécurité Supabase relancé après durcissement : aucune alerte retournée.

## Non disponible
- Authentification applicative et espace client.
- Administration/catalogue connecté à la base.
- Panier, commandes, paiement, livraison et suivi.
- Téléversement des images vers Storage.
- Gestion de stock opérationnelle.

La page publique est une vitrine de pré-lancement, pas une boutique transactionnelle. Aucun prix, produit ou stock réel n'est simulé. Les fonctions commerciales ne doivent être annoncées qu'après implémentation et tests.

## Infrastructure
- Hébergement : Cloudflare Workers.
- Base : Supabase PostgreSQL.
- Les clés secrètes ne sont pas intégrées au code source.
- Environnement de pré-lancement ; migration versionnée dans `supabase/migrations/`.
- Le Worker `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
