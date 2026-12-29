# OPTA — Audit de sécurité et non-régression (objectif 11)

**Date :** 28 décembre 2026  
**Branche :** `feat/security-audit`  
**Périmètre :** authentification, comptes, catalogue, panier, commandes, espace vendeur, livreurs, administration, images, RLS et migrations associées.

## 1. Conclusion

Aucune vulnérabilité critique ou haute non traitée n'a été identifiée dans le périmètre audité.

Trois problèmes ont été corrigés :

1. **Images produits vendeur inaccessibles (défaut fonctionnel majeur).** Les images d'un produit vendeur étaient copiées vers `product_images` avec un chemin `submissions/...`, alors que les routes `/media/:id` et `/media-admin/:id` n'acceptaient que les chemins `products/...`. Les photos des produits vendeurs publiés étaient donc cassées. Correction : acceptation explicite des chemins `products/...` et `submissions/...` pour les médias produits, avec test de régression sur la route publique. Les suppressions Storage administrateur restent limitées aux chemins `products/...` afin de ne pas détruire les originaux de soumission vendeur.
2. **Suppression d'image produit après suspension (intégrité RLS).** La politique de suppression Storage du vendeur vérifiait `product_images` par une sous-requête soumise à la RLS du vendeur. Lorsqu'un produit était suspendu ou dépublié, l'image devenait invisible à cette sous-requête et le vendeur pouvait supprimer l'objet Storage. Correction : helper `is_any_product_image_path()` en `SECURITY DEFINER`, politique de suppression remplacée et test PGlite avec produit suspendu.
3. **Déconnexion avec jeton d'accès expiré (session).** La déconnexion utilisait uniquement le jeton d'accès présent dans le cookie ; s'il était expiré, la révocation serveur pouvait échouer alors qu'un jeton de rafraîchissement valide existait. Correction : `revokeCurrentSession()` résout/renouvelle la session avant `signOut`, puis les cookies sont effacés. Test ajouté sur le renouvellement avant révocation.

Durcissement complémentaire : les erreurs inattendues du parcours livreur sont désormais remplacées par un message générique côté client.

## 2. Corrections et preuves

| Problème | Correction | Preuve |
|---|---|---|
| Chemins d'images vendeur refusés | [product-images.ts](../apps/web/app/lib/product-images.ts), [product-media.server.ts](../apps/web/app/lib/product-media.server.ts) | `product-images.test.ts` : route publique sert un chemin `submissions/...` |
| Suppression Storage après suspension | [20261228200000_security_hardening.sql](../supabase/migrations/20261228200000_security_hardening.sql) | `seller-db.test.ts` + contrat SQL statique |
| Déconnexion d'une session expirée | [auth.ts](../apps/web/app/lib/auth.ts), [account.tsx](../apps/web/app/routes/account.tsx) | `security-access.test.ts` : rafraîchissement puis `logout` avec le nouveau jeton |
| Erreurs livreur trop détaillées | [courier.server.ts](../apps/web/app/lib/courier.server.ts) | Revue de code ; les erreurs connues restent traduites |

## 3. Scénarios obligatoires

| Scénario | Résultat | Preuve exécutée |
|---|---|---|
| Visiteur anonyme | Routes protégées en 302, médias soumission en 404, RPC de commande refusée en anonyme | Smoke SSR + `orders-db.test.ts` |
| Client tente d'accéder à l'administration | Redirection vers `/compte` ; actions admin refusées avant traitement | `security-access.test.ts`, tests de gardes des routes admin |
| Vendeur modifie le produit d'un autre vendeur | Mise à jour directe refusée (`permission denied`) ; RPC de soumission d'un autre vendeur refusée (`Submission not found`) | `seller-db.test.ts` |
| Livreur consulte une mission étrangère | RLS : 0 mission étrangère ; RPC : `Mission not found` | `delivery-db.test.ts` |
| Client modifie le prix depuis le navigateur | Le client n'envoie que `product_id` et `quantity` ; le total est recalculé depuis la base | `orders.test.ts`, `orders-db.test.ts` |
| Deux clients achètent le dernier article | Premier client gagne, second refusé, stock final 0, une seule ligne de commande | `orders-db.test.ts` (deux clients séquentiels) |
| Une commande est rejouée | Même commande et même référence, aucune double décrémentation de stock | `orders-db.test.ts` |
| Une session expirée est renouvelée | Rotation émet les nouveaux cookies HttpOnly ; jeton invalide efface les cookies | `security-access.test.ts` |
| Un upload non autorisé est tenté | Vendeur étranger et client refusés par RLS Storage ; chemins malveillants refusés | `seller-db.test.ts`, `product-images.test.ts` |
| Une transaction échoue en cours d'exécution | Commande multi-lignes refusée, aucun stock partiellement décrémenté | `orders-db.test.ts` |

### Couverture par rôle

- **Anonyme :** smoke SSR, absence d'accès aux routes protégées, refus des RPC de commande en `anon`.
- **Client authentifié :** panier/commande, historique propriétaire, refus d'accès admin, refus d'upload Storage, test de prix navigateur.
- **Vendeur :** cycle de soumission, isolation des soumissions, refus de modification du produit d'un autre, suppression d'image publiée/suspendue contrôlée.
- **Livreur :** candidature liée, profil, missions propres, refus de mission étrangère, transitions et historique.
- **Administrateur :** loader admin, actions admin protégées par session et origine, attribution/transition de commande, audit des permissions.

## 4. Commandes et résultats réellement exécutés

- `npm test` : **67 tests, 67 réussites** ;
- `npm run typecheck` : réussi ;
- `npm run build` : réussi ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `npm audit --audit-level=high` : **0 vulnérabilité** ;
- `pglast` : **16 migrations syntaxiquement valides** ;
- smoke SSR local : `/livreur/tableau-de-bord`, `/vendeur/tableau-de-bord`, `/admin/commandes/:id`, `/admin/commandes` et `/compte` en 302 sans session ; `/media-submission/:uuid` en 404 ; `/livreurs/candidature` accessible ;
- vérification statique des routes : toutes les actions admin utilisent `requireAdminAction`, toutes les actions de route ont un contrôle d'origine ou un helper d'action protégé ;
- recherche statique : aucune utilisation de `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` ; aucune clé `service_role` dans `apps/web/app` ;
- audit SQL statique : chaque tableau public créé par les migrations a la RLS activée, chaque fonction `SECURITY DEFINER` fixe `search_path`, seule `is_published_product_image` est exécutable par `anon`/`public`.

### Tests non exécutés ou indisponibles

- aucun framework E2E automatisé (Playwright/Cypress) n'est installé ou configuré dans le dépôt ;
- aucun serveur PostgreSQL externe, `psql` ou Docker n'est disponible dans cet environnement ; les tests PostgreSQL exécutés sont les tests PGlite ;
- le fichier pgTAP `supabase/tests/20261228100000_create_authenticated_orders.test.sql` n'a pas été exécuté contre un serveur PostgreSQL ;
- le test « deux clients achètent le dernier article » est séquentiel sur une connexion PGlite ; la concurrence multi-connexions réelle n'a pas été exécutée. Les verrous `pg_advisory_xact_lock` et `FOR UPDATE` sont présents et revus statiquement ;
- aucun test contre le Supabase hébergé ni contre Supabase Storage hébergé.

## 5. Risques résiduels connus

- absence de rate limiting applicatif sur les candidatures publiques et la création de commande (checkout désactivé par défaut) ;
- concurrence multi-connexions non exécutée sur PostgreSQL réel ;
- pas de validation contre le Supabase hébergé ni le Storage hébergé ;
- pas de suite E2E automatisée dans le dépôt ;
- migrations non appliquées ;
- réinitialisation de mot de passe encore incomplète (niveau de mot de passe, jeton et session) ;
- checkout, paiements et prestataires logistiques toujours désactivés.

## 6. État de production

Aucune migration appliquée, aucune donnée de production modifiée, aucun secret changé, aucun déploiement, aucun push.
