# OPTA — Fil d'actualité de la page d'accueil

**Date :** 28 décembre 2026
**Branche :** `feat/home-feed`
**Migration associée :** `20261228150000_home_feed_publication.sql` (non appliquée)
**Documentation liée :** [PRODUCT_PUBLISHING.md](PRODUCT_PUBLISHING.md), [PRODUCT_IMAGE_MANAGEMENT.md](PRODUCT_IMAGE_MANAGEMENT.md)

## 1. Objectif

La page d'accueil est devenue un fil de publications marketplace : les produits réellement publiés par l'administration y apparaissent automatiquement, avec leur image principale, leur catégorie, leur prix, leur éventuel prix promotionnel, leur description courte, leur disponibilité et les actions **Consulter** et **Ajouter au panier**.

Le loader de la page appelle Supabase avec la clé anon. Il ne sélectionne que les produits `status = 'published'` et la RLS publique ne laisse jamais remonter un brouillon ou un produit suspendu.

## 2. Fonctionnalités

- recherche sur le nom, l'accroche courte et la description ;
- filtrage par catégorie active, avec sélection par slug dans l'URL ;
- tri par nouveauté (`published_at` décroissant) et tri prix croissant/décroissant ;
- pagination serveur de 9 publications par page ;
- compteur réel du nombre de résultats ;
- états de chargement, d'erreur, de base non configurée et de résultat vide ;
- boutons **Consulter** et **Ajouter au panier** sur chaque carte ;
- galerie d'images via les routes média privées mises en place par le lot images ;
- affichage responsive : grille 3 colonnes, 2 colonnes puis 1 colonne.

Les filtres sont dans l'URL (`q`, `categorie`, `tri`, `page`) : ils sont partageables et les liens de pagination les conservent.

## 3. Requête Supabase

`loadHomeFeed` dans `apps/web/app/lib/supabase.ts` :

1. charge les catégories ;
2. résout le slug de catégorie vers un identifiant actif ;
3. interroge `products` avec `status=eq.published`, les filtres, l'ordre et `limit/offset` ;
4. demande `Prefer: count=exact` et lit le total dans `Content-Range` ;
5. transforme `stock_quantity` en booléen `available` et retire le stock exact des données renvoyées à l'interface.

Ordres utilisés :

- nouveauté : `published_at.desc.nullslast,id.desc` ;
- prix croissant : `price_mga.asc.nullslast,published_at.desc.nullslast,id.desc` ;
- prix décroissant : `price_mga.desc.nullslast,published_at.desc.nullslast,id.desc`.

La migration ajoute les droits de lecture publics sur `published_at` et `stock_quantity`, ainsi qu'un index `(status, published_at desc, id desc)` pour le fil.

## 4. Cartes produit

Chaque carte affiche :

- l'image principale `/media/:id` ou l'image externe historique ;
- la catégorie ;
- le nom ;
- la description courte (ou la description à défaut) ;
- le prix courant ;
- le prix barré et la mention « Prix promotionnel » lorsqu'une remise s'applique ;
- la disponibilité : **En stock** ou **Rupture de stock** ;
- le bouton **Consulter** vers la fiche produit ;
- le bouton **Ajouter au panier**, désactivé lorsque le produit est indisponible ou sans prix.

Le panier reste local au navigateur ; le paiement et la livraison ne sont pas ouverts par ce lot. L'ajout au panier met à jour le compteur de l'en-tête via un événement client `opta:cart-updated`.

## 5. Design et états

- héros compact avec recherche et accès rapides aux catégories actives ;
- panneau éditorial sombre rappelant que seules les publications validées sont visibles ;
- barre de filtres lisible avec catégorie et tri ;
- cartes homogènes, image cadrée en 4/3, badges de promotion et de disponibilité ;
- squelettes de chargement pendant les navigations côté client ;
- panneau d'erreur avec bouton **Réessayer** ;
- état vide distinct avec ou sans filtres ;
- pagination avec pages voisines, première/dernière page et boutons précédent/suivant.

## 6. Vérifications

- `npm test` : **48 tests, 48 réussites** ;
- `apps/web/tests/home-feed.test.ts` vérifie l'absence de configuration, la requête `status=eq.published`, la recherche, le filtre catégorie, l'ordre, la pagination, le compteur et l'état d'erreur ;
- le test PostgreSQL/PGlite vérifie la lecture publique de `stock_quantity` et `published_at` ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler ;
- `pglast` : les 14 migrations sont syntaxiquement valides ;
- smoke SSR local avec un Supabase simulé : 12 publications, 9 cartes sur la première page, pagination vers 3 cartes, filtre catégorie, tri prix, images servies en 200 par `/media/:id`, état d'erreur avec **Réessayer** ;
- seuls des produits publiés sont renvoyés par la requête et la RLS publique.

## 7. Limites et prérequis

- appliquer la migration `20261228150000_home_feed_publication.sql` avant le déploiement ;
- la recherche est un `ilike` PostgREST : insensible à la casse, mais pas aux accents et sans moteur plein texte ;
- la pagination est classique, pas un chargement infini ;
- les filtres sont appliqués côté serveur ; un slug de catégorie inconnu ou inactif est ignoré ;
- le tri prix complète le tri par nouveauté, qui reste le tri par défaut ;
- le smoke avec données simulées ne remplace pas une validation contre le projet Supabase hébergé ;
- le paiement et la livraison restent hors périmètre.
