# Catalogue de démonstration OPTA

> État au 29 décembre 2026 : la migration et le seed sont **appliqués en production** et le Worker `opta` a été déployé avec le nouveau code. La production contient 9 catégories, 58 produits de démonstration et 58 images, tous marqués `is_demo = true` ; aucun produit réel n'est publié. Le nettoyage avant lancement reste obligatoire (voir la section 6).

## 1. Objectif

Le catalogue de démonstration montre à quoi ressemble OPTA avec des produits et des catégories réalistes, sans jamais faire croire qu'il s'agit de marchandises réellement disponibles.

Il s'agit de **données fictives explicitement identifiées** :

- les neuf catégories (`Smartphones`, `Électronique`, `Informatique`, `Accessoires`, `Mode`, `Maison`, `Électroménager`, `Beauté`, `Sports et loisirs`) sont créées par le seed ;
- les 58 produits sont marqués `is_demo = true` ;
- les produits fictifs portent un badge « Démo » sur les cartes, la fiche produit et le back-office ;
- les pages d'accueil, catalogue et fiche produit affichent une notice « Mode démonstration » ;
- aucun paiement, aucune commande réelle et aucun avis inventé ne sont activés.

## 2. Isolation et sécurité

La migration `supabase/migrations/20261229130000_marketplace_demo_catalogue.sql` ajoute :

- `products.is_demo boolean not null default false` ;
- `products.is_featured boolean not null default false` ;
- `admin_set_product_flags(uuid, boolean, boolean)` : RPC administrateur, permission `products.write`, journalisation `product_flags_updated` ;
- `admin_delete_demo_products(boolean)` : suppression uniquement des produits `is_demo = true`, confirmation obligatoire, retour des chemins d'images pour nettoyage Storage ;
- `prevent_demo_product_order()` : trigger sur `order_items` qui refuse toute commande contenant un produit de démonstration ;
- `public_seller_display_name(uuid)` : lecture publique limitée au nom d'un vendeur actif ayant au moins un produit publié ;
- les droits de lecture publics nécessaires sur `is_demo`, `is_featured` et `seller_profile_id`.

Le trigger est la dernière barrière : même si le panier ou une requête directe tente de commander un produit fictif, l'insertion de la ligne de commande échoue et la transaction est annulée. Le checkout reste par ailleurs désactivé par défaut.

Les RPC de suppression et de flags sont réservées aux administrateurs disposant de `products.write`. Les clients authentifiés et anonymes ne peuvent pas les appeler.

## 3. Fichiers du catalogue

| Fichier | Rôle |
| --- | --- |
| `supabase/migrations/20261229130000_marketplace_demo_catalogue.sql` | Schéma, RPC, trigger et droits. **Non appliquée.** |
| `supabase/seed/demo_catalogue.sql` | Seed des 9 catégories, 58 produits et 58 images. **Non appliqué.** |
| `supabase/seed/demo_catalogue.json` | Manifeste source des produits et des crédits d'images. |
| `scripts/build_demo_catalogue.py` | Reconstruit les images recadrées, le SQL et les crédits depuis le manifeste. |
| `apps/web/public/demo/*.jpg` | 58 visuels carrés 1000 × 1000 px servis par le Worker. |
| `docs/DEMO_CATALOGUE_ASSETS.md` | Crédits et licences des visuels. |

Les visuels sont issus de fichiers **CC0 ou du domaine public** de Wikimedia Commons (principalement les collections Unsplash, Pexels et Pixabay, ainsi que quelques objets muséaux du domaine public). Ils sont recadrés au carré et, pour quelques marques trop visibles, légèrement flous. Le détail figure dans `docs/DEMO_CATALOGUE_ASSETS.md`. Certains visuels montrent des produits ou des marques réelles à titre d'illustration : ils ne représentent pas des produits commercialisés par OPTA.

## 4. Appliquer la migration et le seed

Ces opérations nécessitent l'accord explicite du propriétaire et ne doivent pas être exécutées depuis une simple demande de développement.

1. Vérifier que les tests, le typecheck, le build et les contrôles SQL sont verts sur le commit candidat.
2. Appliquer d'abord la migration `20261229130000_marketplace_demo_catalogue.sql` sur le projet Supabase OPTA (`qnozqojflnbrbzphcbvb`).
3. Appliquer ensuite `supabase/seed/demo_catalogue.sql` avec le processus Supabase approuvé (SQL éditeur, `psql` ou runner interne).
4. Vérifier : 9 catégories, 58 produits `is_demo = true`, 58 images, 5 produits mis en avant, 58 produits publiés, aucun produit réel.
5. Déployer le Worker `opta` uniquement après validation de la migration et du seed.
6. Contrôler `/`, `/catalogue`, une fiche produit, la recherche, les filtres, les tris et le back-office.

Le seed est idempotent : il utilise `on conflict (slug) do nothing` et ne recrée pas une image déjà rattachée. Le rejouer ne doit pas augmenter les compteurs.

## 5. Gestion administrateur

Dans `/admin/produits` :

- filtre **Nature** : `Tous`, `Produits réels`, `Produits de démonstration` ;
- badges **Démo** et **Mis en avant** sur chaque ligne ;
- encart de nettoyage indiquant le nombre de produits de démonstration ;
- suppression en masse avec case de confirmation et double contrôle serveur (`p_confirmed`) ;
- suppression des objets Storage associés aux chemins retournés par la RPC ;
- la suppression en masse ne touche jamais les produits `is_demo = false`.

Dans la fiche d'un produit :

- section **Options d'affichage** avec les cases « Produit de démonstration » et « Mettre en avant sur la page d'accueil » ;
- décocher « Produit de démonstration » uniquement après avoir remplacé le contenu fictif par un contenu réel vérifié ;
- les modifications sont journalisées.

## 6. Nettoyage avant lancement

Le lancement commercial reste **NO-GO** tant que le catalogue de démonstration n'a pas été retiré.

Procédure recommandée :

1. Supprimer les produits de démonstration via `/admin/produits` (filtre Nature = Démonstration, case de confirmation). Vérifier que le compteur retombe à 0.
2. Vérifier en base qu'il ne reste aucun produit `is_demo = true` ni aucune image de démonstration.
3. Retirer les fichiers `apps/web/public/demo/*.jpg`, `supabase/seed/demo_catalogue.sql`, `supabase/seed/demo_catalogue.json`, `scripts/build_demo_catalogue.py` et le présent guide de crédits si le catalogue n'est plus utilisé.
4. Conserver la migration : les colonnes `is_demo`/`is_featured` et le trigger restent utiles comme garde-fou. Une future donnée fictive ne pourra pas être commandée.
5. Mettre à jour `docs/LAUNCH_STATUS.md`, `docs/DEMO_CATALOGUE_ASSETS.md` et les tests associés.
6. Redéployer le Worker et vérifier que les routes `/demo/*`, les badges et les notices de démonstration ont disparu.
7. Ne publier les premiers produits réels qu'après validation humaine explicite.

La RPC de suppression ne supprime pas les fichiers statiques `/demo` : ils sont servis par le Worker et doivent être retirés du dépôt puis du déploiement.

## 7. Tests

- `apps/web/tests/demo-seed-db.test.ts` applique toutes les migrations dans PGlite, exécute le seed deux fois, vérifie les compteurs, les prix, les remises, les catégories, les images principales et l'absence de produits réels ;
- `apps/web/tests/product-publishing-db.test.ts` vérifie les flags, la permission administrateur, la lecture publique et la suppression en masse sans toucher aux produits réels ;
- `apps/web/tests/orders-db.test.ts` vérifie qu'une commande contenant un produit de démonstration est refusée par le trigger ;
- `apps/web/tests/sql-contracts.test.ts` vérifie les droits, le `search_path` et l'absence d'exposition des fonctions trigger.

## 8. Limites connues

- la migration et le seed sont appliqués en production depuis le 29 décembre 2026 ; les produits de démonstration restent à retirer avant lancement ;
- les visuels sont des photos de stock CC0/PD et non des photos des produits fictifs ;
- certains visuels peuvent montrer des marques réelles à titre illustratif ;
- le seed ne crée pas de commandes, d'avis, de vendeurs ni de paiements ;
- le checkout reste désactivé ;
- la suppression en masse ne nettoie pas les fichiers statiques `/demo` (voir la procédure de nettoyage).
