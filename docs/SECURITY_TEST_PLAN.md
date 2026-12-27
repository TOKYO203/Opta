# OPTA — plan de tests sécurité et intégrité

Date : 27 décembre 2026  
Statut : plan de validation — non exécuté  
Branche cible : `fix/opta-worker-validation`  
Périmètre : schéma opérationnel proposé pour le pilote d'Antananarivo

## 1. Règle d'exécution

Ce document définit les preuves à obtenir avant toute migration opérationnelle. Les tests doivent être exécutés sur une base locale éphémère ou un environnement de préproduction isolé, avec des rôles PostgreSQL représentatifs. Ils ne doivent jamais être lancés contre la production pour provoquer des écritures ou tester des refus.

Aucun résultat n'est présumé : chaque test reste **À EXÉCUTER** tant qu'un rapport automatisé ne démontre pas son résultat.

## 2. Conditions préalables

- Schéma et migrations versionnés, appliqués uniquement sur une base de test jetable.
- Comptes/rôles de test distincts : `anon`, `authenticated`, et rôles internes réellement retenus après validation du modèle RBAC.
- Aucun secret de production dans l'environnement de test.
- Fixtures minimales et identifiants déterministes ; nettoyage automatique en fin de suite.
- Tests exécutables en CI sans accès réseau à Supabase production.
- pgTAP ou harness SQL équivalent pour les assertions PostgreSQL ; tests API séparés pour l'authentification, le rate limiting et les parcours navigateur.

## 3. Matrice minimale RLS et privilèges

| Table | anon | authenticated sans rôle interne | rôle interne autorisé | rôle non autorisé |
|---|---|---|---|---|
| `categories` | SELECT actif uniquement | SELECT actif uniquement | SELECT selon besoin | aucune écriture |
| `products` | SELECT publié uniquement | SELECT publié uniquement | accès métier explicite | aucune écriture |
| `seller_applications` | INSERT validé uniquement | INSERT validé uniquement | lecture assignée / traitement | aucune lecture ni écriture |
| `courier_applications` | INSERT validé uniquement | INSERT validé uniquement | lecture assignée / traitement | aucune lecture ni écriture |
| `seller_profiles` | aucun accès | aucun accès | accès selon permission | aucun accès |
| `product_submissions` | aucun accès | aucun accès | catalogue / qualité selon permission | aucun accès |
| `quality_checks` | aucun accès | aucun accès | qualité selon permission | aucun accès |
| `orders`, `order_items` | aucun accès direct | aucun accès direct | opérations/support/logistique selon champs | aucun accès |
| `refunds` | aucun accès | aucun accès | finance selon séparation des tâches | aucun accès |
| `delivery_missions` | aucun accès | aucun accès | logistique ; livreur limité à ses missions si ce rôle est retenu | aucun accès |
| `audit_events` | aucun accès | aucun accès | INSERT contrôlé par le serveur ; lecture audit autorisée | UPDATE/DELETE interdits |

Cette matrice est une cible de test, pas une déclaration de permissions déjà implémentées. Les droits doivent être traduits en grants minimaux et policies explicites. RLS doit être activé sur toutes les tables opérationnelles du schéma exposé, même lorsque les privilèges directs sont révoqués.

## 4. Tests négatifs prioritaires

### 4.1 Candidatures publiques

- INSERT vendeur valide avec consentement : accepté.
- INSERT livreur valide avec consentement : accepté.
- Consentement absent ou faux : refusé.
- Zone pilote différente de la zone autorisée : refusée.
- Tentative de fournir un statut initial autre que `received` : impossible.
- SELECT, UPDATE et DELETE par `anon` : refusés.
- Lecture croisée d'une candidature par un utilisateur authentifié sans rôle interne : refusée.
- Valeur `consent_at` falsifiée par le client : refusée ou remplacée par un horodatage serveur.
- Soumissions répétées et variantes de casse/espaces : comportement de déduplication défini et testé sans bloquer abusivement les foyers/entreprises légitimes.

**Point à corriger avant test :** la migration accorde actuellement l'INSERT sur `consent_at` aux rôles publics. Un client peut donc fournir lui-même cette date. Préférer un horodatage serveur (colonne non insérable publiquement et/ou trigger), sans considérer une date envoyée par le navigateur comme preuve du consentement.

### 4.2 Identité et autorisation

- Un utilisateur ne peut pas choisir son propre rôle via un champ de requête ou une métadonnée modifiable.
- `actor_id`, `reviewer_id` et `approved_by` fournis par le client ne sont jamais acceptés comme preuve d'identité.
- Un rôle interne ne peut effectuer que les actions de sa matrice.
- Un rôle interne ne peut lire que les candidatures assignées et les champs strictement nécessaires.
- Un utilisateur ne peut pas accéder aux commandes ou missions d'un autre périmètre.
- Les rôles ordinaires ne peuvent ni modifier ni supprimer les événements d'audit.

### 4.3 Machines à états

Pour chaque entité, tester :
- transition autorisée depuis l'état attendu : acceptée ;
- transition directe interdite (ex. `received → approved` sans revue) : refusée ;
- transition depuis un état terminal : refusée, sauf procédure explicite de réouverture ;
- transition par un rôle non habilité : refusée ;
- motif absent lorsqu'il est obligatoire : refusé ;
- transition avec version de ligne obsolète : conflit, sans écraser la décision concurrente ;
- double soumission de la même commande : un seul effet métier grâce à l'idempotence.

Entités couvertes : candidatures, fiches produit, contrôles qualité, commandes, missions de livraison et remboursements.

### 4.4 Qualité et publication produit

- Une fiche sans contrôle qualité approuvé ne peut pas être publiée.
- Une approbation liée à une ancienne révision ne permet pas de publier la nouvelle révision.
- Toute modification substantielle après approbation invalide l'approbation précédente.
- Le contrôleur qualité ne peut pas approuver sa propre soumission.
- Un contrôle rejeté ou nécessitant correction ne permet pas la publication.
- Une suspension retire immédiatement le produit des lectures publiques.

**Point à corriger avant test :** le trigger actuel vérifie seulement l'existence d'un contrôle approuvé pour le produit. Il ne lie pas cette approbation à la révision exacte du contenu soumis.

### 4.5 Commandes, stock et COD

- Le total est recalculé côté serveur à partir des lignes et snapshots de prix.
- Un client ne peut pas imposer `total_mga`, le prix unitaire, le statut financier ou le statut logistique.
- Quantités nulles/négatives, prix négatifs et dépassement de stock : refusés.
- Deux confirmations concurrentes ne peuvent pas réserver plus que le stock disponible.
- Annulation : libération du stock une seule fois.
- Livraison sans preuve valide : refusée selon la politique retenue.
- Clôture COD avec montant différent du montant dû : refusée ou placée en exception tracée.
- Une commande livrée n'est pas automatiquement considérée comme encaissée.

### 4.6 Remboursements

- Demande sans motif ou avec montant nul/négatif : refusée.
- Approbation par le demandeur lui-même : refusée.
- Somme des remboursements approuvés/en cours/terminés supérieure au montant effectivement encaissé : refusée.
- Deux demandes concurrentes ne peuvent pas dépasser le solde remboursable.
- Un remboursement terminé ne peut pas être modifié ou supprimé.
- Toute transition et preuve de rapprochement génèrent un événement d'audit.

**Point à corriger avant test :** le trigger actuel compare les remboursements au total initial de la commande, pas au montant réellement encaissé et éligible. Il faut définir le modèle d'encaissement avant de rendre le remboursement opérationnel.

## 5. Audit, horodatages et fichiers

- Chaque transition sensible et son événement d'audit sont atomiques : les deux réussissent ou les deux échouent.
- L'acteur est issu de la session vérifiée côté serveur.
- Les événements d'audit sont append-only pour les rôles métier.
- Horodatages créés côté serveur ; `updated_at` évolue à chaque mise à jour.
- Les erreurs de transaction ne laissent pas d'événement d'audit orphelin.
- Les preuves de livraison résident dans un bucket privé ; accès par URL signée à durée courte.
- MIME, taille, extension et autorisation sont vérifiés côté serveur ; rétention et suppression sont documentées.
- Les journaux ne contiennent ni secrets, ni documents personnels complets, ni données inutiles.

## 6. Concurrence et résilience

- Tests concurrents sur stock, transitions d'état et remboursements.
- Verrouillage ou mise à jour conditionnelle sur état/version attendus.
- Clés d'idempotence pour création de commande, soumission, encaissement et remboursement.
- Retry réseau : aucune duplication d'effet métier.
- Transaction interrompue : rollback complet.
- Journal d'audit cohérent après succès, refus et rollback.

## 7. Anti-abus et confidentialité

À tester au niveau API, et non uniquement par SQL :
- limitation de débit par IP et par signal de risque, avec seuils configurables ;
- protection anti-automatisation et surveillance des rafales ;
- messages d'erreur qui ne révèlent pas l'existence d'une candidature ;
- minimisation des champs collectés ;
- durée de conservation, procédure de suppression et traitement des demandes d'accès définis ;
- exports personnels limités, autorisés et journalisés.

## 8. Critères de sortie obligatoires

La migration ne peut être proposée à validation humaine que si :
1. tous les tests positifs et négatifs sont automatisés ;
2. tous les tests critiques passent sur une base isolée ;
3. RLS et grants sont vérifiés pour chaque table et chaque rôle ;
4. les transitions sont atomiques et les tests de concurrence passent ;
5. les contrôles qualité sont liés à une révision immuable ;
6. les montants, le stock et le COD sont cohérents ;
7. les événements d'audit sont complets et non falsifiables par les rôles ordinaires ;
8. le rate limiting et la politique de conservation sont définis ;
9. une revue indépendante du SQL et des résultats de tests est documentée.

## 9. État actuel

- Plan rédigé : oui.
- Tests exécutés : non.
- Migration appliquée : non.
- Données opérationnelles créées : non.
- Autorisation de migration : non accordée.
- Décision de sécurité actuelle : **NO-GO** jusqu'à correction, tests et approbation explicite.
