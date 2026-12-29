# OPTA — État du lancement

Date de mise à jour : 28 décembre 2026

> **Back-office administrateur — branche `feat/admin-backoffice` :** espace d'administration complet ajouté avec profils, RLS admin, RPC auditées et 9 sections. La migration `20261228130000_admin_backoffice.sql` est **non appliquée** et aucun déploiement n'a été effectué. Voir [ADMIN_BACKOFFICE.md](ADMIN_BACKOFFICE.md). Les sections historiques ci-dessous décrivent la PR #9 avant ce lot.

> **Publication de produits — branche `feat/product-publishing` :** éditeur complet avec photos multiples, remise, variantes, aperçu en direct, brouillon, publication, dépublication, archivage et suppression confirmée. La migration `20261228140000_product_publishing.sql` et le bucket `product-images` sont **non appliqués**. Un test PostgreSQL embarqué (PGlite) valide les migrations, RLS, RPC et la persistance publique. Voir [PRODUCT_PUBLISHING.md](PRODUCT_PUBLISHING.md).

> **Gestion des images — branche `feat/product-image-management` :** bucket `product-images` rendu privé avec politiques RLS, lecture publique via `/media/:id`, lecture admin via `/media-admin/:id`, image principale, réorganisation, remise à zéro, nettoyage Storage et validation MIME/taille. La migration reste **non appliquée** et aucune configuration de production n'a été créée. Voir [PRODUCT_IMAGE_MANAGEMENT.md](PRODUCT_IMAGE_MANAGEMENT.md).

> **Fil d'actualité — branche `feat/home-feed` :** la page d'accueil est devenue un fil marketplace alimenté par Supabase (recherche, catégorie, tri, pagination, cartes, états de chargement/erreur/vide). La migration `20261228150000_home_feed_publication.sql` reste **non appliquée** ; aucun déploiement n'a été effectué. Voir [HOME_FEED.md](HOME_FEED.md).

> **Fiche produit — branche `feat/product-detail` :** la fiche `/catalogue/:slug` charge un produit publié par slug, avec galerie, description complète, prix/promotion, stock, variantes, quantité validée, ajout au panier et produits similaires. Un produit absent ou non publié répond 404 sans révéler ses données. La migration `20261228160000_public_variant_stock.sql` reste **non appliquée** ; aucun déploiement. Voir [PRODUCT_DETAIL.md](PRODUCT_DETAIL.md).

> **Panier et commandes — branche `feat/checkout-orders` :** panier finalisé, checkout derrière `OPTA_CHECKOUT_ENABLED` (absent), RPC transactionnelle avec prix/stock serveur, idempotence et verrous, historique propriétaire via RLS. Une commande test a été créée et relue par son propriétaire dans PGlite. Les migrations `20261227163000`, `20261228100000` et `20261228170000` restent **non appliquées** ; le checkout reste volontairement désactivé, sans rate limiting ni validation Supabase hébergée. Voir [CART_AND_ORDERS.md](CART_AND_ORDERS.md).

> **Espace vendeur — branche `feat/seller-space` :** candidature liée au compte, validation administratrice avec activation du rôle vendeur, profil vendeur, brouillons produits avec photos privées, validation/refus motivés, publication catalogue après validation et commandes vendeur limitées aux lignes autorisées. Les migrations `20261228180000_seller_space.sql` et `20261228181000_seller_publication_orders.sql` restent **non appliquées**. Le cycle complet passe en PGlite. Voir [SELLER_SPACE.md](SELLER_SPACE.md).

> **Livraisons et opérations — branche `feat/delivery-operations` :** candidature livreur liée au compte, activation administrative, espace livreur et missions propres, attribution d'un livreur depuis le détail de commande, transitions contrôlées et historique des statuts. La migration `20261228190000_delivery_operations.sql` reste **non appliquée**. Aucun tarif de livraison ni paiement n'est simulé. Voir [DELIVERY_OPERATIONS.md](DELIVERY_OPERATIONS.md).

> **Audit de sécurité — branche `feat/security-audit` :** audit des cinq rôles et des scénarios obligatoires, correction de l'accès aux images produits vendeur, durcissement de la suppression Storage vendeur après suspension (migration `20261228200000_security_hardening.sql`), renouvellement de session avant déconnexion et ajout de tests de non-régression. Aucune vulnérabilité critique ou haute non traitée confirmée. Voir [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

> **Revue produit finale — branche locale `feat/final-polish` :** revue responsive/accessibilité et finitions des pages publiques, formulaires, navigation et états vides/indisponibles. Les champs de recherche mobile, le panier dans la navigation, le catalogue en rupture, la wishlist, le compte, le suivi, les labels d'authentification et les actions désactivées ont été corrigés. Les états remplis du panier et de la wishlist sont reliés aux fiches produit. **80 tests**, `pglast` sur **16 migrations**, `npm audit` à 0 vulnérabilité. Commit initial `5351fc2`, complément panier/wishlist `7a97c1b`. Branche locale non poussée ; aucune migration, aucun merge, aucun déploiement. Voir [FINAL_PRODUCT_REVIEW.md](FINAL_PRODUCT_REVIEW.md).

## État exécutif

**Statut : pré-lancement / NO-GO commercial.** La vitrine et les parcours de navigation existent, mais plusieurs opérations métier sont volontairement suspendues jusqu'à la livraison d'APIs serveur sécurisées et de tests d'intégrité.

- URL publique à conserver : https://opta.carabin.workers.dev
- Worker : `opta` (ne pas toucher au Worker distinct `optimus`).
- Dépôt : `TOKYO203/Opta`.
- PR de travail : [#9](https://github.com/TOKYO203/Opta/pull/9), branche `freebuff/61a76d6dd2bdf0c6f6bb8263`, draft. Head distant vérifié : `9054e31a6a83e66a0a92958776b40461abb53d0f`. Dernière CI vérifiée : run `52276571721`, réussie sur ce head.
- Branche locale de revue finale : `feat/final-polish`, dernier commit de code `7a97c1bda14bd079de4e735bee7564d8263e5bb4` (complément panier/wishlist ; lot initial `5351fc2`), non poussée. Elle ne fait pas partie de la PR #9.
- La PR #9 ne contient pas les lots O4 à O12 ; la branche locale de revue finale n'a pas été poussée.
- Aucun merge, déploiement, changement de secret ou migration de production réalisé pendant cette session.

## Fonctions et état réel

| Domaine | État vérifié |
|---|---|
| Vitrine, catalogue et détail produit | Présents ; contenu commercial réel à valider avant publication |
| Authentification | Inscription, connexion et déconnexion présentes ; cycle de refresh, CSRF et récupération complète à finaliser |
| Panier | LocalStorage côté navigateur, ajout/modification/retrait/vidage et persistance ; données client non fiables pour le calcul d'une commande |
| Checkout | Désactivé par défaut ; moteur transactionnel et formulaire prêts derrière `OPTA_CHECKOUT_ENABLED`, non activés en production |
| Commandes, historique et suivi | Historique propriétaire authentifié et workflow administrateur des statuts implémentés et testés en PGlite ; suivi public par référence/téléphone toujours suspendu |
| Avis | Lecture présente ; écriture suspendue en attendant achat vérifié et modération |
| Wishlist | Interface présente ; migration renforcée versionnée mais non appliquée en production |
| Vendeur | Candidature, profil, brouillons, photos, soumission, validation administrative et commandes autorisées implémentés ; migrations non appliquées |
| Livreur | Candidature liée, profil, missions propres, détails de livraison, transitions et historique implémentés ; migrations non appliquées |
| Administration | Commandes détaillées, attribution de livreur, transitions et historique opérationnels ; migrations non appliquées |
| Logistique, remboursements et COD | Missions et statuts contrôlés côté base, sans tarif de livraison ni paiement simulé ; schéma de travail non appliqué en production |
| Sécurité et RLS | Audit des rôles, gardes d'actions, RLS, migrations et scénarios obligatoires ; corrections et 80 tests de non-régression ; risques résiduels documentés |

## Changements récents sur PR #9

- `45c4fbcd` : récupération de mot de passe déplacée côté serveur ; la page ne reçoit plus l'objet d'environnement du Worker ; réponse générique pour limiter l'énumération de comptes.
- `48a8a88e` : panier lu depuis le navigateur après hydratation React, avec état d'interface synchronisé après changement de quantité, suppression et vidage.
- `bef764a7` : checkout lit le panier côté navigateur après hydratation au lieu d'attendre un loader SSR qui ne peut pas lire localStorage.
- `c1348974` : validation/normalisation des données localStorage, bornes sur quantité et nombre d'articles, contrôle des prix et URLs d'images.
- `42fb5a4c` : variables d'environnement retirées des données retournées au navigateur dans le loader checkout ; message de suspension rendu explicite.
- `39160004` : checkout remplacé par un écran d'indisponibilité explicite ; aucun formulaire de données personnelles ou paiement n'est présenté tant que la création de commande reste fail-closed.

## Infrastructure et base de données

- Supabase OPTA : projet `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Tables production précédemment vérifiées : `categories`, `products`.
- Migrations catalogue précédemment appliquées : schéma initial, index catégorie, restriction SELECT public et limitation des colonnes publiques.
- Migrations métier (candidatures, vendeurs, commandes, qualité, remboursements, missions, audit) et migration avis/wishlist restent des migrations de travail ; ne pas supposer qu'elles sont appliquées.
- Variables Cloudflare `SUPABASE_URL` et `SUPABASE_ANON_KEY` avaient été configurées sur le Worker `opta`. Ne jamais afficher leurs valeurs ; leur présence ne prouve pas qu'un déploiement récent les consomme.
- Dernier déploiement de production connu : commit `411d112b0f472b255781aaab2e61ba63daa5c887`, le 27 décembre 2026. Aucun nouveau déploiement pendant la présente session.

## Blocages avant lancement

1. Rebaser/intégrer les 2 commits manquants de `main`, examiner les conflits et préserver les garde-fous.
2. Terminer audit auth : refresh token, expiration, logout, Origin/CSRF, récupération/reset password et autorisation serveur.
3. Activer les APIs serveur transactionnelles de commande (le moteur et l'historique sont livrés, mais le checkout reste désactivé par défaut) : appliquer les migrations, ajouter le rate limiting et valider la concurrence.
4. Valider le recalcul serveur des prix/stocks, l'idempotence et les transitions métier sur un Supabase isolé puis hébergé (PGlite est déjà vert).
5. Compléter les tests E2E couvrant les rôles, le panier, la commande, l'historique et les cas négatifs.
6. Vérifier CI sur le head exact après les derniers commits.
7. Revue humaine finale UX, responsive, accessibilité, données et processus opérationnels (revue technique interne déjà réalisée : 80 tests, audit DOM et vérifications visuelles locales).

## Revue de fusion — 28 décembre 2026

- PR #9 est toujours en draft ; GitHub indique `mergeable=true`, mais la branche était 37 commits ahead et 2 behind `main` avant le dernier correctif.
- CI `52266203630` réussie sur le head `84278002...`; ce résultat ne couvre pas le correctif suivant.
- Aucun avis de revue GitHub ni fil de revue inline n'a été retourné.
- Audit complémentaire : la migration avis autorisait l'insertion directe d'avis par tout utilisateur authentifié sans achat vérifié. Correctif `f58fa56d...` : suppression du privilège INSERT et de la policy correspondante. Les écritures d'avis restent fermées jusqu'à l'API serveur achat vérifié/modération.
- Aucun résultat CI n'était encore disponible pour le head `f58fa56d...`.
- **Fusion suspendue** jusqu'à CI verte sur le head exact, intégration contrôlée des deux commits de `main`, revue sécurité complète et validation humaine.

## Garde-fous obligatoires

- Aucun merge/déploiement sans checks et revue satisfaisants.
- Aucune migration SQL, mutation de données ou import production sans autorisation explicite.
- Aucun secret dans Git ou côté navigateur ; jamais de clé `service_role` dans le client.
- Aucun fournisseur réel de paiement/livraison sans autorisation.
- Aucun domaine ou service payant sans autorisation ; rester sur les offres gratuites.
- Ne pas modifier Worker `optimus`, projet Supabase `optimus` ni sous-domaine global `carabin`.
- Ne publier aucun produit et ne pas ouvrir commercialement OPTA avant validation humaine finale.


## Correctifs auth complémentaires — 28 décembre 2026

Les actions POST de connexion, inscription, déconnexion et récupération de mot de passe vérifient désormais l'origine de la requête via `sameOrigin` avant toute action. Les POST cross-origin ou sans Origin échouent en mode fermé. Correctifs commits `d6c479ca`, `9af3d02a`, `baa90c46`, `10ef76d0`, `606c73d3`. Le cycle de renouvellement de session, le parcours de réinitialisation complet, le rate limiting et les tests automatisés CSRF/session restent à faire. CI à revalider sur le dernier head.


## Mise à jour de session — 28 décembre 2026

- PR #9 head : `88f3077a8d322fbe85535d56338033ab629f8384`, toujours draft. Comparaison : 51 commits ahead / 2 behind de `main`; divergence non résolue.
- CI run `52270623487` (#142) réussie sur ce head exact : installation, advisories, typecheck/build/dry-run, smoke SSR et artefact audit.
- Compte client : retrait de la promesse de suivi par référence tant que le suivi public reste désactivé.
- Inscription : minimum mot de passe aligné à 8 caractères côté UI/client et validation serveur.
- Connexion : suppression de la redirection basée uniquement sur la présence d'un cookie access-token potentiellement expiré.
- Fusion toujours suspendue : les deux commits manquants de `main` contiennent la refonte PR #6 et touchent plusieurs fichiers également modifiés dans PR #9 (CSS, header, catalogue, routes, workflow). Ils doivent être intégrés et revus dans un vrai workflow Git. Aucun outil sûr de mise à jour/rebase de branche n'était disponible dans cette session ; aucune fusion artificielle ni force update effectuée.
- Session refresh pas encore branchée aux loaders ; reset password completion absent ; pas de tests unitaires/E2E dédiés. Checkout, commandes, writes vendeur/avis et tracking par référence restent fail-closed.
- Aucun merge, déploiement Worker, migration ou mutation de données de production, changement de secret ou publication produit.


## Sprint qualité — 28 décembre 2026

- Avis : retrait de `user_id` de la lecture publique, validation de forme des lignes, note limitée à 1–5, texte borné et maximum 100 avis.
- Wishlist locale : normalisation des données, rejet des entrées malformées, dédoublonnage, URLs HTTP(S), limites de champs et maximum 100 éléments.
- Détail produit : réutilisation du stockage wishlist validé ; le loader n'expose plus tout l'objet `env`, uniquement `SUPABASE_URL` et `SUPABASE_ANON_KEY` publics nécessaires à la lecture des avis.
- Migration métier : RLS activée sur les dix tables opérationnelles. Les huit tables internes n'ont pas de policy client et restent backend-only. Des alertes Advisor `rls_enabled_no_policy` peuvent être attendues et doivent être documentées, pas contournées par des policies permissives.
- Ces changements sont uniquement dans la branche PR ; aucune migration de production ni déploiement effectué.
- Head avant documentation : `de639c1c...`, 58 ahead / 2 behind `main`, divergence non résolue. CI à vérifier sur le head final.
- Limites majeures : pas de tests unitaires/E2E dédiés, refresh token non intégré au cycle loader/cookies, parcours reset complet absent, API de commande transactionnelle et mutations serveur vendeur/admin absentes. Statut commercial toujours NO-GO.


### Correctifs complémentaires

- Inscription : le loader vérifie désormais le cookie via Supabase avant de rediriger ; un cookie expiré ne bloque plus l'accès à l'inscription. Validation client alignée à 8 caractères.
- Wishlist : un prix de 0 MGA valide s'affiche correctement.
- Head courant avant docs : `1042ff536...`; CI PR run `52271653767` (#151) en file d'attente au moment du contrôle. Branche toujours divergente (62 ahead / 2 behind), PR draft, pas de merge.


### Vérification CI — correctif en attente

Le run #151 (`52271653767`) a échoué au typecheck dans `product-detail.tsx` : types des bindings Supabase non déclarés dans `Env` et une référence résiduelle à `env`. Logs consultés. Correctif appliqué dans `9b0dd324...` : narrowing local des bindings et usage de la configuration publique allowlistée. **Pas encore validé par une nouvelle CI** à cette heure. Le run a confirmé `npm ci` et `npm audit` sans vulnérabilité avant l'échec TypeScript.


## Fondations du moteur de commandes — 28 décembre 2026

- Nouvelle migration non appliquée : `20261228100000_create_authenticated_orders.sql`. Elle ajoute une RPC réservée aux utilisateurs authentifiés, avec prix/stock lus depuis `products`, verrouillage des lignes, décrément atomique du stock, snapshots de commande, contrôle quantités/panier, idempotence par utilisateur et événement d'audit.
- Nouveau client typé `createAuthenticatedOrder` dans `orders.ts`, qui transmet uniquement IDs produits/quantités et données client, jamais les prix ou totaux du navigateur.
- Le checkout reste désactivé et `createOrder` reste fail-closed. Le nouveau client RPC n'est pas encore branché à une route.
- SQL non exécuté sur PostgreSQL/Supabase et migration non appliquée. Avant activation : tests SQL concurrence/rollback/stock/idempotence/payload, tests RLS/grants, rate limiting, intégration refresh session et E2E. CI TypeScript ne valide pas la sémantique SQL.
- Aucun changement de production, migration ou déploiement.


## Revue sécurité du moteur de commandes — 28 décembre 2026

- Revue corrective : une expression de validation de quantité mal formée dans la première version de la migration a été détectée puis corrigée avant fusion ou production. Version actuelle : `search_path = ''`, tables applicatives qualifiées, verrou advisory pour l'idempotence concurrente, verrouillage ordonné des produits, contrôles de quantités et calcul prix/stock depuis la base. Référence commande avec entropie portée à 64 bits.
- Ajout d'un test pgTAP local avec 5 assertions : SECURITY DEFINER, search_path vide, refus anon, autorisation authenticated, rejet sans authentification. **Pas encore exécuté sur une base PostgreSQL de test.**
- CI étendue aux migrations/tests Supabase et contrôle statique du contrat SQL. Run #163 (`52274940203`) vert sur le commit précédant le seul ajustement d'entropie de la référence. Nouveau run à confirmer sur le head le plus récent.
- Inspection en lecture seule de la production : seulement `categories` et `products`, quatre migrations catalogue appliquées ; aucune migration opérationnelle/commande en production. Scan sécurité sans finding warning. Aucune mutation effectuée.
- PR #9 draft, divergente : 77 ahead / 2 behind. Aucun merge, migration ou déploiement.


## Authentification : renouvellement des sessions — 28 décembre 2026

- Ajout de `resolveAuthUser` : vérifie l'access token, renouvelle le refresh token si nécessaire, vérifie le nouveau token et renouvelle les deux cookies HttpOnly. Les cookies expirés/invalides sont effacés.
- Intégration dans compte, admin, espace vendeur, soumission vendeur et historique commandes. Les rôles continuent d'être vérifiés depuis `app_metadata` côté serveur.
- Longueur minimale du mot de passe à la connexion alignée sur la règle serveur : 8 caractères.
- Run CI #168 a échoué : le retour `Response.json` du loader compte entraînait un type `never`. Correction par le helper React Router `data()` et objet Headers pour conserver les deux cookies. Doublons de contrôles de rôle supprimés.
- Run CI #173 lancé sur le code corrigé ; résultat en attente au moment de la note.

**Reste à faire avant activation** : étendre le renouvellement aux autres actions authentifiées, limiter les abus (rate limiting), finir le parcours de réinitialisation, exécuter pgTAP sur PostgreSQL isolé, revue Supabase Advisors et audit de la fonction SECURITY DEFINER exposée comme RPC restreinte. Le checkout reste désactivé.

PR #9 draft et non fusionnée. Aucun changement de production.


## Revue produit finale — 28 décembre 2026

- **Branche locale :** `feat/final-polish`, créée depuis `feat/security-audit` (`540bfed`).
- **Commit de code :** `5351fc26fe52821aee43a92c2f885b62b1384e0b`.
- **Documentation :** [FINAL_PRODUCT_REVIEW.md](FINAL_PRODUCT_REVIEW.md).

**Corrections livrées :**

- recherche mobile du fil et du catalogue sans hauteur `flex-basis` ;
- actions de fiche produit sans hauteur artificielle en mobile ;
- catalogue : rupture de stock et prix inconnu bloqués, état de disponibilité affiché, compteur de panier redondant supprimé ;
- boutons désactivés réellement distinguables ; libellés `Indisponible` / `Prix à confirmer` sur le fil, le catalogue et la fiche produit ;
- en-tête : panier et liens de session dans le menu mobile, menu long défilable, navigation large repliée jusqu'à 1024 px inclus ;
- wishlist, compte et suivi dotés de l'en-tête/pied de page communs ; wishlist et suivi remis en forme ;
- formulaires d'authentification : labels associés aux champs et erreurs annoncées ; consentement des candidatures dans un flux lisible ; message d'inactivité neutre ;
- labels et états des filtres du catalogue, nettoyage des anciens styles du héros d'accueil et des compteurs inutiles.

**Vérifications observées :**

- `npm test` : **80 tests, 80 réussites, 0 échec**, dont 13 tests `final-polish.test.ts` ;
- `npm run check` : tests, typecheck, build et `wrangler deploy --dry-run` réussis ;
- `npm audit --audit-level=high` : **0 vulnérabilité** ;
- `pglast` : **16 migrations** valides ;
- smoke SSR : 20 routes vérifiées (14 en 200, 5 protégées en 302, 1 inconnue en 404) ;
- audit de liens : 17 ancres internes sur 15 pages, toutes en 200 ;
- audit DOM : aucun contrôle sans nom accessible, aucun champ sans label, aucune image sans `alt`, aucun identifiant dupliqué, un `main` et un `h1` par page ;
- revue visuelle locale en 390, 768, 1024, 1025 et 1440 px, avec données simulées uniquement.

**Limites maintenues :**

- checkout désactivé par défaut ; 16 migrations non appliquées ; Supabase/Storage hébergés non validés ;
- pages protégées non exercées visuellement avec de vraies sessions ; formulaires d'authentification non rendus dans la preview locale non configurée ;
- panier local non autoritaire : des ajouts répétés peuvent dépasser le stock local, la RPC de commande restant la source de vérité ;
- variantes informatives uniquement ; pas de framework E2E automatisé ; rate limiting, concurrence réelle et réinitialisation de mot de passe incomplète.

**Production :** aucun push, merge, déploiement, changement de secret ou migration. PR #9 inchangée.


## Complément panier et wishlist — 28 décembre 2026

- **Branche :** `feat/final-polish` ; **commit de code :** `7a97c1bda14bd079de4e735bee7564d8263e5bb4`.
- **Revue :** états remplis du panier et de la wishlist vérifiés en 390 et 1440 px avec des données locales simulées.
- **Corrections :** slug produit validé et rétrocompatible dans le panier et la wishlist ; titres reliés à `/catalogue/:slug` ; boutons de retrait avec `aria-label` et style de danger cohérent ; placeholder d'image du panier non tronqué ; panier vide redirigé vers `/catalogue`.
- **Vérifications :** `npm test` 80 tests, 80 réussites, 0 échec ; `npm run check` réussi ; `npm audit --audit-level=high` 0 vulnérabilité ; smoke SSR 20 routes sans échec ; liens `/catalogue/...` vérifiés dans le DOM.
- **Limites :** les anciens articles stockés sans slug restent sans lien ; checkout fermé, migrations non appliquées et limites précédentes inchangées.
- **Production :** aucun push, merge, déploiement, changement de secret ou migration.
