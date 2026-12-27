# Décisions d'architecture

Ce document décrit les choix provisoires. Les décisions finales doivent être validées avec les contraintes d'exploitation, de sécurité et de maintenance.

## Principes

- API centralisée pour permettre une application web, mobile ou partenaire.
- Autorisation fondée sur les rôles : acheteur, vendeur, distributeur, administrateur.
- Séparation entre les domaines produit, commande, paiement, livraison et litige.
- Identifiants non séquentiels pour les ressources exposées par l'API.
- Historique conservé pour les commandes, vérifications et décisions administratives.
- Communications externes isolées derrière des adaptateurs remplaçables.

## Données principales

| Entité | Responsabilité |
| --- | --- |
| User | Identité, authentification, rôle |
| SellerProfile | Informations commerciales et état de vérification |
| Product | Catalogue, prix, stock, origine |
| Cart | Sélection temporaire d'un acheteur |
| Order | Ensemble des articles, livraison et état global |
| Payment | Transaction, statut et référence externe |
| Shipment | Remise, suivi et preuve de livraison |
| Dispute | Réclamation, preuves, résolution |
| AuditEvent | Historique horodaté des décisions importantes |

## Règles techniques initiales

- Les montants doivent être stockés comme entiers dans une unité monétaire minimale.
- Les opérations qui modifient une commande doivent être atomiques.
- Les messages liés aux paiements ne doivent jamais mettre à jour l'état métier sans vérifier la signature ou le statut auprès du fournisseur.
- Les mises à jour d'état doivent être contrôlées par une machine à états.
- Les fichiers personnels et justificatifs doivent être privés et non exposés dans les URLs publiques.
- Les mots de passe ne doivent jamais être stockés ou enregistrés en clair.
- Les données sensibles doivent être minimisées dans les journaux.

## Invariants à protéger

- Une commande ne peut être confirmée sans une transaction de paiement valide.
- Un produit actif appartient obligatoirement à un vendeur vérifié.
- Une origine doit avoir une valeur autorisée.
- Un changement d'état incompatible doit être rejeté.
- Une livraison ne peut être confirmée que par un acteur autorisé.
- Une décision de litige doit conserver son auteur et sa date.

## Evolution

Le monolithe modulaire est préférable au démarrage si l'équipe reste réduite : domaine isolé, module indépendant, base initiale unique. Les limites doivent toutefois permettre une extraction ultérieure vers des services ou des processus séparés.
