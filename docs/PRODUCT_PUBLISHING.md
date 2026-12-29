# OPTA — Publication de produits

**Date :** 28 décembre 2026
**Branche :** `feat/product-publishing`
**Migration associée :** `20261228140000_product_publishing.sql`
**État :** implémenté et validé localement ; migration non appliquée, aucun déploiement.

## 1. Objectif

Le back-office permet de créer un produit complet, avec plusieurs photos, une réduction, des variantes et un statut de publication contrôlé côté serveur. Un produit publié est immédiatement lisible par le catalogue public et sa fiche produit.

Le parcours est accessible depuis :

- le bouton **Publier un produit** du tableau de bord et de la liste des produits ;
- `/admin/produits/nouveau` ;
- `/admin/produits/:id` pour la modification et le suivi de publication.

## 2. Parcours de publication

1. L'administrateur clique sur **Publier un produit**.
2. Il ajoute une ou plusieurs photos (JPEG, PNG, WebP ou AVIF, 5 Mo maximum par photo et 20 Mo maximum par envoi).
3. Il saisit le titre, une accroche courte facultative et la description.
4. Il définit le prix normal en MGA et une réduction éventuelle de 0 à 90 %.
5. Il choisit la catégorie active, le type (article ou kit) et l'origine.
6. Il définit le stock, ou ajoute des variantes avec leur stock.
7. L'aperçu se met à jour en direct pendant la saisie.
8. Il enregistre en brouillon ou publie immédiatement.

L'aperçu utilise les données saisies dans le navigateur ; l'enregistrement réel passe ensuite par le serveur, qui applique les mêmes contrôles.

## 3. Statuts et actions

| Statut / action | Effet |
|---|---|
| `draft` | Produit enregistré mais absent du catalogue public |
| `published` | Produit visible dans le catalogue |
| `approved` | Produit validé mais retiré du catalogue après dépublication |
| `archived` | Produit archivé, conservé dans l'administration |
| `suspended` | Produit suspendu |
| `in_review`, `needs_changes` | Statuts de contrôle disponibles dans l'administration |

Actions disponibles sur la fiche :

- **Enregistrer les modifications** : conserve le statut courant ;
- **Publier** : passe le produit en `published` ;
- **Dépublier** : passe un produit publié en `approved` ;
- **Archiver** : passe le produit en `archived` après confirmation ;
- **Supprimer définitivement** : supprime le produit et ses photos/variantes, avec case de confirmation et contrôle serveur `p_confirmed`.

Le statut final est décidé par les RPC serveur ; il n'est jamais accepté comme simple valeur de confiance du navigateur.

## 4. Modèle de données

La migration ajoute :

- `products.discount_percent` : réduction entière de 0 à 90 ;
- `products.compare_at_price_mga` : prix de référence avant réduction ;
- `product_images` : plusieurs photos par produit, avec ordre et couverture ; `url` contient un chemin Storage privé ou une URL externe historique ;
- `product_variants` : nom, référence facultative et stock par variante.

Calcul appliqué par le serveur :

- avec réduction : `compare_at_price_mga = prix normal`, `price_mga = arrondi(prix normal × (100 - réduction) / 100)` ;
- sans réduction : `price_mga = prix normal`, `compare_at_price_mga = NULL` ;
- si des variantes existent, le stock du produit est la somme des stocks des variantes ;
- l'image principale est enregistrée par `is_cover` et alimente `products.cover_image_url` (`/media/:id` pour un fichier privé).

Les produits existants qui n'avaient qu'une `cover_image_url` sont repris dans `product_images` lors de la migration, afin que l'édition ne perde pas leur image.

## 5. RPC et stockage

### RPC

| RPC | Usage |
|---|---|
| `admin_save_product` | Création et modification complètes, y compris photos et variantes |
| `admin_get_product` | Lecture complète d'un produit pour l'éditeur |
| `admin_delete_product` | Suppression confirmée et journalisée |

Toutes vérifient `has_admin_permission('products.write')` ou `products.read`. Les mutations écrivent dans `audit_events` (`product_created`, `product_updated`, `product_deleted`).

### Photos

Les photos sont envoyées par le serveur à Supabase Storage avec le jeton de l'administrateur connecté, dans le bucket **privé** `product-images`. Les politiques Storage n'autorisent l'écriture qu'aux administrateurs disposant de `products.write`. Aucune clé `service_role` n'est utilisée. La lecture publique passe par `/media/:id` ; la gestion des images est détaillée dans [PRODUCT_IMAGE_MANAGEMENT.md](PRODUCT_IMAGE_MANAGEMENT.md).

Le serveur vérifie le type MIME, la taille et le nombre de photos. Les photos envoyées sont supprimées du stockage si l'enregistrement échoue.

## 6. Lecture publique

- le catalogue public sélectionne aussi `compare_at_price_mga` et `discount_percent` ;
- les cartes affichent le prix réduit et l'ancien prix barré ;
- la fiche produit charge les photos et les variantes d'un produit publié ;
- les politiques RLS n'exposent les photos et variantes que si leur produit est publié ;
- le stock et les références internes des variantes ne sont pas exposés par les lectures publiques.

## 7. Sécurité

- RPC en `security definer` avec `search_path = ''` ;
- permissions explicites et journal d'audit ;
- RLS activée sur `product_images` et `product_variants` ;
- bucket Storage privé et politiques d'écriture réservées aux administrateurs ;
- lecture Storage publique limitée aux images de produits publiés ;
- contrôle d'origine sur les actions (`requireAdminAction`) ;
- aucune confiance au prix, au statut ou au stock fournis par le navigateur ;
- suppression impossible sans confirmation transmise explicitement au RPC ;
- les contrôles de champs sont refaits côté serveur après le navigateur.

## 8. Tests et vérifications

Le test d'intégration `apps/web/tests/product-publishing-db.test.ts` applique toutes les migrations dans PostgreSQL embarqué (PGlite) et vérifie notamment :

- la création d'un produit publié avec plusieurs photos, variantes, remise et stock calculé ;
- la présence réelle dans les lectures publiques ;
- l'absence d'accès des clients aux RPC d'administration et aux insertions Storage ;
- la lecture des profils selon RLS ;
- la conservation du statut lors d'une modification ;
- la dépublication, le rejet d'une suppression non confirmée et la suppression avec cascade des photos et variantes.
- la reprise d'une ancienne image de couverture dans `product_images` lors de la migration.

Vérifications exécutées :

- `npm test` : **32 tests, 32 réussites** ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler ;
- `pglast` : 9 migrations syntaxiquement valides ;
- smoke SSR : nouvelles routes `/admin/produits/nouveau` et `/admin/produits/:id` protégées en 302 sans session ;
- aucune migration appliquée en production, aucun déploiement.

## 9. Limites restantes

- les variantes portent un nom, une référence et un stock, mais pas de prix propre ; le prix reste au niveau du produit ;
- la sélection d'une variante dans le panier et la commande n'est pas encore branchée ;
- les objets Storage des images retirées sont nettoyés après un enregistrement réussi ; un incident brutal entre envoi et enregistrement peut laisser un objet orphelin ;
- les photos ne sont pas retraitées (compression, recadrage, orientation) ;
- le test PostgreSQL local utilise des doublons de schémas Supabase (`auth`, `storage`) minimaux ; il valide les migrations et RLS, pas le service Storage réel ;
- l'application dépend des nouvelles colonnes publiques : appliquer la migration avant de déployer le code correspondant ;
- la première nomination d'un administrateur reste à faire hors interface, comme indiqué dans `docs/ADMIN_BACKOFFICE.md`.
