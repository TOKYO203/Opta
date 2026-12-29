# OPTA — Fiche produit

**Date :** 28 décembre 2026
**Branche :** `feat/product-detail`
**Migration associée :** `20261228160000_public_variant_stock.sql` (non appliquée)
**Documentation liée :** [HOME_FEED.md](HOME_FEED.md), [PRODUCT_PUBLISHING.md](PRODUCT_PUBLISHING.md), [PRODUCT_IMAGE_MANAGEMENT.md](PRODUCT_IMAGE_MANAGEMENT.md)

## 1. Objectif

Un visiteur qui ouvre un produit depuis le fil d'actualité ou le catalogue accède à une fiche complète alimentée par la base de données :

- galerie de photos ;
- nom, description courte et description complète ;
- prix et prix promotionnel ;
- stock disponible ;
- variantes avec leur disponibilité ;
- quantité sélectionnable ;
- ajout au panier avec validation ;
- produits similaires de la même catégorie lorsqu'ils existent.

La fiche est servie avec l'en-tête et le pied de page du site, un fil d'Ariane, et reste utilisable sur mobile.

## 2. Chargement et contrôle du produit

`loadProductDetail` dans `apps/web/app/lib/supabase.ts` :

1. valide le slug (minuscules, chiffres et tirets uniquement) avant toute requête ;
2. interroge `products` avec `status=eq.published` **et** `slug=eq.<slug>` ;
3. vérifie que la ligne retournée est bien publiée, que son slug correspond et que son identifiant est un UUID valide ;
4. ne charge les photos, variantes et produits similaires qu'après ces contrôles ;
5. renvoie un résultat générique vide si le produit n'existe pas ou n'est pas publié.

La RLS publique et le filtre `status=eq.published` sont deux barrières indépendantes. Un brouillon, un produit suspendu ou un identifiant invalide ne déclenche aucune requête sur ses images, ses variantes ou ses produits similaires.

La route `/catalogue/:slug` répond **404** pour un produit absent ou non publié, avec le message générique « Ce produit n'existe pas ». Le statut ou l'existence d'un brouillon n'est pas révélé.

## 3. Données affichées

### Galerie

- photos issues de `product_images`, image principale en premier ;
- vignettes cliquables avec état sélectionné ;
- repli sur `cover_image_url` si aucune ligne `product_images` n'est disponible ;
- images publiques servies par `/media/:id`.

### Prix et promotion

- prix courant formaté en ariary ;
- prix de référence barré et badge de remise lorsque `discount_percent > 0` et que `compare_at_price_mga` est supérieur au prix courant ;
- mention explicite « Prix promotionnel ».

### Stock et disponibilité

- `stock_quantity` produit est lu depuis la base publique ;
- affichage « En stock » avec le nombre d'unités, ou « Rupture de stock » ;
- quantité maximale plafonnée par le stock et par la limite du panier (99) ;
- bouton d'ajout désactivé lorsque le produit est indisponible ou sans prix.

### Variantes

Les variantes sont chargées avec `stock_quantity` (nouveau grant de la migration `20261228160000_public_variant_stock.sql`) et affichées avec leur disponibilité. Le SKU et les autres champs internes ne sont pas sélectionnés.

La sélection d'une variante dans le panier et sa déduction dans la commande ne sont pas encore implémentées : la quantité porte sur le produit, dont le stock est la somme de ses variantes. Ce point devra être traité avant d'activer un parcours de commande par variante.

### Quantité et panier

- champ numérique avec boutons − et + ;
- validation d'un entier compris entre 1 et `min(stock, 99)` ;
- contrôle supplémentaire contre la quantité déjà présente dans le panier ;
- ajout de la quantité choisie, avec message de confirmation temporaire ;
- ajout à la wishlist conservé ;
- mise à jour du compteur d'en-tête via l'événement panier.

La validation côté navigateur est destinée au confort d'usage. Le panier reste local et ne constitue pas une source de vérité ; l'éventuelle création de commande devra recalculer prix, stock et quantités côté serveur (le RPC de commande n'est pas branché sur le parcours de paiement).

### Description

La description complète est chargée depuis la base et découpée en paragraphes sur les doubles retours à la ligne. Les retours simples sont préservés.

### Produits similaires

Jusqu'à trois produits publiés de la même catégorie, hors produit courant, sont affichés avec image, nom, prix, disponibilité et lien vers leur fiche. La section n'apparaît que si des données existent.

### Avis

Les avis existants restent lisibles. La publication d'avis est temporairement suspendue et la fiche l'indique ; aucun formulaire trompeur n'est proposé.

## 4. Vérifications

- `npm test` : **48 tests, 48 réussites** ;
- `tests/product-detail.test.ts` : requête filtrée par statut et slug, rejet d'un brouillon même si le serveur simulé le renvoie, rejet d'un slug invalide sans appel réseau, résultat générique pour produit absent, validation des quantités ;
- test PGlite : lecture publique de `stock_quantity` sur les variantes ;
- `pglast` : **14 migrations syntaxiquement valides** ;
- smoke SSR local avec Supabase simulé :
  - le fil contient le lien vers la fiche du produit ;
  - la fiche affiche le nom, les deux paragraphes de description, le prix, la promotion, le stock, les deux variantes, le sélecteur de quantité, le panier, les produits similaires, la galerie et l'en-tête/pied de page ;
  - image servie en `200 image/png` ;
  - un brouillon et un slug absent renvoient `404` avec le message générique, sans nom ni stock du brouillon ;
  - une panne du backend affiche l'état d'erreur avec **Réessayer**.

## 5. Limites et prérequis

- appliquer les migrations `20261228150000_home_feed_publication.sql` et `20261228160000_public_variant_stock.sql` avant le déploiement, ainsi que les migrations antérieures encore non appliquées ;
- les produits similaires se limitent à la même catégorie ;
- la variante n'est pas encore un choix de panier ou de commande ;
- la validation de quantité est côté navigateur ; la validation autoritaire reste à faire dans le futur RPC de commande ;
- le checkout, les commandes, la soumission d'avis et les opérations vendeur restent fermés ;
- smoke local avec un backend simulé, pas avec le projet Supabase hébergé.
