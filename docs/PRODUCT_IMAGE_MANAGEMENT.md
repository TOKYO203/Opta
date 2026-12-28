# OPTA — Gestion professionnelle des images produits

**Date :** 28 décembre 2026
**Branche :** `feat/product-image-management`
**Migration associée :** `20261228140000_product_publishing.sql` (non appliquée)
**Documentation liée :** [PRODUCT_PUBLISHING.md](PRODUCT_PUBLISHING.md)

## 1. Inspection Supabase Storage

L'inspection du dépôt montre qu'aucune configuration de production n'est créée par ce lot. La seule définition Storage est celle de la migration **non appliquée** `20261228140000_product_publishing.sql`, qui déclarait le bucket `product-images` comme public.

Le lot ne suppose donc pas qu'un bucket existe en production et ne modifie aucune configuration distante. La migration est durcie pour définir un bucket **privé**, avec :

- une limite de 5 Mo par fichier ;
- une liste blanche MIME : JPEG, PNG, WebP, AVIF ;
- des politiques RLS Storage explicites pour les administrations et la lecture publique conditionnelle.

## 2. Stockage et accès aux fichiers

Les fichiers sont rangés dans le bucket privé `product-images` sous des chemins non prévisibles :

```text
products/<uuid-aléatoire>.<extension-déduite-du-MIME>
```

Le nom d'origine n'est jamais réutilisé. L'extension est déduite du MIME contrôlé, jamais du nom fourni par le navigateur.

`product_images.url` contient le chemin Storage pour les nouvelles images, ou une URL externe pour les anciennes images reprises par la migration. Les réponses publiques ne construisent pas d'URL Storage directe : elles passent par les routes du Worker.

### Routes de lecture

| Route | Accès | Comportement |
|---|---|---|
| `/media/:imageId` | Public | Lit uniquement une image liée à un produit publié via RLS ; sinon 404 |
| `/media-admin/:imageId` | Administrateur connecté | Lit une image de brouillon ou publiée avec le jeton administrateur |

La lecture publique interroge `product_images` avec la clé anon. La politique RLS publique n'expose que les images des produits `published`. Le Worker récupère ensuite l'objet privé auprès de Storage ; la politique Storage publique vérifie également que le chemin correspond à un produit publié. Une image de brouillon reste inaccessible même si son chemin est connu.

### Règles Storage

- écriture, mise à jour et suppression réservées aux profils disposant de `products.write` ;
- lecture administrateur réservée à `products.read` ;
- lecture publique limitée aux objets référencés par une image de produit publié ;
- bucket privé : plus d'URL publique Storage directe ;
- aucune clé `service_role` dans le Worker.

## 3. Gestion dans l'éditeur

L'éditeur de produit permet désormais de :

- sélectionner plusieurs images et les prévisualiser immédiatement ;
- retirer une image avant l'enregistrement ;
- définir l'image principale avec l'étoile ★ ;
- réorganiser la galerie avec les flèches ↑ et ↓ ;
- visualiser en direct la photo principale et l'ordre de la galerie.

Le formulaire envoie :

- les nouveaux fichiers dans l'ordre de la galerie ;
- un plan d'images (`image_layout`) décrivant l'ordre des images existantes et nouvelles ;
- l'index de l'image principale.

Le serveur vérifie ce plan : identifiants existants uniques, appartenance au produit, index de fichiers valides, image principale valide, dix images maximum. Les images existantes conservent leur identifiant lors d'une mise à jour ; `is_cover` et `sort_order` sont enregistrés dans `product_images`.

## 4. Validation et erreurs

Les contrôles sont effectués dans le navigateur puis refaits côté serveur :

- MIME autorisé ;
- taille maximale par photo et par envoi ;
- nombre maximal de photos ;
- appartenance des images existantes au produit ;
- impossibilité de rattacher un nouveau fichier déjà utilisé par un autre produit ;
- impossibilité de changer le fichier d'une image existante ;
- image principale et ordre valides ;
- URLs externes ou chemins Storage strictement reconnus.

Le serveur renvoie des messages d'erreur lisibles ; l'éditeur les affiche au-dessus du formulaire.

## 5. Persistance et nettoyage

- les fichiers sont réellement envoyés dans Storage avec le jeton de l'administrateur ;
- les nouveaux chemins sont transmis à `admin_save_product` et liés à `products` / `product_images` ;
- un échec après envoi déclenche la suppression des objets nouvellement envoyés ;
- les objets des images retirées sont supprimés après un enregistrement réussi ;
- la suppression d'un produit supprime ses images et ses objets Storage associés ;
- les images existantes gardent leur identifiant et leur URL `/media/:id`.

## 6. Vérifications

- `npm test` : **67 tests, 67 réussites** ;
- le test PGlite applique toutes les migrations et vérifie notamment le bucket privé, la sélection publique des images, la lecture Storage limitée aux images publiées, l'image principale, la conservation des identifiants, le refus de rattacher un fichier déjà utilisé, la dépublication et la suppression ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler ;
- `pglast` : les 9 migrations sont syntaxiquement valides ;
- smoke SSR : `/media-admin/:id` redirige sans session, `/media/:id` renvoie 404 sans configuration ou pour un identifiant invalide.

## 7. Limites et prérequis

- appliquer la migration crée le bucket privé et les politiques Storage ; aucune configuration de production n'a été exécutée dans ce lot ;
- le service Supabase Storage hébergé n'est pas exercé par le test local : PGlite vérifie les politiques SQL et les migrations, pas l'API Storage réelle ;
- un arrêt brutal du Worker entre l'envoi d'un fichier et l'enregistrement en base peut laisser un objet orphelin ;
- la réorganisation se fait par boutons ↑/↓ ; le glisser-déposer n'est pas implémenté ;
- les images ne sont ni compressées, ni recadrées, ni converties ; aucun étiquetage alt n'est édité individuellement ;
- les images externes historiques restent servies directement ; les nouvelles images passent par le stockage privé ;
- la modification d'une image existante ne remplace pas son fichier : il faut retirer l'image puis en ajouter une nouvelle.
