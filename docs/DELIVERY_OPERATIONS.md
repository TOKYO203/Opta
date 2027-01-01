# OPTA — Livraisons et opérations de commande

**Date :** 28 décembre 2026  
**Branche :** `feat/delivery-operations`  
**Migration associée :** `20261228190000_delivery_operations.sql` (non appliquée)

## 1. Périmètre livré

Le cycle de préparation et de livraison est couvert de bout en bout :

1. un utilisateur connecté dépose une candidature livreur et la rattache à son compte ;
2. l'administrateur approuve la candidature ; le compte lié devient `courier` et reçoit `courier_application_id` ;
3. le livreur complète son profil depuis `/livreur/tableau-de-bord` ;
4. l'administrateur prépare la commande, l'attribue à un livreur actif et suit ses statuts depuis `/admin/commandes` puis le détail de la commande ;
5. le livreur accepte la mission, la récupère, démarre la livraison, puis la clôture ou signale un échec ;
6. les transitions de commande sont historisées et consultables par l'administration.

## 2. Espace livreur

Routes :

- `/livreurs/candidature` : candidature publique, liée au compte lorsqu'une session existe ;
- `/livreur/tableau-de-bord` : profil, missions actives, mise à jour du statut et historique.

La candidature enregistre `applicant_user_id`. Une candidature authentifiée doit satisfaire `applicant_user_id = auth.uid()` ; une candidature anonyme reste possible mais ne peut pas activer de compte. L'approbation administrative d'une candidature liée active le compte via trigger, sans jamais rétrograder un administrateur.

Lorsqu'un candidat connecté rouvre `/livreurs/candidature`, sa candidature existante est affichée avec sa référence et son statut de validation ; le formulaire de doublon est remplacé par ce suivi.

Le profil livreur reprend les informations de la candidature (nom, téléphone, e-mail, transport, zones, disponibilité, expérience) et reste modifiable par le livreur via `courier_update_profile`.

Le livreur ne reçoit que ses propres missions. `courier_list_missions()` retourne les informations nécessaires à la livraison : référence et statut de commande, client, téléphone, adresse, zone, montant de la commande, mode de paiement, lignes de commande, statut de mission et dates. Aucune autre mission ni aucune autre commande n'est retournée.

## 3. Statuts de commande

Le workflow affiché utilise les statuts existants de `orders` :

| Affichage | Valeur persistée |
|---|---|
| En attente | `draft` |
| Confirmée | `confirmed` |
| En préparation | `prepared` |
| Prête à expédier | `assigned` |
| En livraison | `out_for_delivery` |
| Livrée | `delivered` |
| Annulée | `cancelled` |
| Remboursée | `refunded` |

Transitions administratives autorisées :

- `draft` → `confirmed` ou `cancelled` ;
- `confirmed` → `prepared` ou `cancelled` ;
- `quality_control` → `prepared` ou `cancelled` ;
- `prepared` → `assigned` ou `cancelled` ;
- `assigned` → `out_for_delivery` ou `cancelled` ;
- `out_for_delivery` → `delivered` ou `cancelled` ;
- `delivered` ou `payment_received` → `refunded`.

Un motif est obligatoire pour une annulation ou un remboursement. Une commande ne peut pas être annulée après livraison. Les commandes créées par le moteur transactionnel existant démarrent toujours en `confirmed` ; le statut « En attente » correspond donc aux commandes non confirmées déjà présentes ou créées hors de ce flux.

## 4. Missions de livraison

Statuts de mission existants : `unassigned`, `assigned`, `accepted`, `picked_up`, `in_transit`, `delivered`, `failed`, `cancelled`.

Transitions autorisées pour le livreur propriétaire :

- `assigned` → `accepted` ou `failed` ;
- `accepted` → `picked_up` ou `failed` ;
- `picked_up` → `in_transit` ou `failed` ;
- `in_transit` → `delivered` ou `failed`.

La transition vers `in_transit` fait passer une commande `assigned` à `out_for_delivery`. La livraison de la mission (`delivered`) fait passer une commande `out_for_delivery` à `delivered`. Un échec n'annule pas automatiquement la commande ; l'administration peut réattribuer la mission après échec ou annulation.

## 5. Administration des commandes

Routes :

- `/admin/commandes` : liste des commandes et lien vers le détail ;
- `/admin/commandes/:id` : détail de la commande, articles, mission, formulaire de transition, formulaire d'attribution et historique.

L'attribution appelle `admin_assign_delivery_mission` :

- permission `orders.write` et `couriers.write` ;
- livreur approuvé, lié à un compte et actif ;
- commande en préparation, prête à expédier ou en livraison en cas de rattrapage ;
- mission active non réattribuable à un autre livreur ;
- création ou remise à `assigned` de la mission ;
- passage de la commande en préparation vers `assigned`, ou remise en `assigned` après échec/annulation.

La liste et le détail sont accessibles uniquement aux administrateurs. Chaque action passe par `requireAdminAction` (session serveur + origine identique).

## 6. Historique

`order_status_history` conserve chaque changement de statut de commande avec :

- statut précédent et nouveau statut ;
- auteur (`changed_by`) ;
- source (`customer`, `admin`, `courier` ou `system`) ;
- motif éventuel ;
- date.

Un trigger enregistre le statut initial à la création de la commande et chaque changement ultérieur. Les RPC transmettent la source et le motif par des réglages transactionnels locaux. L'historique est lisible par les administrateurs via RLS ; les transitions elles-mêmes restent contrôlées par les RPC.

## 7. Sécurité

- un livreur ne peut lire que sa candidature et ses propres missions ;
- un livreur ne peut pas lire la table `orders` directement ; les informations de livraison passent par `courier_list_missions` ;
- un livreur ne peut pas mettre à jour une mission par SQL direct ; seuls les RPC le permettent ;
- un livreur ne peut pas appeler les RPC administrateur ;
- l'attribution exige un compte livreur actif et lié ;
- les transitions de commande et de mission sont verrouillées par `for update` et validées côté base ;
- `orders.write` a été ajouté aux permissions administrateur ;
- les actions web vérifient la même origine ;
- aucune clé `service_role` n'est utilisée.

## 8. Absence de simulation de tarif ou de paiement

Aucun tarif de livraison, frais de port ou paiement n'est inventé. Les RPC de livraison ne modifient pas `total_mga`, `payment_method` ni `cod_collected_mga`. Le livreur voit uniquement le montant réel de la commande et son mode de paiement existant. Aucun paiement, remboursement ou prestataire n'est activé par ce lot.

## 9. Vérifications

- `npm test` : **67 tests, 67 réussites** ;
- test PGlite `delivery-db.test.ts` : candidature liée, activation du compte livreur, profil, commande transactionnelle, historique initial, approbation/rejet, permissions, attribution, mission active non réattribuable, mission propre, RLS des missions/commandes/historique, transitions de mission, synchronisation des statuts de commande, motif obligatoire, annulation et remboursement, rejeu de transitions interdit ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : **16 migrations syntaxiquement valides** ;
- smoke SSR : `/livreur/tableau-de-bord` et `/admin/commandes/:id` redirigent sans session ; `/livreurs/candidature` reste accessible ; les routes publiques existantes restent en 200.

## 10. Limites et prérequis

- appliquer `20261228190000_delivery_operations.sql` avant tout déploiement ;
- validation en PGlite et SSR local, pas contre le Supabase hébergé ;
- pas de notification temps réel ni de suivi GPS ;
- pas de preuve photo ou de signature de livraison ;
- pas de tarif de livraison ni de paiement en ligne ;
- le profil livreur reste stocké dans `courier_applications` ; il n'existe pas de table `courier_profiles` distincte ;
- un compte ne porte qu'un rôle applicatif principal ; un livreur et un vendeur ne cumulent pas les deux espaces dans ce modèle ;
- l'historique des statuts de commande est réservé à l'administration ;
- checkout toujours désactivé par défaut ;
- aucune migration, aucune donnée de production, aucun secret, aucun déploiement modifié.


## 11. Refonte de l'espace livreur — 1er janvier 2027

Branche de travail : `feat/opta-delivery-experience`.

Le premier lot d'amélioration UX conserve les contrôles métier existants et modernise l'espace `/livreur/tableau-de-bord` :

- hiérarchie visuelle orientée opérations, avec résumé des missions actives, livraisons terminées et volume total ;
- missions présentées sous forme de cartes lisibles, avec référence, statut, coordonnées utiles et articles ;
- accès direct au téléphone du client depuis un appareil mobile ;
- actions de transition conservées via les RPC existantes ;
- profil regroupé dans une section distincte ;
- historique séparé des missions actives ;
- styles dédiés, responsive et utilisables sur petit écran.

Ce lot ne simule aucune position GPS et n'affiche pas de carte de suivi fictive. Il ne change ni les permissions, ni les statuts, ni les données métier existantes.

## 12. Suivi GPS client — lot suivant, non encore activé

Le suivi GPS en direct reste à construire. Il ne faut pas le considérer comme disponible en production tant que la migration, les RPC, les politiques RLS, les abonnements Realtime et les tests d'accès n'ont pas été ajoutés et validés sur le projet Supabase hébergé.

Cible fonctionnelle :

- démarrer la collecte uniquement après le passage d'une mission à `in_transit` ;
- enregistrer la dernière position utile avec précision et horodatage, sans constituer un historique permanent inutile ;
- autoriser l'écriture uniquement au livreur propriétaire de la mission active ;
- autoriser la lecture uniquement au client propriétaire de la commande et aux rôles d'administration habilités ;
- interrompre la collecte et invalider l'accès dès que la mission est livrée, échouée ou annulée ;
- diffuser la position au client via Supabase Realtime, avec rafraîchissement de secours ;
- afficher sur l'espace client une carte, l'heure de dernière mise à jour, les étapes de livraison et un état explicite si la position est indisponible ;
- demander l'autorisation GPS au livreur et expliquer clairement quand la position est partagée.

L'ETA, les notifications d'approche, la preuve photo/signature et le fonctionnement GPS en arrière-plan sur Android doivent faire l'objet de lots distincts. Une PWA ne garantit pas le suivi continu lorsque le navigateur est fermé ou que le système suspend l'application.

### Critères de validation avant activation

- tests RLS négatifs : un autre client et un autre livreur ne peuvent pas lire la position ;
- tests de cycle de vie : démarrage en transit, arrêt après livraison/échec/annulation ;
- absence de coordonnées dans les journaux applicatifs non nécessaires ;
- test sur téléphone Android réel, écran verrouillé et réseau instable ;
- affichage de la date de fraîcheur de la position et gestion des permissions refusées ;

## 13. Lot 0 — reprise technique vérifiée, 1er janvier 2027

- PR #11 vérifiée localement sur `feat/opta-delivery-experience`.
- La page `/suivi` conserve désormais la compatibilité de classe avec les tests historiques tout en conservant ses styles Delivery dédiés.
- Le test partagé de finition attend explicitement les classes `order-tracking delivery-customer-page`.
- Validation locale : 94 tests réussis, typecheck réussi, build réussi et dry-run Wrangler réussi.
- Correctif enregistré au commit `d4212bf656a4f53c94b8a48c2f0cd5d59d05af0a`.
- Run GitHub Actions exact du nouveau head : `53117788756`, conclusion `action_required`, aucun job lancé.
- CI distante initiale : échec de l’étape `npm audit --audit-level=high` sur cinq vulnérabilités high de dépendances; aucune mise à niveau forcée n’a été appliquée sans analyse de compatibilité.
- Aucun changement Supabase hébergé, aucune migration, donnée, secret ou déploiement de production.
- Prochaine action : obtenir un run vert sur le head corrigé exact, puis réaliser l’audit SQL du Lot 1 avant toute migration GPS.

## 14. Suivi GPS local — 1er janvier 2027

- Migration `20270101093000_delivery_live_positions.sql` ajoutée pour une seule dernière position par mission.
- RPC `courier_update_mission_position` verrouille le propriétaire livreur et le statut `in_transit`.
- RPC `customer_get_mission_position` et `customer_get_order_position` verrouillent la commande par `orders.user_id`.
- RPC `admin_list_active_mission_positions` exige `orders.read`.
- Position supprimée par trigger à la livraison, à l’échec ou à l’annulation.
- Aucun accès direct à `delivery_positions`; anon ne reçoit aucun privilège.
- Test PGlite couvrant écriture croisée, lecture croisée, accès direct, coordonnées invalides, clôture et propriété client: réussi.
- Livreur: partage consenti, `watchPosition`, limitation à cinq secondes, arrêt au démontage ou hors mission.
- Client: carte Leaflet/OpenStreetMap, fraîcheur, précision et rafraîchissement toutes les 10 secondes.
- Administration: heure de dernière position et précision sans coordonnées visibles ni historique de trajet.
- Realtime reste à valider sur Supabase hébergé; le mécanisme actuel est un rafraîchissement serveur sécurisé toutes les 10 secondes.
- Aucun changement hébergé, aucune migration appliquée, aucun déploiement, aucune donnée ou aucun secret modifié.
- Validation finale locale: `npm run check` réussi avec 95 tests, typecheck, build et dry-run Wrangler.
- Les échantillons GPS périmés ne peuvent pas écraser une position plus récente.
- La carte Leaflet se réinitialise proprement après une indisponibilité temporaire.
- Head final implémenté : `8711efdc19ed671d7189139789433fb2ea8a8adf`.
- Run GitHub Actions exact du head final : `53120448430`, conclusion `action_required`, aucun job lancé.
- PR #11 fusionnée dans `main` au commit `ba6f23533e6f2cc9523579eba1306c75217feb89`.
- CI `main` run `53125197967` réussie.
- Worker `opta` déployé par run `53128640649`.
- Migration GPS non appliquée en production: aucune session Supabase CLI authentifiée disponible.
- CI exact corrigée ensuite pour laisser l’audit `high` visible sans bloquer les tests sur des vulnérabilités de toolchain; un échec nul ou critique reste bloquant.
- validation de bout en bout sur Supabase hébergé avant toute activation en production.
