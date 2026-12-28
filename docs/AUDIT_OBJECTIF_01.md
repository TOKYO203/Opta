# OPTA — Objectif 01 : audit et cartographie

**Date :** 28 décembre 2026  
**Périmètre :** `TOKYO203/Opta`, `main` au commit `c3962b2`, production `https://opta.carabin.workers.dev`, PR ouvertes #1, #3, #5, #8 et #9.  
**Méthode :** lecture intégrale des routes, composants, bibliothèques, migrations, politiques RLS, fonctions SQL, workflows et documents de gouvernance ; comparaison des branches ; vérifications HTTP en lecture seule ; exécution locale des tests et du build.  
**Limite :** aucun accès direct à la base Supabase de production dans cette session. L'état de la base est établi à partir des migrations versionnées et des rapports de session existants. Aucune écriture, migration, publication ou déploiement n'a été effectué.

## 1. Verdict

Le dépôt OPTA est un **excellent prototype de vitrine SSR** avec une base technique saine, une identité visuelle aboutie et une documentation produit très riche. Ce n'est pas encore une boutique exploitable : le catalogue réel est vide, l'administration est une coquille, le checkout est suspendu et les opérations de stock, de qualité, de commande et de livraison ne sont pas implémentées.

La PR #9 apporte la plus grande partie du **squelette fonctionnel** : authentification, panier local, pages compte, détail produit, wishlist, avis en lecture, tableaux de bord vendeur/admin, RPC de commande. Mais la majorité des écritures métier sont volontairement fermées et les migrations ne sont pas testées en exécution.

La prochaine priorité n'est pas d'ajouter des écrans. C'est de :

1. corriger les défauts de permissions et de données ;
2. intégrer proprement la PR #9 dans `main` ;
3. remplacer les coquilles par des opérations serveur testées ;
4. compléter le schéma pour les kits, le stock et les achats ;
5. construire une vraie base de tests avant toute activation commerciale.

## 2. Cartographie de l'architecture

### 2.1 Vue d'ensemble

```text
Navigateur
  │  HTTPS
  ▼
Cloudflare Worker « opta »  (apps/web/workers/app.ts)
  ├─ en-têtes de sécurité + route /healthz
  ├─ React Router v8 SSR
  │    ├─ loaders  : lectures serveur
  │    ├─ actions  : candidatures, auth, logout
  │    └─ composants : Home, Catalogue, Vendeurs, formulaires, etc.
  ├─ Supabase Auth REST       (/auth/v1/*)
  ├─ Supabase PostgREST       (/rest/v1/*)
  │    ├─ tables publiques + RLS
  │    └─ fonction SQL create_authenticated_order
  └─ Supabase Storage          (prévu, aucun upload implémenté)
Navigateur
  ├─ localStorage : panier, wishlist
  └─ lectures publiques d'avis via PostgREST + clé anon
```

Il n'existe **aucun backend séparé**, aucune Edge Function Supabase et aucune API REST maison. Le « backend » est constitué des loaders/actions React Router exécutés dans le Worker, de quelques fonctions SQL et des appels directs de Supabase Auth/PostgREST. Le Worker `optimus` et le projet Supabase `optimus` sont hors périmètre et n'ont pas été touchés.

### 2.2 Couches et fichiers

| Couche | Emplacement principal | Rôle |
|---|---|---|
| Entrée Worker | `apps/web/workers/app.ts` | routage SSR, en-têtes de sécurité, `/healthz` |
| Configuration React Router | `apps/web/react-router.config.ts`, `app/routes.ts` | SSR et table des routes |
| Routes | `apps/web/app/routes/*` | pages, loaders, actions |
| Composants partagés | `site-header.tsx`, `site-footer.tsx`, `responsive-image.tsx` | navigation, pied de page, images |
| Bibliothèques serveur/client | `app/lib/supabase.ts`, `auth.ts`, `orders.ts`, `reviews.ts`, `cart.ts`, `wishlist.ts` | accès Supabase, session, panier, commandes, avis |
| Styles | `apps/web/app/app.css` | ~42 Ko dans la PR #9, ~31 Ko sur `main` |
| Données | `supabase/migrations/*` | 4 migrations appliquées, 3 migrations de travail dans la PR #9 |
| Tests | `supabase/tests/*` (PR #9), `apps/web/tests/*` (ajouté par l'objectif 02) | tests pgTAP et tests unitaires |
| CI/CD | `.github/workflows/*` | validation, smoke SSR, déploiement manuel de production |
| Gouvernance | `AGENTS.md`, `docs/*` | consignes agents, décisions, workflows, sécurité |

### 2.3 Routes

| Route | Sur `main` | PR #9 | Backend | État réel |
|---|---|---|---|---|
| `/` | oui | oui | aucune | vitrine statique |
| `/catalogue` | oui | oui | loader Supabase | catalogue relié mais vide ; défaut de privilège `published_at` |
| `/catalogue/:slug` | non | oui | loader Supabase | fiche produit ; **non atteignable depuis le catalogue**, aucun lien de carte produit |
| `/vendeurs` | oui | oui | aucune | vitrine partenaires |
| `/vendeurs/candidature` | oui | oui | action Worker → PostgREST | désactivée en production ; dépend de la migration non appliquée |
| `/livreurs/candidature` | oui | oui | action Worker → PostgREST | désactivée en production |
| `/confidentialite` | oui | oui | loader | notice de pré-candidatures |
| `/healthz` | oui | oui | Worker | fonctionne réellement |
| `/panier` | non | oui | localStorage | panier local ; route sans en-tête/pied de page |
| `/checkout` | non | oui | aucune | écran d'indisponibilité |
| `/wishlist` | non | oui | localStorage | wishlist locale ; table SQL non utilisée par l'interface |
| `/suivi` | non | oui | aucune | suivi suspendu |
| `/historique-commandes` | non | oui | auth serveur | page authentifiée mais toujours indisponible |
| `/commande/:reference` | non | oui | aucun | page d'information sans confirmation ; le loader lit `?reference=` et non le paramètre d'URL |
| `/connexion` | non | oui | action auth | connexion possible si Supabase Auth configuré ; non testée E2E |
| `/inscription` | non | oui | action auth | inscription possible ; parcours de vérification d'email incomplet/non testé |
| `/mot-de-passe-oublie` | non | oui | action auth | envoi de l'email de récupération ; pas de route de définition du nouveau mot de passe |
| `/compte` | non | oui | auth serveur | protégé ; lien vers suivi pourtant suspendu |
| `/vendeur/tableau-de-bord` | non | oui | auth serveur | coquille protégée par le rôle `seller` |
| `/vendeur/soumettre-produit` | non | oui | auth serveur | écran d'indisponibilité |
| `/admin/tableau-de-bord` | non | oui | auth serveur | coquille protégée par le rôle `admin` ; liens vers des pages publiques |

### 2.4 Tables, privilèges et RLS

| Table | Migration | RLS sur `main` | RLS dans PR #9 | Privilèges publics / politiques |
|---|---|---|---|---|
| `categories` | initiale | oui | oui | SELECT limité aux catégories actives |
| `products` | initiale | oui | oui | SELECT sur colonnes publiques ; `published_at` **non accordée** |
| `seller_applications` | opérationnelle | oui | oui | INSERT public avec zone Antananarivo et consentement ; pas de SELECT/UPDATE |
| `courier_applications` | opérationnelle | oui | oui | idem |
| `seller_profiles` | opérationnelle | non | oui | aucun privilège client, aucune politique |
| `product_submissions` | opérationnelle | non | oui | aucun privilège client |
| `quality_checks` | opérationnelle | non | oui | aucun privilège client |
| `orders` | opérationnelle | non | oui | aucun privilège client |
| `order_items` | opérationnelle | non | oui | aucun privilège client |
| `refunds` | opérationnelle | non | oui | aucun privilège client |
| `delivery_missions` | opérationnelle | non | oui | aucun privilège client |
| `audit_events` | opérationnelle | non | oui | aucun privilège client |
| `product_reviews` | PR #9 | absent | oui | SELECT public sur **toute la table**, y compris `user_id` ; aucune écriture |
| `user_wishlists` | PR #9 | absent | oui | SELECT/INSERT/DELETE propriétaire uniquement |

**Constat critique :** la migration opérationnelle de `main` n'active RLS que sur deux tables sur dix. La PR #9 l'active sur les dix, mais son contenu est encore divergent de `main`. La migration ne doit pas être appliquée en production dans l'état de `main`.

### 2.5 Fonctions et contrôles backend

| Élément | Rôle | Limite actuelle |
|---|---|---|
| `app.ts` | en-têtes de sécurité, `/healthz` | pas de journalisation applicative centralisée |
| `loadCatalogue` | lit catégories et produits | transformait toute erreur en tableau vide (corrigé en O2) ; ne transmet pas le stock |
| actions candidatures | INSERT public vendeur/livreur | dépendent des variables Worker, de la migration et d'une protection anti-abus |
| `signIn`/`signUp`/`signOut`/`refreshSession`/`getUser` | session Supabase via fetch | client maison, pas de `@supabase/ssr`, pas de tests de cycle de vie |
| `resolveAuthUser` | validation et rotation de session | intégré à certains loaders protégés, pas toutes les actions |
| `require_approved_seller_application` | bloque l'activation d'un profil non approuvé | aucun lien de propriété entre profil et compte `auth.users` |
| `require_approved_courier_application` | bloque l'affectation d'une mission à une candidature non approuvée | même limite de propriété |
| `require_approved_quality_check` | bloque la publication sans contrôle approuvé | un ancien contrôle approuvé suffit ; pas de lien à la révision exacte |
| `validate_refund` | plafonne les remboursements | plafond basé sur le total de la commande, pas sur le COD réellement encaissé |
| `create_authenticated_order` | commande COD atomique, prix/stock/ID d'idempotence | jamais exécutée sur PostgreSQL ; pas encore branchée ; lignes sans `product_id` |
| `product_reviews` | lecture publique | privilège SELECT trop large (exposition potentielle de `user_id`) |
| `user_wishlists` | wishlist distante | jamais utilisée par l'interface actuelle |

### 2.6 CI/CD et exploitation

- **Validation** : lint absent, typecheck, build, dry-run Wrangler et smoke SSR. La PR #9 ajoute un contrôle statique de la migration de commande et des triggers sur `supabase/**`.
- **Tests réels** : aucun test unitaire ou E2E n'est exécuté dans la PR #9, et le pgTAP de la RPC de commande n'est pas exécuté. L'objectif 02 ajoute un premier test unitaire Node sur le catalogue.
- **Push `main`** : la validation n'est pas déclenchée sur `main` ; seuls certains branches/PR la déclenchent. Le déploiement de production est manuel.
- **Déploiement production** : le workflow cible le Worker `opta`, vérifie les anciennes routes et le texte de la page vide du catalogue. Il ne vérifie ni les routes de la PR #9, ni les formulaires actifs, ni le nouveau détail produit.
- **Couplage fragile** : les smoke tests de `main` exigeaient le texte « Aucun produit publié » ; après publication des premiers produits, ils auraient échoué. L'objectif 02 remplace ce contrôle par un texte stable (« Catalogue OPTA ») sur `main` et dans le workflow de déploiement ; la PR #9 doit recevoir le même correctif.
- **Production constatée** : `main` `c3962b2` déployé, routes publiques en 200, catalogue relié, formulaires de candidature désactivés faute de configuration complète. Dernier déploiement de production confirmé par GitHub : 27 décembre 2026, 22:47 UTC.

## 3. Ce qui fonctionne réellement

### Vérifié sur `main` et en production

- Rendu SSR React Router et déploiement Cloudflare Workers `opta`.
- Routes `/`, `/catalogue`, `/vendeurs`, `/livreurs/candidature`, `/vendeurs/candidature`, `/confidentialite` et `/healthz` répondant HTTP 200.
- En-têtes de sécurité de base et `cache-control: no-store` sur `/healthz`.
- Catalogue connecté à Supabase (la page indique « Aucun produit publié », pas « non relié »).
- Build, typecheck et dry-run Wrangler reproductibles localement ; 0 vulnérabilité npm constatée.
- Déploiement de production manuel fonctionnel avec le secret Cloudflare.

### Présent dans la PR #9 et compilé par la CI

- Table des routes complète (compte, auth, panier, wishlist, détail produit, admin, vendeur, commandes).
- Client d'authentification avec cookies `HttpOnly`, rafraîchissement de session partiel et validation de l'origine sur les actions auth.
- Panier local normalisé et borné ; wishlist locale normalisée.
- Lecture publique des avis avec validation des champs ; écriture fermée.
- RPC SQL de création de commande avec prix/stock/idempotence, non exécutée.
- RLS activée sur les dix tables opérationnelles, politiques publiques limitées sur les candidatures et la wishlist.
- Build CI vert sur le head exact `9054e31` : run GitHub `52276571721`, jobs `build-and-package` et GitGuardian réussis.

Cette liste décrit ce qui **compile, est câblé ou est défensif**, pas nécessairement ce qui est validé de bout en bout. Aucun parcours auth, commande ou livraison n'a été exercé réellement.

## 4. Ce qui est uniquement visuel

| Élément | Réalité |
|---|---|
| Tableau de bord admin | cartes « Catalogue », « Commandes », « Vendeurs », « Livreurs », « Paramètres » ; les liens renvoient vers des pages publiques, aucune action métier |
| Espace vendeur | coquille affichant « Vos produits seront affichés » ; soumission fermée |
| Avis produit | formulaire de saisie complet, mais `submitReview` retourne toujours une erreur de suspension |
| Wishlist | interface et stockage local fonctionnels comme aide UX, mais la table `user_wishlists` n'est jamais utilisée |
| Panier | ajout, quantités, total local ; le bouton « Passer la commande » mène à un checkout indisponible |
| Suivi, historique, confirmation | pages présentes mais affichent toutes un message d'indisponibilité ; la confirmation ne confirme aucune commande |
| Détail produit | page développée mais inaccessible depuis les cartes du catalogue (aucun lien) |
| Liens « Espace vendeur » | affichés à tout utilisateur connecté ; le loader protège l'accès, mais l'interface ne reflète pas le rôle |
| Pages publiques auth/compte/admin/vendeur | plusieurs pages n'utilisent pas le `SiteHeader`/`SiteFooter` importé et s'affichent sans navigation complète |

## 5. Ce qui est incomplet

- Authentification : fin du parcours de réinitialisation, vérification d'email, limitation de débit, tests de session et de CSRF, décision sur le client maison vs `@supabase/ssr`.
- Autorisations : rôles internes, bootstrap administrateur, contrôle serveur sur chaque mutation, administration des utilisateurs et rôles.
- Catalogue : publication depuis l'administration, contrôle qualité, upload d'images, disponibilité/stock public, détail produit accessible.
- Kits et stock : composition, composants, stock par composant, achats, fournisseurs, coûts, mouvements, retours.
- Commandes : checkout réel, RPC branchée, historique propriétaire, suivi sécurisé, annulations, états de commande.
- Livraison : activation des livreurs, missions, preuves, incidents, rapprochement COD.
- Remboursements et litiges : modèles présents mais pas de workflows ni d'API.
- Vendeurs : profil lié à un compte Auth, soumission, validation, publication, gestion des commissions.
- Tests : quasi inexistants avant l'objectif 02 ; les tests SQL ne sont pas exécutés.
- Exploitation : sauvegardes/restauration, observabilité, rate limiting, procédures d'incident et de rollback.

## 6. Fonctionnalités déjà développées dans la PR #9

### Routes et interfaces

`/catalogue/:slug`, `/wishlist`, `/panier`, `/checkout`, `/suivi`, `/historique-commandes`, `/commande/:reference`, `/connexion`, `/mot-de-passe-oublie`, `/inscription`, `/compte`, `/vendeur/tableau-de-bord`, `/vendeur/soumettre-produit`, `/admin/tableau-de-bord`.

### Bibliothèques

- `auth.ts` : signup, signin, refresh, signout, getUser, cookies HttpOnly, `resolveAuthUser`, contrôle d'origine.
- `cart.ts` : lecture/écriture localStorage, normalisation, quantités, total local.
- `wishlist.ts` : normalisation, dédoublonnage, plafond, URLs HTTP(S).
- `reviews.ts` : lecture publique limitée, validation des lignes, calcul de moyenne ; écriture fermée.
- `orders.ts` : ancien client de commande fermé ; nouveau client RPC authentifié qui n'envoie que `productId` et `quantity`.

### SQL

- RLS sur les dix tables opérationnelles de la migration partenaires.
- Migration avis/wishlist avec RLS et privilèges propriétaires.
- Migration de commande ajoutant `orders.user_id`, `idempotency_key` et la RPC `create_authenticated_order`.
- Test pgTAP de cinq assertions sur les privilèges de la RPC.

### Ce qui reste fermé ou non branché

- Checkout et création de commande.
- Écriture d'avis.
- Soumission vendeur.
- Suivi par référence/téléphone.
- Historique de commandes et confirmation.
- Administration métier.
- Livraison et remboursements.

## 7. Défauts priorisés

| ID | Sévérité | Défaut | Preuve | Correction |
|---|---|---|---|---|
| CAT-01 | **P0** | Le catalogue demande une colonne publique non accordée et masque l'erreur en tableau vide | `supabase.ts` (requête `published_at`), migration de limitation des colonnes | Corrigé sur `main` par l'objectif 02 ; à reporter dans la PR #9 |
| SEC-01 | **P0** | `product_reviews` est lisible par `anon` avec un `GRANT SELECT` sur toute la table, exposant `user_id` | migration `20261227170000`, ligne de grant | Remplacer par un grant colonne par colonne ou une vue publique ; test négatif |
| SEC-02 | **P0** | La migration opérationnelle de `main` n'active pas RLS sur huit tables internes | migration `20261227163000` sur `main` | Ne pas appliquer cette version ; intégrer la version PR #9 corrigée et tester |
| SEC-03 | **P0** | Le contrôle qualité n'est pas lié à la révision exacte et n'impose pas la dernière décision | trigger `require_approved_quality_check` | Intégrer le durcissement de PR #5 ou réécrire le trigger avec revision et dernière décision |
| SEC-04 | **P1** | Les remboursements sont plafonnés au total commande, pas au COD encaissé | trigger `validate_refund` | Utiliser `cod_collected_mga` et l'état de paiement ; refuser sans encaissement confirmé |
| AUTH-01 | **P1** | Le header lit `document.cookie` pour un token `HttpOnly` : la session n'est jamais détectée dans l'interface | `site-header.tsx` + `setAuthCookies` | Faire passer un état de session non sensible depuis le loader ou un contexte serveur |
| AUTH-02 | **P1** | Auth maison sans preuve de cycle de vie, sans rate limiting, sans fin de reset | `auth.ts`, routes auth, absence de tests | Décider `@supabase/ssr` vs client maison documenté ; ajouter tests et anti-abus |
| DATA-01 | **P1** | Le modèle ne couvre pas kits, composants, stock, achats, coûts, révisions, liens produit/commande | migrations | Compléter le schéma avant l'administration et le moteur de commande |
| INTAKE-01 | **P1** | Les candidatures publiques acceptent `consent_at` du client et n'ont pas de limitation de débit | migration opérationnelle et actions candidatures | Horodatage serveur, protection anti-abus, tests négatifs |
| TEST-01 | **P1** | Aucun test E2E/DB réel dans la PR #9 ; le pgTAP n'est pas exécuté | `package.json`, workflow | Ajouter tests unitaires, E2E et PostgreSQL sur une base jetable |
| CI-01 | **P1** | Les smoke tests de la PR #9 supposent encore un catalogue vide et ne couvrent pas les nouvelles routes | workflow PR #9 | Mettre à jour les assertions et ajouter les routes publiques protégées |
| CI-02 | **P1** | La validation ne se déclenche pas sur les pushs `main` ; le déploiement ne vérifie que les anciennes routes | workflow validation/déploiement | Ajouter `main`, smoke Wrangler, tests et vérifications des routes utiles |
| INTEG-01 | **P1** | PR #9 : 94 commits d'avance, 2 de retard, 5 PR ouvertes, divergences de migration | Git et GitHub | Intégrer `main`, fermer les PR obsolètes, une seule base de vérité |
| DOC-01 | **P1** | Statuts divergents (main vs PR #9), README obsolète, `AGENTS.md` et garde-fous absents de `main` | README, LAUNCH_STATUS, branches | Consolider sur `main` après décision de périmètre |
| FONC-01 | **P1** | Checkout, commandes, admin, vendeurs, livraison et remboursements sont des coquilles ou restent fermés | routes et bibliothèques PR #9 | Implémenter les API/opérations selon les objectifs 06 à 09 |
| UX-01 | **P2** | Nombreuses pages sans header/footer, détail produit orphelin, formulaire d'avis mort, paramètre de référence incohérent | routes PR #9 | Intégrer les pages au layout et retirer les actions inactives |

## 8. Doublons et risques de régression

1. **Deux durcissements SQL concurrents.** La PR #5 ajoute au trigger qualité la révision et la dernière décision, l'horodatage serveur du consentement, les triggers `updated_at`, le plafond de remboursement sur le COD encaissé et supprime les INSERT publics. La PR #9 conserve les INSERT publics et n'ajoute qu'une partie du durcissement. Intégrer l'une sans l'autre peut réintroduire des failles ou casser les formulaires.
2. **PR #5 est en conflit avec `main` ; PR #9 est en retard de deux commits.** Les deux branches touchent le CSS, le header, les routes, la migration opérationnelle et les workflows. Une fusion naïve peut écraser la refonte premium ou les garde-fous.
3. **Privilege catalogue présent dans les deux branches.** Le défaut `published_at` existe sur `main` et sur la PR #9. La correction d'objectif 02 n'est pas encore reportée dans la PR #9.
4. **Deux modèles produit.** `products` est la source publique et `product_submissions` la file vendeur ; aucun lien n'est défini. La publication d'une soumission ne crée pas de produit public.
5. **Deux stockages de wishlist.** `user_wishlists` existe avec RLS, mais l'interface utilise uniquement localStorage. Aucune synchronisation ni migration de l'un vers l'autre.
6. **Deux copies du statut.** `LAUNCH_STATUS.md` de `main` est obsolète ; celui de la PR #9 contient des informations contradictoires (head, nombre de commits, dernier déploiement). Le README de `main` annonce encore une refonte non déployée et un catalogue non connecté.
7. **AGENTS incomplet.** `AGENTS.md` n'existe pas sur `main` ; celui de la PR #9 référence `DEVELOPMENT_GUARDRAILS.md` et `FREEBUFF_BRANCH_AUDIT.md` qui ne sont pas sur sa branche. Le début du document indique encore 35 commits d'avance alors que le head observé en a 94.
8. **CI fragile.** Les tests de validation et de déploiement exigent un catalogue vide ; les nouvelles routes ne sont pas des critères de succès. L'objectif 02 corrige ce couplage sur `main`, mais la PR #9 garde l'ancienne assertion.
9. **Portail parallèle.** L'audit PR #8 et les documents de la PR #5 ne sont pas fusionnés dans `main` ; ils risquent d'être redécouverts ou contredits par les agents suivants.
10. **Session UI vs session serveur.** Le serveur pose des cookies `HttpOnly` que le header tente de lire en JavaScript. Les deux implémentations sont incompatibles par construction ; c'est un risque de régression fonctionnelle invisible en build.

## 9. Plan d'intervention pour les 11 objectifs suivants

Cette séquence transforme les constats en livrables vérifiables. L'objectif 01 est l'audit ; les onze suivants sont proposés ci-dessous. Les décisions de périmètre et d'authentification signalées dans le plan de livraison restent requises.

| Objectif | Contenu | Critère de sortie |
|---|---|---|
| **O2** | Fiabiliser le socle `main` : corriger le catalogue, remonter les erreurs, ajouter tests et smoke tests robustes | tests et `npm run check` verts ; aucune fonctionnalité commerciale activée |
| **O3** | Intégrer la PR #9 et corriger ses défauts critiques : exposition `product_reviews.user_id`, header/session, assertions CI, divergence `main` | PR #9 fusionnée ou remplacée ; tests de non-régression ciblés ; checkout toujours fail-closed |
| **O4** | Finaliser l'authentification : stack retenue, vérification d'email, reset completion, refresh, CSRF, rate limiting | parcours auth testés E2E et négativement ; aucune fuite de session |
| **O5** | Rôles et autorisations : RBAC serveur, bootstrap admin, RLS/grants par table, journal d'audit | tests RLS/API par rôle ; un utilisateur non autorisé ne peut pas contourner l'UI |
| **O6** | Modèle métier : kits, composants, stock, achats, coûts, révisions, liens produit/commande, images | migrations exécutées et testées sur base jetable ; invariants documentés |
| **O7** | Administration : catalogue, publication, contrôle qualité, stock, fournisseurs, images | parcours admin complet testé ; produit non approuvé invisible publiquement |
| **O8** | Commandes : checkout authentifié, RPC autoritaire, idempotence, stock, annulation, historique et suivi propriétaire | E2E commande COD, tests de concurrence et de panier falsifié verts |
| **O9** | Exploitation : préparation, missions livreur, preuve, COD, remboursements et litiges | cycle commande → livraison → encaissement testé ; permissions financières vérifiées |
| **O10** | Tests et sécurité : unitaires, E2E, DB/RLS, charge, revue sécurité indépendante | suites exécutées en CI sur le commit candidat ; aucun P0/P1 ouvert |
| **O11** | Préparation du lancement : données réelles, sauvegardes/restauration, observabilité, accessibilité, légal | checklist de lancement signée ; restauration prouvée ; plan de migration approuvé |
| **O12** | Pilote Antananarivo, puis décision d'extension ou d'ouverture marketplace | commandes réelles honorées, incidents suivis, décision d'extension documentée |

## 10. Objectif 02 — état d'avancement

**Définition retenue :** fiabiliser le socle `main` sans activer de fonctionnalité commerciale, sans migration et sans déploiement.

Travaux engagés dans cette session :

1. **Requête catalogue alignée sur les privilèges publics** : suppression de `published_at` de la sélection et du tri ; tri par nom ; `published_at` retiré du type `CatalogueProduct`.
2. **Erreurs Supabase rendues observables** : `selectRows` ne transforme plus un refus ou une réponse invalide en succès vide ; `loadCatalogue` retourne `error: "unavailable"` après journalisation.
3. **État d'erreur du catalogue** : la page affiche « Le catalogue ne peut pas être chargé » et ne prétend plus qu'aucun produit n'existe.
4. **Tests de non-régression** : trois tests Node sur la configuration manquante, le chargement public et le refus Supabase ; ajout du script `npm test` ; `npm run check` inclut désormais les tests.
5. **Smoke tests moins fragiles** : la validation et le déploiement de `main` ne dépendent plus du texte « Aucun produit publié » ; ils vérifient le titre stable « Catalogue OPTA ».

Résultats observés :

- `npm test` : **3 tests, 3 réussites** ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler **réussis** ;
- aucune migration appliquée, aucun déploiement, aucun changement de secret ou de production.

Non inclus dans O2, à traiter en O3 : `product_reviews.user_id`, session du header, RLS de la PR #9, report du présent correctif dans la PR #9, fermeture des PR obsolètes.

**Complément O2 :** la route 404 catch-all, les flags TypeScript stricts, le déclenchement CI sur `main`, la réinstallation `npm ci`, l'audit des dépendances et les smoke tests SSR complets sont détaillés dans [OBJECTIF_02_STABILISATION.md](OBJECTIF_02_STABILISATION.md).
