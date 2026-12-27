# OPTA — modèle d'administration et machines à états

Date : 27 décembre 2026  
Statut : proposition de conception — non implémentée  
Périmètre : pilote direct-retailer à Antananarivo

## 1. Principes non négociables

1. OPTA est le vendeur et l'opérateur de la boutique. Les partenaires fournisseurs et livreurs sont des partenaires contractuels, pas des vendeurs autonomes d'une marketplace.
2. Le navigateur n'utilise jamais la clé Supabase `service_role`. Toute action privilégiée passe par un serveur/API contrôlé, avec authentification et autorisation vérifiées côté serveur.
3. Le refus par défaut s'applique : aucun rôle ne reçoit un droit qui n'est pas explicitement décrit.
4. Séparation des tâches : une personne ne peut pas soumettre et approuver sa propre opération sensible. Les remboursements et changements financiers exigent une validation distincte.
5. Chaque décision sensible doit produire un événement d'audit append-only : acteur authentifié, action, entité, état précédent/nouveau, horodatage serveur, motif et identifiant de requête.
6. Les données personnelles des candidatures sont accessibles au strict besoin d'en connaître. Les exports sont limités, journalisés et non disponibles aux rôles de lecture simple.
7. Les statuts en base ne constituent pas à eux seuls une autorisation. Les transitions doivent être validées atomiquement côté serveur et en base.

## 2. Rôles proposés pour le pilote

Les rôles sont attribués à des comptes internes authentifiés. Ils ne sont jamais déduits d'un champ fourni par le navigateur.

| Rôle | Responsabilités | Droits principaux | Interdictions |
|---|---|---|---|
| `platform_admin` | Configuration et gestion des accès | Gérer les comptes/rôles, consulter les journaux techniques | Ne pas approuver ses propres décisions métier ; pas d'accès automatique aux données financières complètes |
| `operations_manager` | Supervision du pilote | Lire les opérations, affecter les tâches, arbitrer les exceptions non financières | Pas d'approbation de remboursement qu'il a initié |
| `partner_reviewer` | Candidatures fournisseurs/livreurs | Lire les candidatures assignées, demander des informations, approuver/rejeter | Pas de publication produit ni d'accès aux commandes/finances |
| `catalog_manager` | Catalogue et fiches | Créer/corriger les fiches, gérer prix et stock, soumettre au contrôle qualité | Ne peut pas approuver le contrôle qualité de sa propre fiche |
| `quality_reviewer` | Contrôle qualité | Lire les fiches soumises, consigner les contrôles et décisions | Pas de modification commerciale de la fiche qu'il contrôle |
| `logistics_operator` | Préparation et livraison | Préparer les commandes, affecter un livreur approuvé, suivre les missions et preuves | Pas de modification des prix, ni d'approbation de remboursement |
| `finance_operator` | Encaissement et remboursements | Consulter les montants nécessaires, rapprocher le COD, instruire les remboursements | Pas d'approbation finale de sa propre demande ; pas de gestion des rôles |
| `support_agent` | Assistance client | Accès limité aux coordonnées et au statut nécessaires, ajout de notes | Pas de modification des montants, statuts financiers ou décisions qualité |
| `auditor_readonly` | Contrôle interne | Lecture des journaux et rapports autorisés | Aucun INSERT/UPDATE/DELETE, aucun export massif de données personnelles |

### Règles de cumul

- Le compte initial d'administration est créé hors parcours public et protégé par MFA.
- Les rôles sont accordés par `platform_admin`, avec journalisation et date d'effet.
- Éviter le cumul `catalog_manager` + `quality_reviewer` et `finance_operator` + approbateur final de remboursement.
- Le rôle `platform_admin` ne donne pas implicitement les permissions métier ; les cumuls sont explicites et contrôlés.
- Aucun compte partenaire ne reçoit de droit sur les tables internes dans le pilote initial.

## 3. Matrice d'accès par domaine

Légende : **G** = gérer ; **D** = décider ; **T** = traiter ; **L** = lecture limitée ; **—** = aucun accès.

| Domaine | Admin plateforme | Opérations | Revue partenaires | Catalogue | Qualité | Logistique | Finance | Support | Audit |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Comptes et rôles | G | — | — | — | — | — | — | — | L |
| Candidatures partenaires | L* | L | D | — | — | — | — | L* | L* |
| Profils partenaires | L | G | T | L | — | L | — | L* | L* |
| Fiches et stock | L | L | — | G | D | L | L* | L* | L |
| Contrôles qualité | L | L | — | L | D | — | — | — | L |
| Commandes | L* | G | — | L* | L | T | L | L* | L* |
| Missions et preuves | L* | G | — | — | — | T | L* | L* | L* |
| Encaissements COD | — | L* | — | — | — | T* | D/T | L* | L* |
| Remboursements | — | L* | — | — | — | — | D/T** | L* | L* |
| Journaux d'audit | L | L* | — | — | — | — | L* | — | L |

* Accès limité aux champs nécessaires, avec masquage des données personnelles et/ou périmètre assigné.  
** L'initiateur d'une demande ne peut pas être son approbateur final. Pour les remboursements au-dessus d'un seuil à définir, double approbation.

Cette matrice est une base de discussion. Les droits SQL finaux doivent être dérivés de cette matrice, puis testés avec des rôles réels. Ne pas donner un accès global à une table si seules quelques colonnes sont nécessaires.

## 4. Machines à états proposées

Toute transition doit vérifier : rôle autorisé, état source attendu, préconditions métier, version de ligne attendue (concurrence), motif obligatoire pour les exceptions, puis écriture atomique de l'état et de l'événement d'audit.

### 4.1 Candidatures vendeur et livreur

| État source | Transition permise | Rôle | Précondition |
|---|---|---|---|
| `received` | `under_review` | partner_reviewer | Dossier assigné à l'agent |
| `received` / `under_review` | `needs_information` | partner_reviewer | Liste des pièces/informations manquantes |
| `needs_information` | `under_review` | partner_reviewer | Complément reçu et tracé |
| `under_review` | `approved` | partner_reviewer | Vérifications documentées, approbateur distinct du demandeur |
| `under_review` | `rejected` | partner_reviewer | Motif obligatoire |
| `received` / `under_review` / `needs_information` | `withdrawn` | Support / opérations | Demande de retrait vérifiée |
| `approved` / `rejected` / `withdrawn` | — | — | Terminal par défaut ; réouverture exceptionnelle par opérations avec motif et audit |

L'approbation d'une candidature ne crée pas automatiquement un accès applicatif partenaire. Elle autorise seulement la création/activation du profil interne selon un processus contrôlé.

### 4.2 Fiche produit

| État source | Transition permise | Rôle | Précondition |
|---|---|---|---|
| `draft` | `submitted` | catalog_manager | Champs obligatoires, prix/stock cohérents, origine déclarée ou « à confirmer » |
| `submitted` | `quality_review` | Système / qualité | Soumission versionnée et verrouillée |
| `quality_review` | `needs_changes` | quality_reviewer | Constats et corrections demandées |
| `quality_review` | `approved` | quality_reviewer | Checklist complète et preuve liée à la version examinée |
| `quality_review` | `rejected` | quality_reviewer | Motif obligatoire |
| `needs_changes` | `submitted` | catalog_manager | Nouvelle version, nouvel horodatage et nouveau numéro de révision |
| `approved` | `published` | catalog_manager / système | Approbation toujours liée à la version exacte, stock et prix valides |
| `published` | `suspended` | Qualité / opérations | Motif obligatoire, retrait immédiat du catalogue public |
| `suspended` | `quality_review` | catalog_manager | Nouvelle soumission versionnée |
| `rejected` | `draft` | catalog_manager | Nouvelle révision explicitement créée |

**Règle critique :** toute modification substantielle après approbation (titre, description, origine, prix, fournisseur, images, attributs de sécurité) invalide l'approbation précédente et impose un nouveau contrôle. L'approbation doit référencer `submission_revision` ou un hash immuable du contenu examiné.

### 4.3 Commande et encaissement à la livraison

| État source | Transition permise | Rôle | Précondition |
|---|---|---|---|
| `draft` | `confirmed` | Système / opérations | Coordonnées validées, articles disponibles, total recalculé côté serveur |
| `draft` / `confirmed` | `cancelled` | Support / opérations | Motif, règles d'annulation et libération du stock |
| `confirmed` | `quality_control` | Logistique / système | Réservation du stock |
| `quality_control` | `prepared` | Logistique | Contrôle et quantités préparées validés |
| `prepared` | `assigned` | Logistique | Mission créée, livreur approuvé et disponible |
| `assigned` | `out_for_delivery` | Logistique / système | Mission acceptée et colis remis au livreur |
| `out_for_delivery` | `delivered` | Logistique / système | Preuve de livraison validée ; identité/horodatage ; rapprochement COD initié |
| `delivered` | `payment_received` | Finance / système | Montant encaissé rapproché du montant dû, écart nul ou exception documentée |
| États non terminaux | `disputed` | Support / opérations | Litige enregistré, motif et pièces liés |
| `disputed` | reprise de traitement | Opérations | Décision tracée ; retour vers un état autorisé selon la résolution |
| États non terminaux | `cancelled` | Opérations | Motif, statut logistique compatible et stock réconcilié |

Ne pas permettre à un opérateur de saisir librement `total_mga` ou les lignes depuis le client. Le serveur recalcule le total à partir des prix instantanés et quantités, puis conserve des snapshots immuables. Une commande livrée n'est pas considérée encaissée tant que le rapprochement COD n'est pas validé.

### 4.4 Mission de livraison

| État source | Transition permise | Rôle | Précondition |
|---|---|---|---|
| `unassigned` | `assigned` | logistics_operator | Livreur approuvé, mission compatible |
| `assigned` | `accepted` | Système / livreur authentifié | Acceptation par le livreur affecté |
| `assigned` | `unassigned` | Logistique | Refus/expiration tracé |
| `accepted` | `picked_up` | Livreur affecté | Remise du colis confirmée |
| `picked_up` | `in_transit` | Livreur affecté | Départ enregistré |
| `in_transit` | `delivered` | Livreur affecté / validation serveur | Preuve requise et montant COD déclaré si applicable |
| États actifs | `failed` | Livreur / logistique | Motif d'échec obligatoire |
| `failed` | `unassigned` | Logistique | Nouvelle affectation autorisée, historique conservé |
| États non terminaux | `cancelled` | Logistique | Motif et état de commande compatibles |

Le livreur ne peut voir que les informations nécessaires à sa mission. Il ne peut ni modifier le prix de commande, ni changer le statut financier, ni accéder aux autres commandes.

### 4.5 Remboursement

| État source | Transition permise | Rôle | Précondition |
|---|---|---|---|
| `requested` | `approved` | Finance approbateur | Motif, montant disponible, approbateur distinct du demandeur |
| `requested` | `rejected` | Finance approbateur | Motif obligatoire |
| `approved` | `processing` | Finance opérateur | Référence d'opération et montant confirmés |
| `processing` | `completed` | Finance opérateur distinct si possible | Preuve de remboursement et rapprochement |
| `processing` | `rejected` | Finance approbateur | Échec documenté ; ne pas effacer l'historique |
| `completed` / `rejected` | — | — | Terminal |

La somme des remboursements non rejetés ne doit jamais dépasser le montant encaissé éligible, et pas seulement le total initial de commande. La règle doit tenir compte des remboursements déjà terminés/en cours et des commandes partiellement encaissées.

## 5. Données et contrôles transversaux requis

- Identité : identifiant issu de la session authentifiée côté serveur ; ne jamais accepter `actor_id`, `reviewer_id` ou `approved_by` comme preuve d'identité depuis le formulaire.
- Autorisation : contrôle RBAC serveur à chaque requête et politiques RLS en défense en profondeur.
- Audit : journal append-only, insertion atomique avec la transition ; les rôles métier ne peuvent ni modifier ni supprimer les événements.
- Concurrence : mise à jour conditionnelle sur l'état et la révision attendus pour éviter les doubles décisions.
- Idempotence : clé d'idempotence pour soumissions, création de commande, encaissement et remboursement.
- Montants : calculs entiers en MGA, prix et quantités snapshots, contrôles de somme, absence de valeurs négatives et limites métier.
- Stock : réservation atomique à la confirmation, décrément à la sortie définie, libération en cas d'annulation ; éviter les stocks négatifs.
- Données personnelles : minimisation, masquage, accès par affectation, politique de conservation/suppression et journalisation des exports.
- Fichiers : stockage privé, types MIME et taille contrôlés, URLs signées à durée courte, analyse des fichiers si disponible, politique de rétention.
- Anti-abus : limitation de débit, validation serveur, honeypot ou mécanisme équivalent, déduplication prudente et surveillance des soumissions.
- Horodatages : générés par le serveur ; trigger ou couche applicative unique pour `updated_at`.
- Exceptions : aucun changement manuel direct en base en production ; procédure d'urgence documentée, limitée et auditée.

## 6. Stratégie d'implémentation et tests — non exécutée

1. Valider les rôles, cumuls et responsabilités avec le propriétaire du projet.
2. Définir les seuils financiers, règles d'annulation, stock, livraison, preuve et conservation des données.
3. Transformer les matrices ci-dessus en spécification de permissions par table, colonne et action.
4. Concevoir des fonctions transactionnelles dédiées aux transitions ; éviter les UPDATE génériques sur les statuts.
5. Activer RLS sur toutes les tables opérationnelles et révoquer par défaut les droits non nécessaires.
6. Écrire des tests positifs et négatifs par rôle : accès autorisé, accès croisé interdit, auto-approbation interdite, saut d'état interdit, usurpation d'acteur interdite, tentative de modification/suppression d'audit interdite.
7. Tester les triggers et fonctions sous les vrais rôles PostgreSQL/API, pas uniquement sous le propriétaire de la base.
8. Vérifier les invariants de commande, stock, COD, livraison et remboursement sous concurrence.
9. Faire une revue sécurité indépendante avant toute migration.
10. Obtenir une approbation explicite avant toute application sur Supabase.

## 7. Décisions encore nécessaires

- Personnes réelles qui assument chaque rôle au lancement et procédure de remplacement.
- Seuils de double validation des remboursements et ajustements de caisse.
- Politique de preuve de livraison et gestion des litiges.
- Politique de stock (réservation, décrément, retours, pertes).
- Délais de conservation et procédure d'effacement des candidatures non retenues.
- Champs exacts visibles par support, livreur et partenaires.
- Possibilité ou non de réouverture d'une candidature refusée.

## Décision actuelle

Ce document est une proposition de conception pour rendre la prochaine migration testable. Il ne modifie ni le schéma Supabase ni l'application. La migration existante reste **NO-GO** tant que les décisions, contrôles et tests ci-dessus ne sont pas finalisés.

Aucun déploiement, merge, migration, configuration de secrets ou travail de paiement n'est autorisé par ce document.
