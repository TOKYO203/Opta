# OPTA — Espace vendeur

**Date :** 28 décembre 2026
**Branche :** `feat/seller-space`
**Migrations associées :**
- `20261228180000_seller_space.sql` (non appliquée)
- `20261228181000_seller_publication_orders.sql` (non appliquée)

## 1. Parcours livré

Le cycle vendeur est désormais couvert de bout en bout :

1. un utilisateur dépose une candidature depuis `/vendeurs/candidature` ;
2. l'administrateur accepte ou refuse la candidature dans `/admin/vendeurs` ;
3. l'approbation crée un profil vendeur actif et, lorsque la candidature est liée à un compte, rattache automatiquement ce compte au rôle `seller` ;
4. le vendeur complète son profil dans `/vendeur/tableau-de-bord` ;
5. il crée un brouillon, ajoute des photos et le soumet à validation ;
6. l'administrateur examine la fiche dans `/admin/demandes` et peut valider, refuser ou demander des corrections avec motif ;
7. en cas de validation, l'administrateur publie un produit dans le catalogue public ;
8. le vendeur consulte ses publications, les motifs de refus et les commandes contenant ses produits.

## 2. Candidature et activation du compte

La candidature publique reste accessible, mais son inscription est désormais liée au compte connecté :

- `seller_applications.applicant_user_id` est renseigné côté serveur avec l'identité de la session ;
- les inserts authentifiés doivent satisfaire `applicant_user_id = auth.uid()` ;
- la lecture propriétaire est limitée par RLS ;
- une candidature anonyme reste possible pour le formulaire public, mais elle ne peut pas activer automatiquement un compte ;
- l'approbation via `admin_update_partner_application` crée/actualise le `seller_profile` actif ;
- un trigger serveur copie les informations de l'application dans le profil vendeur et rattache le compte lié au rôle `seller` ;
- un compte administrateur n'est jamais rétrogradé par ce mécanisme.

La page de candidature prévient l'utilisateur : se connecter avant de déposer permet de rattacher le dossier et d'accéder à l'espace vendeur après validation.

## 3. Profil vendeur

Le profil contient les informations professionnelles reprises de la candidature :

- nom affiché et responsable ;
- téléphone, e-mail ;
- activité, types de produits ;
- origine, capacité de stock et notes.

Le vendeur met à jour ce profil via `seller_update_profile`, qui :

- exige un profil vendeur actif ;
- n'accepte que le profil courant ;
- valide les champs côté serveur ;
- ne touche ni au rôle, ni à `seller_profile_id` ;
- journalise l'événement d'audit.

## 4. Produits et photos

Le vendeur prépare ses produits dans `/vendeur/soumettre-produit` :

- titre, accroche, description complète ;
- catégorie active ;
- type de produit ;
- origine ;
- prix en ariary et stock ;
- jusqu'à 10 photos JPEG/PNG/WebP/AVIF, 5 Mo chacune.

Les brouillons et les fiches à corriger sont modifiables. Un produit soumis ne peut plus être modifié par le vendeur. Toutes les écritures passent par des RPC `security definer` qui vérifient `current_seller_profile_id()` et l'appartenance de la fiche. Le statut est contrôlé exclusivement par le serveur : le vendeur ne peut jamais écrire `published`, `approved` ou `rejected`.

Les photos sont envoyées par l'action serveur dans le bucket privé `product-images`, sous :

`submissions/<seller_profile_id>/<uuid>.<extension>`

Les politiques Storage empêchent un vendeur d'écrire ou de lire hors de son préfixe. Les images de brouillon ne sont pas publiques : elles passent par `/media-submission/:imageId`, qui exige une session vendeur propriétaire ou administrateur.

## 5. Validation administrative

La page `/admin/demandes` liste les soumissions en attente avec leur vendeur, leurs informations et leurs photos. L'administrateur utilise `admin_review_product_submission` :

- `approved` : vérifie la catégorie active, le prix et au moins une photo, insère un contrôle qualité approuvé, crée le produit et ses images, puis passe la soumission à `published` ;
- `needs_changes` : enregistre un contrôle `needs_correction` avec motif et passe la soumission à `needs_changes` ;
- `rejected` : enregistre un contrôle `rejected` avec motif et passe la soumission à `rejected`.

Le vendeur lit le dernier contrôle qualité de sa fiche et voit le motif de refus ou de correction dans son tableau de bord. Une fiche `needs_changes` peut être corrigée puis resoumise.

La validation administrative est la seule voie de publication catalogue. La fiche approuvée crée un produit public avec `seller_profile_id`, un slug unique et les images copiées dans `product_images`.

## 6. Commandes visibles par le vendeur

Les lignes de commande enregistrent désormais `product_id` et `seller_profile_id` lors de la création transactionnelle. Le vendeur consulte `seller_list_orders`, qui retourne uniquement :

- référence et statut de la commande ;
- date ;
- titre de la ligne, quantité, prix unitaire et total de la ligne.

Le nom, le téléphone et l'adresse de l'acheteur ne sont pas exposés. La lecture directe des lignes reste aussi limitée par une policy RLS fondée sur le profil vendeur courant.

## 7. Contrôles de sécurité

- un vendeur ne peut lire ou modifier que ses propres candidatures, profil, soumissions, images, contrôles qualité et lignes de commande ;
- les RPC vendeur refusent un appel sans profil vendeur actif ;
- les fonctions vendeur ne contiennent aucune écriture sur `public.profiles` et ne prennent aucun paramètre de rôle ;
- un vendeur ne peut pas appeler les RPC administrateur (`products.write`, `users.write`, `sellers.write` requis) ;
- les statuts, prix finaux et publications restent sous contrôle serveur ;
- un vendeur ne peut pas supprimer un objet Storage déjà référencé par une image produit publiée ;
- la page `/admin/demandes` exige une autorisation administrateur et une origine identique pour les actions ;
- la candidature et les actions vendeur vérifient la même origine ;
- aucun secret ni clé `service_role` n'est utilisé par le parcours.

## 8. Vérifications

- `npm test` : **67 tests, 67 réussites** ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : **16 migrations syntaxiquement valides** ;
- test PGlite `seller-db.test.ts` : candidature liée, approbation, activation du rôle vendeur, profil complété, brouillon, photos, soumission, correction demandée, resoumission, validation administrative, produit public et images publiées, tentative de modification par un autre vendeur refusée, candidature rejetée non activée, commande du produit visible par le vendeur et non par un autre, auto-attribution du rôle admin refusée ;
- smoke SSR : `/vendeur/tableau-de-bord` et `/vendeur/soumettre-produit` redirigent sans session ; `/media-submission/:id` reste inaccessible sans session ; la candidature publique reste disponible.

## 9. Limites et prérequis

- appliquer `20261228180000_seller_space.sql` et `20261228181000_seller_publication_orders.sql` avant tout déploiement ;
- un compte candidat non lié ne peut pas être activé automatiquement : l'administrateur doit le rattacher manuellement ;
- le vendeur ne dispose pas encore d'un aperçu de statut avant approbation de sa candidature ;
- les variantes vendeur, le paiement, les remboursements et la logistique restent hors périmètre ;
- le checkout de commande reste désactivé par défaut (voir [CART_AND_ORDERS.md](CART_AND_ORDERS.md)) ;
- validation effectuée en PGlite et en SSR local, pas contre le projet Supabase hébergé ;
- aucune migration, aucun bucket, aucune donnée de production et aucun déploiement n'ont été modifiés.
