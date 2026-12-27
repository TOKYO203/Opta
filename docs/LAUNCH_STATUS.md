# OPTA — État du lancement

Date : 27 décembre 2026

## Déployé
- Page publique de présentation sur Cloudflare Workers.
- Route de contrôle `/healthz`.
- Projet Supabase `opta` indépendant, région `ap-south-1`.
- Schéma initial `categories` et `products` avec RLS activé.
- Lecture publique limitée aux catégories actives et produits publiés.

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
