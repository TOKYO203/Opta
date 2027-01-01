# Audit de la contribution Freebuff

Date : 2026-12-27  
Branche audit : `audit/freebuff-marketplace-security`  
Branche auditée : `freebuff/61a76d6dd2bdf0c6f6bb8263`  
Base de comparaison : `main`

## Verdict

**NO-GO pour merge et déploiement.** La contribution apporte une couverture fonctionnelle utile, mais plusieurs parcours métier exposent des failles d'autorisation et d'intégrité. Aucun merge, déploiement ou changement de schéma de production n'est autorisé par cet audit.

Comparaison Git : 11 commits propres à la branche, 2 commits de retard sur `main`, 27 fichiers modifiés/ajoutés. Aucun run GitHub Actions associé au head commit n'a été retourné lors de la vérification `push`; cela ne prouve pas que tous les workflows sont absents, mais ne constitue pas une validation CI.

## Constats bloquants

### P0 — Contrôle d'accès administrateur absent
- Fichier : `apps/web/app/routes/admin-dashboard.tsx`
- Le loader vérifie uniquement la présence d'un cookie et valide l'utilisateur via Supabase Auth.
- Aucun contrôle de rôle/permission admin côté serveur.
- Conséquence : tout compte authentifié peut atteindre le panneau présenté comme administration.
- Correction : RBAC explicite, vérifié côté serveur pour chaque action et ressource administrative. Masquer un lien dans l'UI ne suffit pas.

### P0 — Création de commande manipulable depuis le client
- Fichier : `apps/web/app/lib/orders.ts`
- Les valeurs `totalMga`, `unitPriceMga`, `quantity`, titres et origines sont acceptées depuis les données client.
- Le navigateur écrit directement dans PostgREST avec la clé publique.
- Aucun recalcul du prix depuis le catalogue ni validation transactionnelle du stock.
- Les écritures commande et lignes sont séparées ; si l'insertion des lignes échoue, la fonction renvoie tout de même `ok: true`.
- Le mode de paiement est forcé à `cash_on_delivery` alors que le checkout propose d'autres options.
- Correction : endpoint serveur authentifié/anti-abus, recalcul des prix depuis la base, validation des quantités/états, transaction SQL atomique, idempotence et snapshot serveur.

### P0 — Exposition de données personnelles par référence
- Fichiers : `apps/web/app/lib/orders.ts`, `apps/web/app/routes/order-tracking.tsx`
- Une référence de commande suffit à récupérer nom, téléphone, adresse, montant et état.
- Correction : accès par session propriétaire ou jeton opaque à forte entropie/OTP, expiration, limitation de débit et minimisation des données affichées.

### P0 — Avis publiables sans identité fiable
- Fichier : `supabase/migrations/20261227170000_add_reviews_and_wishlist.sql`
- La politique d'insertion autorise l'insertion sans authentification fiable (`WITH CHECK (true)` selon la migration auditée).
- Le client peut fournir librement nom, identifiant, note et commentaire.
- Correction : exiger une identité vérifiée, contrôler la propriété et l'éligibilité de l'avis, ajouter modération et rate limiting. Pas d'insertion publique en production.

### P1 — Session d'authentification à fiabiliser
- Fichier : `apps/web/app/lib/auth.ts`
- Le client Supabase est configuré avec `persistSession: false` et `autoRefreshToken: false`.
- Les cookies d'auth doivent être vérifiés sur l'ensemble du cycle de vie : rotation/refresh, révocation, expiration, CSRF, validation des redirects et gestion des erreurs.
- Le fichier contient aussi une configuration Vite de repli distincte des variables runtime ; supprimer toute clé factice/de repli et centraliser la configuration serveur.
- Correction : session serveur robuste, refresh sécurisé, cookies HttpOnly/Secure/SameSite adaptés et tests de session.

### P1 — Parcours vendeur sans autorisation métier démontrée
- Fichiers : `apps/web/app/routes/seller-dashboard.tsx`, `apps/web/app/routes/seller-product-submission.tsx`
- Le dashboard valide une session utilisateur mais pas l'existence d'un profil vendeur approuvé.
- Vérifier l'association Auth UID ↔ profil vendeur et l'ownership de chaque soumission côté serveur.
- Correction : statut vendeur, RBAC et endpoints serveur ; interdire toute soumission au nom d'un autre profil.

### P1 — Wishlist et panier
- Fichiers : `apps/web/app/lib/cart.ts`, `apps/web/app/lib/wishlist.ts`
- Les données localStorage sont non fiables et ne peuvent jamais servir de source de vérité pour prix, stock ou propriété.
- Le parsing vérifie seulement que la valeur est un tableau, sans validation de schéma/quantités.
- Correction : valider strictement les entrées ; le serveur recalcule toujours les montants. Si wishlist distante, RLS owner-only.

### P1 — Détail produit / avis
- Fichier : `apps/web/app/routes/product-detail.tsx`
- Soumission d'avis anonyme, sans vérification d'achat ni protection contre abus.
- Effet React dépendant de `product?.id` mais utilise aussi `env` ; vérifier les dépendances et les erreurs asynchrones.
- Correction : sécuriser le backend des avis, traiter états de chargement/erreur et ajouter tests de navigation.

## Éléments positifs / réutilisables

- Parcours UI catalogue, panier, compte, checkout, confirmation, historique et détail produit : base de travail réutilisable.
- Le panier et la wishlist localStorage peuvent rester des aides UX, sous réserve de validation serveur.
- Le Worker OPTA est distinct du Worker `optimus`; aucune action sur ce dernier n'a été effectuée.

## Tests et critères avant merge

1. Installer depuis lockfile et exécuter lint, typecheck, build et tests unitaires.
2. Ajouter tests négatifs d'accès : visiteur, utilisateur simple, vendeur non approuvé, vendeur approuvé, admin.
3. Tester les manipulations de prix, quantité, identifiant vendeur et référence commande.
4. Tester l'échec d'insertion des lignes : aucune commande partielle ne doit être considérée comme réussie.
5. Tests SQL/RLS (pgTAP ou équivalent) pour toutes les tables touchées, anon et authenticated.
6. Tester refresh/logout/expiration/CSRF/redirects.
7. Tester l'accès au suivi avec référence devinée et l'absence d'exposition PII.
8. Valider migrations dans un environnement de test isolé ; ne pas les appliquer en production dans le cadre de cet audit.
9. Rebaser/intégrer les deux commits de retard sans écraser les garde-fous récents.
10. Ouvrir une PR non-draft uniquement après correction des P0 et CI verte.

## Configuration Cloudflare

Les variables runtime `SUPABASE_URL` et `SUPABASE_ANON_KEY` ont été ajoutées comme secrets au Worker `opta` et leur présence a été vérifiée par nom. La clé utilisée est une clé publishable/anon, jamais une `service_role`. Aucun secret n'est stocké dans ce dépôt. Cette configuration ne corrige pas les défauts applicatifs ci-dessus et ne déploie pas la branche Freebuff.

## Décision

**Conserver la contribution comme base de développement. Ne pas merger ni déployer avant correction des P0, validation des migrations et CI complète.**
