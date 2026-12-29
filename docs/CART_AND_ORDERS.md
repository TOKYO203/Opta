# OPTA — Panier, checkout et commandes

**Date :** 28 décembre 2026
**Branche :** `feat/checkout-orders`
**Migrations de commande :** `20261227163000_add_partner_applications_and_operations.sql`, `20261228100000_create_authenticated_orders.sql`, `20261228170000_order_history_owner_access.sql` (toutes **non appliquées**)
**Documentation liée :** [PRODUCT_DETAIL.md](PRODUCT_DETAIL.md), [HOME_FEED.md](HOME_FEED.md), [LAUNCH_STATUS.md](LAUNCH_STATUS.md)

## 1. État d'activation

Le checkout reste **désactivé par défaut**. Le moteur transactionnel, le formulaire de commande, l'historique propriétaire et les tests isolés sont livrés, mais l'activation commerciale dépend encore de décisions et d'opérations non réalisées :

1. les migrations `20261227163000`, `20261228100000` et `20261228170000` doivent être appliquées et vérifiées dans un environnement isolé puis en production avec accord explicite ;
2. la variable serveur `OPTA_CHECKOUT_ENABLED` doit valoir exactement `true` (elle n'est pas définie dans ce lot) ;
3. un contrôle d'abus / rate limiting de création de commandes reste à ajouter ;
4. le verrouillage concurrent est conçu et vérifié statiquement, mais n'a pas été exécuté sur une base PostgreSQL multi-connexions ; PGlite valide le reste du comportement transactionnel ;
5. la création et l'historique n'ont pas été exercés contre le projet Supabase hébergé ;
6. seul le paiement à la livraison (COD) est proposé ; aucun prestataire de paiement n'est activé.

Le contrôle est appliqué côté serveur dans le loader et l'action de `/checkout`. Sans flag ou sans configuration Supabase, la page reste l'écran « Commande temporairement indisponible », sans formulaire ni bouton de confirmation. Aucune commande n'est simulée.

## 2. Panier

Le panier reste stocké dans le navigateur (`localStorage`, clé `opta_cart`) et n'est jamais une source de vérité commerciale.

- ajout, fusion des doublons, modification de quantité, retrait et vidage ;
- normalisation à la lecture : identifiants, noms, prix, quantités et URLs d'images ;
- bornes : 50 lignes maximum, 99 unités par produit, quantités entières ;
- conservation des images relatives `/media/:id` ou HTTP(S) validées ;
- événement `opta:cart-updated` pour synchroniser le compteur d'en-tête ;
- page panier avec prix unitaire, sous-total, total estimé, commande et suppression ;
- si un prix est inconnu, le passage en caisse est bloqué avec un message explicite.

Le total et les prix affichés dans le panier et le résumé ajouté au checkout sont **indicatifs**. Le montant final est toujours calculé par le serveur.

## 3. Checkout

Le loader et l'action exigent :

- `OPTA_CHECKOUT_ENABLED === "true"` ;
- une configuration Supabase HTTPS valide ;
- une session utilisateur vérifiée par les cookies HttpOnly, avec rafraîchissement serveur si nécessaire ;
- une requête de même origine pour l'action (protection CSRF).

Le formulaire collecte uniquement :

- le nom, le téléphone et l'adresse de livraison ;
- la zone pilote fixée à `Antananarivo` ;
- le paiement à la livraison (COD).

Le navigateur transmet au serveur les identifiants produits et quantités. Il n'envoie aucun prix, aucun titre, aucun total ni mode de paiement alternatif. Le serveur action :

1. valide le panier (forme, nombre de lignes, quantités) ;
2. appelle la RPC `create_authenticated_order` avec le jeton d'accès de la session ;
3. ne transmet que `product_id` et `quantity` ;
4. retourne l'identifiant, la référence et le total calculés par la base ;
5. ne vide le panier et ne redirige vers la confirmation qu'après une réponse serveur réussie.

Un identifiant d'idempotence UUID est généré côté navigateur et conservé pour les tentatives de la même commande. En cas de perte de réponse après un commit serveur, une nouvelle tentative avec la même clé retourne la commande existante plutôt que de recréer une commande ou de décrémenter à nouveau le stock.

La confirmation `/commande/:reference` n'affiche le détail que si l'utilisateur connecté est propriétaire de la commande. Sans session ou sans correspondance, elle reste un écran générique et ne prétend pas qu'une commande a été enregistrée.

## 4. Moteur serveur

Le RPC `public.create_authenticated_order` est `security definer`, avec `search_path = ''`, exécutable uniquement par `authenticated`.

- vérifie `auth.uid()` ;
- verrouille l'utilisateur et la clé d'idempotence par verrou advisory ;
- recherche une commande déjà créée avec la même clé user ;
- valide les données client et les lignes du panier ;
- verrouille les produits publiés en ordre UUID déterministe (`for update`) ;
- relit le prix et le stock depuis `public.products` ;
- refuse un produit non publié, sans prix valide ou à stock insuffisant ;
- calcule le total avec les prix de la base ;
- décrémente le stock et crée les lignes `order_items` avec snapshots ;
- crée une commande `confirmed` en COD et un événement d'audit ;
- retourne `order_id`, `order_reference` et `total_mga`.

Toute erreur annule la transaction. La contrainte unique `(user_id, idempotency_key)` complète le verrou applicatif. Les lignes sont agrégées par produit avant verrouillage et décrément.

## 5. Historique propriétaire

La migration `20261228170000_order_history_owner_access.sql` ajoute :

- `grant select` sur `orders` et `order_items` pour `authenticated` ;
- une policy de lecture des commandes limitée à `user_id = auth.uid()` ;
- une policy de lecture des lignes limitée à une commande du même propriétaire.

`/historique-commandes` exige une session, appelle `loadOwnerOrders` avec le jeton d'accès et une requête filtrée par utilisateur, puis affiche les commandes, lignes, montants, statuts et informations de livraison. Les données ne sont pas accessibles par référence seule. La page d'historique est reliée depuis le compte et l'en-tête.

## 6. Vérifications observées

- `npm test` : **42 tests, 42 réussites** ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : **12 migrations syntaxiquement valides** ;
- test PostgreSQL embarqué `orders-db.test.ts` :
  - création d'une commande authentifiée avec deux produits ;
  - total recalculé à **22 500 MGA** à partir des prix de la base ;
  - stock décrémenté de 5 à 3 et de 2 à 1 ;
  - même clé d'idempotence : même commande, aucune nouvelle décrémentation ;
  - produit brouillon refusé ;
  - stock insuffisant refusé ;
  - quantité zéro refusée ;
  - exécution anonyme refusée ;
  - le propriétaire lit sa commande et ses deux lignes, l'autre utilisateur en lit zéro ;
- smoke SSR local sans configuration :
  - `/checkout` affiche l'état indisponible, sans bouton de confirmation ;
  - `/panier` contient les éléments de panier ;
  - `/historique-commandes` redirige vers la connexion avec retour sécurisé ;
  - `/commande/OPTA-TEST` reste générique et n'affiche pas de fausse réussite.

## 7. Limites

- pas de rate limiting de création ;
- pas de test de concurrence multi-sessions sur PostgreSQL ;
- pas de sélection de variante dans le panier ou la commande ;
- panier local non partagé entre appareils ;
- historique limité aux 50 commandes les plus récentes, sans pagination ;
- une seule zone pilote (`Antananarivo`) et un seul moyen de paiement (COD) ;
- pas de suivi public par référence ou téléphone : le suivi reste fermé ;
- pas de remboursement, paiement en ligne ou logistique opérationnelle.

## 8. Conditions d'activation

1. Appliquer les migrations de commande dans un projet Supabase isolé, exécuter les tests et vérifier les policies/grants avec les rôles `anon`, `authenticated` et un compte réel.
2. Ajouter un rate limiting et refaire la revue de sécurité de la fonction `security definer`.
3. Configurer `OPTA_CHECKOUT_ENABLED=true` uniquement après validation de la migration et des tests sur l'environnement cible.
4. Exécuter un test E2E : connexion, ajout au panier, commande COD, vérification du stock, historique propriétaire, tentative d'accès par un autre compte.
5. Ne jamais exposer la clé `service_role` au navigateur ; le moteur n'en dépend pas.
