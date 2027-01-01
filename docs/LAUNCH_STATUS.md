# OPTA — État du lancement

Date de mise à jour : 29 décembre 2026

> **Mise en production — 28 décembre 2026 :** la PR [#10](https://github.com/TOKYO203/Opta/pull/10) a été fusionnée dans `main` (merge `9f029d7f6602cd53428818275ae508f43cb285a2`, puis `fdc663d40d5620d14e280c9c7268d40c358307c4` pour la vérification de déploiement). Les **17 migrations** Supabase sont appliquées, le Worker `opta` est déployé et le run de production `52376358784` est réussi. Le site public répond. Le contact officiel `fondationoptimus@gmail.com` est configuré, les formulaires de pré-candidature sont actifs et le premier administrateur est invité avec le rôle `admin` (email en attente de vérification). Le lancement commercial reste **NO-GO** : 0 catégorie, 0 produit publié, checkout désactivé. Voir [FINAL_PRODUCT_REVIEW.md](FINAL_PRODUCT_REVIEW.md).

> **Objectif 17 — 29 décembre 2026 (déployé) :** la vitrine marketplace est en production (header/footer, accueil, catalogue filtré/trié/paginé, fiche produit, cartes) avec 9 catégories, **58 produits fictifs** et 58 visuels CC0/PD. La migration `20261229130000_marketplace_demo_catalogue.sql` et le seed `supabase/seed/demo_catalogue.sql` sont appliqués ; le Worker `opta` a été déployé par le run `52433973543` (commit `30cce52`, validation et vérification publiques réussies). La production contient 58 produits `is_demo = true`, 5 produits mis en avant, 4 ruptures et **0 produit réel**. Le lancement commercial reste NO-GO ; les démos doivent être retirées avant lancement. Voir [DEMO_CATALOGUE.md](DEMO_CATALOGUE.md).

> **Correctif récupération du mot de passe — 29 décembre 2026 (déployé) :** le lien de récupération Supabase arrivait sur la racine du site (`redirect_to=https://opta.carabin.workers.dev`) au lieu de `/definir-mot-de-passe`. L'application détecte désormais le fragment `type=recovery` sur n'importe quelle page et le redirige vers le formulaire ; les liens expirés/déjà utilisés affichent un message explicite et un lien pour demander un nouvel email. Le parcours complet a été testé avec un compte de test supprimé ensuite. Déploiement run `52503825816` (commit `37da016`), validation et test de production réussis. Voir [PASSWORD_RECOVERY.md](PASSWORD_RECOVERY.md).

## État exécutif

**Statut : site déployé / lancement commercial NO-GO.** Le Worker `opta` sert la vitrine marketplace déployée (`37da016`, correctif de récupération inclus), 18 migrations sont appliquées et la base de production contient 9 catégories, 58 produits de démonstration et 58 images, dont 5 produits mis en avant et 4 ruptures. Le premier compte administrateur existe avec l'email confirmé et le rôle `admin` ; le propriétaire n'a pas encore finalisé la définition d'un nouveau mot de passe via le parcours de récupération, désormais corrigé et testé. Le checkout et le suivi public restent désactivés. Les produits fictifs doivent être retirés avant toute ouverture commerciale.

- URL publique à conserver : https://opta.carabin.workers.dev
- Worker : `opta` (ne pas toucher au Worker distinct `optimus`).
- Dépôt : `TOKYO203/Opta`.
- Production : PR [#10](https://github.com/TOKYO203/Opta/pull/10) fusionnée le 28 décembre 2026 (merge `9f029d7f6602cd53428818275ae508f43cb285a2`), puis vérification de déploiement corrigée sur `main` (`fdc663d40d5620d14e280c9c7268d40c358307c4`), run `52376358784` réussi.
- Dernier déploiement vitrine : run `52433973543` réussi le 29 décembre 2026 sur `main` (`30cce52`), validation, déploiement et vérification des routes publiques réussis.
- Dernier déploiement correctif : run `52503825816` réussi le 29 décembre 2026 sur `main` (`37da016`), validation, déploiement et vérification des routes publiques réussis.
- Migrations : **18 migrations appliquées** en production ; le ledger est aligné sur les versions locales, dont `20261229130000_marketplace_demo_catalogue.sql`.
- Données de production : **1 auth user** (admin, email confirmé ; le propriétaire n'a pas encore finalisé la définition d'un nouveau mot de passe), **1 profil admin**, 1 événement d'audit `admin.bootstrap`, **9 catégories**, **58 produits** (tous `is_demo = true`, aucun produit réel), **58 images**, 5 produits mis en avant. Les données fictives sont identifiées et le trigger anti-commande est actif.
- Ancienne PR [#9](https://github.com/TOKYO203/Opta/pull/9) : toujours ouverte et draft, non fusionnée ; elle ne correspond pas au code déployé.

## Fonctions et état réel

| Domaine | État vérifié |
|---|---|
| Vitrine, catalogue et détail produit | Vitrine marketplace déployée ; 58 produits de démonstration identifiés, 0 produit réel ; retrait des démos avant lancement |
| Authentification | Inscription, connexion et déconnexion présentes ; cycle de refresh, CSRF et récupération complète à finaliser |
| Panier | LocalStorage côté navigateur, ajout/modification/retrait/vidage et persistance ; données client non fiables pour le calcul d'une commande |
| Checkout | Désactivé par défaut ; moteur transactionnel et formulaire prêts derrière `OPTA_CHECKOUT_ENABLED`, non activés en production |
| Commandes, historique et suivi | Historique propriétaire authentifié et workflow administrateur des statuts implémentés et testés en PGlite ; suivi public par référence/téléphone toujours suspendu |
| Avis | Lecture présente ; écriture suspendue en attendant achat vérifié et modération |
| Wishlist | Interface présente ; migrations appliquées en production |
| Vendeur | Candidature, profil, brouillons, photos, soumission, validation administrative et commandes autorisées implémentés ; migrations appliquées en production |
| Livreur | Candidature liée, profil, missions propres, détails de livraison, transitions et historique implémentés ; migrations appliquées en production |
| Administration | Commandes détaillées, attribution de livreur, transitions et historique opérationnels ; migrations appliquées en production |
| Logistique, remboursements et COD | Missions et statuts contrôlés côté base, sans tarif de livraison ni paiement simulé ; schéma appliqué en production |
| Sécurité et RLS | Audit des rôles, gardes d'actions, RLS, migrations et scénarios obligatoires ; 89 tests de non-régression ; risques résiduels documentés |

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
- Mise à jour 1er janvier 2027 : PR #11 fusionnée dans `main` au merge commit `ba6f23533e6f2cc9523579eba1306c75217feb89`.
- Run `main` `53125197967` vert sur ce merge.
- Déploiement Worker autorisé et réussi dans `53128640649` au commit `ba6f23533e6f2cc9523579eba1306c75217feb89`; les routes production vérifiées par le workflow ont réussi.
- Migration `20270101093000_delivery_live_positions.sql` n’a pas été appliquée en production : aucune session CLI Supabase n’était disponible dans cette session.
- Un workflow manuel dédié a été ajouté dans `.github/workflows/opta-delivery-migration.yml`. Il cible uniquement le projet OPTA, exige confirmation du project ref, prévisualise les migrations en attente et refuse toute application si autre chose que la migration GPS est pending. Il nécessite `SUPABASE_ACCESS_TOKEN` et `SUPABASE_DB_PASSWORD` configurés comme secrets de l’environnement GitHub `production`.

## Blocages avant lancement

1. Rebaser/intégrer les 2 commits manquants de `main`, examiner les conflits et préserver les garde-fous.
2. Terminer audit auth : refresh token, expiration, logout, Origin/CSRF, récupération/reset password et autorisation serveur.
3. Activer les APIs serveur transactionnelles de commande (le moteur et l'historique sont livrés, mais le checkout reste désactivé par défaut) : appliquer les migrations, ajouter le rate limiting et valider la concurrence.
4. Valider le recalcul serveur des prix/stocks, l'idempotence et les transitions métier sur un Supabase isolé puis hébergé (PGlite est déjà vert).
5. Compléter les tests E2E couvrant les rôles, le panier, la commande, l'historique et les cas négatifs.
6. Vérifier CI sur le head exact après les derniers commits.
7. Revue humaine finale UX, responsive, accessibilité, données et processus opérationnels (revue technique interne déjà réalisée : 84 tests, audit DOM et vérifications visuelles locales).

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

- `npm test` : **84 tests, 84 réussites, 0 échec**, dont 13 tests `final-polish.test.ts` ;
- `npm run check` : tests, typecheck, build et `wrangler deploy --dry-run` réussis ;
- `npm audit --audit-level=high` : **0 vulnérabilité** ;
- `pglast` : **17 migrations** valides ;
- smoke SSR : 20 routes vérifiées (14 en 200, 5 protégées en 302, 1 inconnue en 404) ;
- audit de liens : 17 ancres internes sur 15 pages, toutes en 200 ;
- audit DOM : aucun contrôle sans nom accessible, aucun champ sans label, aucune image sans `alt`, aucun identifiant dupliqué, un `main` et un `h1` par page ;
- revue visuelle locale en 390, 768, 1024, 1025 et 1440 px, avec données simulées uniquement.

**Limites maintenues :**

- checkout désactivé par défaut ; 17 migrations appliquées en production ; Supabase/Storage hébergés non validés pour les parcours applicatifs ;
- pages protégées non exercées visuellement avec de vraies sessions ; formulaires d'authentification non rendus dans la preview locale non configurée ;
- panier local non autoritaire : des ajouts répétés peuvent dépasser le stock local, la RPC de commande restant la source de vérité ;
- variantes informatives uniquement ; pas de framework E2E automatisé ; rate limiting, concurrence réelle et réinitialisation de mot de passe incomplète.

**Production :** PR #10 fusionnée dans `main` et Worker `opta` déployé (run `52376358784`). Aucune donnée commerciale créée.


## Complément panier et wishlist — 28 décembre 2026

- **Branche :** `feat/final-polish` ; **commit de code :** `7a97c1bda14bd079de4e735bee7564d8263e5bb4`.
- **Revue :** états remplis du panier et de la wishlist vérifiés en 390 et 1440 px avec des données locales simulées.
- **Corrections :** slug produit validé et rétrocompatible dans le panier et la wishlist ; titres reliés à `/catalogue/:slug` ; boutons de retrait avec `aria-label` et style de danger cohérent ; placeholder d'image du panier non tronqué ; panier vide redirigé vers `/catalogue`.
- **Vérifications :** `npm test` 84 tests, 84 réussites, 0 échec ; `npm run check` réussi ; `npm audit --audit-level=high` 0 vulnérabilité ; smoke SSR 20 routes sans échec ; liens `/catalogue/...` vérifiés dans le DOM.
- **Limites :** les anciens articles stockés sans slug restent sans lien ; checkout fermé, migrations appliquées et limites précédentes inchangées.
- **Production :** opération de release réalisée ; voir la section de mise en production ci-dessous.


## Mise en production — 28 décembre 2026

**Release :**

- PR [#10](https://github.com/TOKYO203/Opta/pull/10) fusionnée dans `main` au commit de merge `9f029d7f6602cd53428818275ae508f43cb285a2`.
- Premier run de déploiement `52375883950` : le Worker a été déployé, mais la vérification a échoué car le workflow cherchait encore l'ancien texte « Le quotidien ».
- Correction du contrôle dans `.github/workflows/opta-production-deploy.yml`, commit `fdc663d40d5620d14e280c9c7268d40c358307c4`.
- Second run `52376358784` : **réussi**, incluant `npm run check`, le déploiement Wrangler et la vérification des routes publiques `/`, `/catalogue`, `/vendeurs`, formulaires de candidature, `/confidentialite` et `/healthz`.

**Migrations Supabase :**

- **17 migrations appliquées** ; le ledger de production est aligné sur les 17 versions locales.
- Les 12 migrations opérationnelles auparavant en attente ont été appliquées.
- Parité des fonctions rétablie pour les migrations appliquées manuellement ; correction du chemin `v_published_at` dans `admin_save_product`.
- Migration `20261228210000_harden_trigger_function_grants.sql` appliquée : les fonctions trigger `SECURITY DEFINER` ne sont plus exécutables comme RPC publiques.
- Advisors restants : 1 fonction `anon` (`is_published_product_image`, intentionnelle pour la politique Storage), 27 RPC/fonctions authentifiées contrôlées par permissions internes, 13 avertissements de politiques RLS permissives cumulées ; aucun problème de santé.

**État de production :**

- `auth.users` : 1 (compte invité, email non vérifié) ; `public.profiles` : 1 ; administrateurs : 1.
- `public.categories` : 0 ; `public.products` : 0.
- Le site public répond en 200, sans erreur de fil ni de catalogue ; le catalogue affiche son état vide.
- Le contact officiel `fondationoptimus@gmail.com` est configuré ; les formulaires de pré-candidature vendeur/livreur sont actifs et le contact est affiché sur la page légale.
- Le checkout reste désactivé (`OPTA_CHECKOUT_ENABLED` absent) et le suivi public par référence reste suspendu.
- Aucun secret Cloudflare n'a été modifié, aucune donnée commerciale n'a été inventée.

**Actions restantes avant lancement commercial :**

1. Faire accepter l'invitation et vérifier l'email du premier administrateur.
2. Tester la connexion, le back-office et le cycle produit de validation.
3. Créer les catégories et produits via le back-office, puis valider les fiches publiques avec de vraies images et de vrais comptes.
4. Valider l'authentification, les espaces vendeur/livreur, les images Storage hébergées et les parcours réels.
5. Tester le checkout sur un environnement isolé avec concurrence, idempotence, rate limiting et session rafraîchie avant d'activer `OPTA_CHECKOUT_ENABLED`.
6. Finaliser la réinitialisation de mot de passe et la couverture E2E.


## Objectif 15 — initialisation du premier administrateur — 28 décembre 2026

**Contact confidentialité :**

- `OPTA_PRIVACY_CONTACT` est configuré à `fondationoptimus@gmail.com` dans `apps/web/wrangler.toml` et déployé.
- Vérifié en production : `fondationoptimus@gmail.com` et son lien `mailto:` sont présents sur `/confidentialite`, `/vendeurs/candidature` et `/livreurs/candidature`, absents de `/`, `/catalogue` et `/vendeurs`.
- Les formulaires de candidature vendeur et livreur sont actifs (formulaire rendu, plus de message d'inactivité).

**Authentification :**

- `site_url` Supabase Auth configuré sur `https://opta.carabin.workers.dev` et `uri_allow_list` sur `https://opta.carabin.workers.dev,https://opta.carabin.workers.dev/**`.
- Nouveau parcours `/definir-mot-de-passe` déployé pour consommer les jetons d'invitation ou de récupération et définir le mot de passe ; `/mot-de-passe-oublie` redirige vers ce parcours.
- Aucun mot de passe connu n'a été créé ni partagé ; aucune clé `service_role` n'a été exposée.

**Premier administrateur :**

- Compte inexistant avant l'opération ; invitation Supabase envoyée le `2026-12-28T21:13:01Z` à `onjaandrianantenainafetramandr@gmail.com` (user id `b57bc6a9-a2cc-48a9-b632-34a9551994e3`).
- `raw_app_meta_data.role = "admin"` dans `auth.users` et `public.profiles.role = "admin"` ; un seul administrateur.
- Événement `admin.bootstrap` enregistré dans `public.audit_events`.
- `email_confirmed_at` est encore `null` : l'acceptation de l'invitation par l'utilisateur est requise.

**Sécurité vérifiée :**

- Un utilisateur authentifié non-admin appelant `admin_update_user_profile` reçoit `42501: Admin permission required`.
- Une mise à jour directe de `public.profiles` par un utilisateur `authenticated` est refusée (`42501: permission denied for table profiles`).
- Un porteur des claims du compte promu obtient `has_admin_permission('users.read')`, `('products.write')` et `('orders.write')` à `true`.

**Vérifications :**

- `npm test` : 84 tests, 84 réussites, 0 échec.
- `npm run check` : réussi ; CI `52386232223` verte sur `a3f0a959e25e5d5eb65bdf05aaedfce875b72b74`.
- Déploiement du parcours de mot de passe : run `52386450068`, réussi.

**En attente :** acceptation de l'invitation et définition du mot de passe par le propriétaire, puis validation réelle de la connexion et du back-office, et cycle produit de test.
