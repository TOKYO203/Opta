# OPTA — Back-office administrateur

**Date :** 28 décembre 2026  
**Branche :** `feat/admin-backoffice`  
**Migration associée :** `20261228130000_admin_backoffice.sql`  
**État :** implémenté et validé localement ; migration non appliquée, aucun déploiement.

## 1. Objectif et résultat

Le back-office permet à un compte dont le profil serveur a le rôle `admin` de consulter les données réelles et d'exécuter les opérations de gestion disponibles. L'accès n'est jamais décidé à partir d'un rôle fourni par le navigateur ou par `user_metadata`.

Le point d'entrée est `/admin`. L'ancienne adresse `/admin/tableau-de-bord` redirige vers `/admin`.

## 2. Routes et fonctions

| Route | Contenu | Actions |
|---|---|---|
| `/admin` | Tableau de bord | Compteurs réels issus de la base |
| `/admin/produits` | Liste des produits | Recherche, filtre de statut, publication/suspension et accès à l'éditeur |
| `/admin/produits/nouveau` | Éditeur de publication | Photos multiples, prix, remise, catégorie, stock, variantes, aperçu en direct |
| `/admin/produits/:id` | Modification d'un produit | Mise à jour, publication, dépublication, archivage et suppression confirmée |
| `/admin/commandes` | Liste des commandes et nombre d'articles | Recherche, filtre de statut, accès au détail |
| `/admin/commandes/:id` | Détail d'une commande | Attribution d'un livreur, transitions de statut et historique |
| `/admin/utilisateurs` | Comptes et rôles | Attribution des rôles client, vendeur, livreur ou administrateur |
| `/admin/vendeurs` | Candidatures vendeurs et profils vendeurs | Examen, approbation, refus, demande d'information |
| `/admin/livreurs` | Candidatures livreurs et dernières missions | Examen, approbation, refus, demande d'information |
| `/admin/categories` | Catégories du catalogue | Création, modification, activation/désactivation |
| `/admin/demandes` | Demandes vendeurs, livreurs, fiches produit et contrôles en attente | Validation, refus et demande de correction des fiches produit vendeur |
| `/admin/historique` | Journal des actions sensibles | Recherche dans les événements d'audit |

Toutes les pages sont protégées par `requireAdmin`, qui vérifie le profil serveur avant de charger les données. Chaque mutation passe par `requireAdminAction`, qui vérifie en plus l'origine de la requête.

## 3. Modèle d'identité et de rôles

La migration crée `public.profiles`, reliée à `auth.users` :

- un trigger crée automatiquement un profil à l'inscription ;
- les utilisateurs existants sont repris au moment de la migration ;
- les rôles possibles sont `customer`, `seller`, `courier` et `admin` ;
- un profil peut être relié à un `seller_profile_id` ou à une `courier_application_id`.

**Amorçage :** le premier administrateur doit être créé hors de l'interface (par exemple, un utilisateur dont `raw_app_meta_data.role` vaut `admin` avant la migration, ou une promotion SQL contrôlée du premier profil). L'interface publique ne s'auto-attribue jamais le rôle administrateur.

Les rôles vendeur et livreur sont lus dans le profil serveur ; les routes vendeur ne reprennent plus de rôle depuis les métadonnées navigateur.

## 4. Sécurité

### Côté serveur

- Le rôle est lu dans `public.profiles`, jamais dans un champ modifiable par l'utilisateur.
- Chaque RPC de mutation vérifie une permission explicite :
  - `products.write`
  - `orders.write`
  - `categories.write`
  - `users.write`
  - `sellers.write`
  - `couriers.write`
- Aucune clé `service_role` n'est utilisée. Les requêtes utilisent le jeton d'accès de l'administrateur connecté.
- Les actions sont refusées si l'origine de la requête n'est pas la même que celle du site.
- Le rôle administrateur ne peut pas se retirer lui-même ; un administrateur ne peut pas se créer de droit supplémentaire par le navigateur.

### Côté base

- RLS activée sur `profiles` et sur toutes les tables opérationnelles.
- Les politiques admin sont limitées aux actions de lecture nécessaires ; les écritures directes des tables restent fermées.
- Les fonctions de mutation sont `security definer`, avec `search_path = ''` et qualifications explicites.
- Les privilèges d'exécution sont retirés à `public` et `anon`, puis accordés à `authenticated`.
- Chaque mutation appelle `admin_log_event`, qui ajoute un événement dans `audit_events` avec l'acteur, l'entité, l'action, le motif et les métadonnées.

### RPC disponibles

| RPC | Usage |
|---|---|
| `admin_dashboard_stats` | Compteurs réels du tableau de bord |
| `admin_list_products` | Liste filtrée des produits |
| `admin_set_product_status` | Publication, suspension ou autre statut produit |
| `admin_upsert_category` | Création ou modification d'une catégorie |
| `admin_update_user_profile` | Rôle, profil vendeur et candidature livreur |
| `admin_update_partner_application` | Décision sur une candidature vendeur ou livreur |
| `admin_review_product_submission` | Validation, refus ou demande de correction d'une fiche produit vendeur |
| `admin_transition_order_status` | Transitions contrôlées du statut d'une commande |
| `admin_assign_delivery_mission` | Attribution ou réattribution d'un livreur actif |

## 5. Interface

- navigation latérale regroupée par domaine : pilotage, catalogue, partenaires, système ;
- version mobile avec menu repliable ;
- tableaux scrollables, badges de statut, recherche et filtres ;
- états vides explicites, messages d'erreur et confirmation d'action ;
- barre de chargement et indicateur d'accessibilité pendant les navigations ;
- aucune statistique décorative ou fictive.

## 6. Vérifications

- `npm test` : **67 tests, 67 réussites** (dont les tests d'intégration PostgreSQL/PGlite de publication, d'images, de commandes, d'espace vendeur, de livraison et de sécurité) ;
- `npm run check` : tests, typecheck, build client/SSR et dry-run Wrangler réussis ;
- analyse syntaxique SQL avec `pglast` : les 16 migrations passent ;
- smoke tests SSR : routes publiques en 200, routes admin non authentifiées en 302 vers `/connexion`, `/admin/tableau-de-bord` en 302 vers `/admin`, route inconnue en 404 ;
- aucune erreur serveur dans les journaux du preview ;
- aucun changement de production.

**Validation PostgreSQL :** le lot [Publication de produits](PRODUCT_PUBLISHING.md) ajoute un test PGlite qui applique toutes les migrations, y compris celle du back-office, et exerce les RPC et RLS avec des rôles admin, client et anon. Le service Supabase hébergé et le service Storage réel ne sont pas testés ; aucune migration n'est appliquée en production.

## 7. Limites fonctionnelles restantes

- la création et l'édition complètes des produits sont couvertes par le lot [Publication de produits](PRODUCT_PUBLISHING.md) ;
- commandes en lecture seule, sans machine à états de traitement ;
- demandes en attente en lecture, avec traitement des candidatures dans leurs espaces dédiés ;
- pas encore de décision qualité complète ni de gestion de stock/achats ;
- lien compte ↔ profil vendeur/livreur à effectuer explicitement dans Utilisateurs ;
- approbation d'une candidature vendeur : crée le profil vendeur, mais ne donne pas automatiquement accès à un compte utilisateur ;
- pas de gestion des images, des fournisseurs ou des achats dans ce lot ;
- les écritures d'avis, le checkout, le paiement et le suivi restent hors de ce back-office.
