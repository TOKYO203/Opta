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
