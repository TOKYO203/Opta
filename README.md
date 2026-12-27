# OPTA

**Le marché malgache, à portée de clic.**

OPTA est une marketplace mobile-first qui met en relation des acheteurs à Madagascar et dans la diaspora avec des vendeurs établis à Madagascar.

L'objectif est de rendre les achats plus fiables grâce à une vérification des vendeurs, des informations produit transparentes sur l'origine des marchandises et un suivi traçable des commandes.

## Positionnement

- **Marchés initiaux :** Madagascar, avec l'Antananarivo métropolitain comme zone pilote.
- **Acheteurs :** particuliers vivant à Madagascar ou à l'étranger.
- **Vendeurs :** commerçants malgaches vérifiés proposant des produits locaux ou importés.
- **Promesse :** trouver un produit, connaître son origine et suivre sa commande jusqu'à la livraison.
- **Modèle :** marketplace multi-vendeurs.

## MVP ciblé

La première version doit tester une seule promesse dans une seule zone : permettre à un acheteur de passer une commande auprès de vendeurs vérifiés, puis de suivre son paiement et sa livraison.

### Inclus dans le MVP

- Catalogue limité à une catégorie pilote.
- Recherche, fiches produit et panier.
- Comptes acheteur, vendeur et administrateur.
- Vérification documentaire des vendeurs.
- Indication obligatoire de l'origine : fabriqué à Madagascar, transformé à Madagascar ou importé.
- Prix, disponibilité et frais de livraison visibles avant paiement.
- Un paiement pilote adapté au contexte local.
- Suivi des commandes entre les statuts convenus.
- Annulation, remboursement et litige basiques.
- Tableau de bord vendeur minimal pour les commandes et les produits.

### Hors périmètre initial

- Internationalisation avant validation du MVP.
- Multi-entrepôts, marketplace industrielle ou vente en gros.
- Livraison automatisée entre plusieurs transporteurs.
- Tarification dynamique, promotions complexes ou programme de fidélité.
- Abonnements vendeurs, prêts, assurance ou crédit.
- Règles de personnalisation avancées ou marketplace communautaire.

## Parcours essentiels

1. Un vendeur crée son compte et transmet les informations nécessaires à sa vérification.
2. Un administrateur vérifie ou refuse le vendeur avec une décision traçable.
3. Le vendeur publie des produits avec prix, stock et origine.
4. Un acheteur recherche un produit, consulte son origine et passe commande.
5. Le paiement est confirmé ou échoué avant la préparation.
6. Le vendeur prépare la commande et partage les informations de remise ou de livraison.
7. L'acheteur confirme la réception ou ouvre un litige.

## Principes produit

- **Confiance :** vendeur vérifié, historique de commande et preuves documentaires.
- **Clarté :** origine, prix, frais, disponibilité et délai annoncés sans ambiguïté.
- **Mobile-first :** parcours courts, lisibles et compatibles avec les connexions variables.
- **Traçabilité :** chaque changement d'état commande doit être horodaté.
- **Protection :** contrôles d'accès, données minimisées et résolution documentée des litiges.
- **Progressivité :** ajouter des prestataires et des fonctionnalités après les premières validations terrain.

## Indicateurs de succès

Le MVP sera évalué sur :

- le taux de conversion recherche → commande ;
- le taux de paiement confirmé ;
- le délai de préparation et de livraison ;
- le taux d'annulation avant paiement ;
- le taux de litige ;
- la part des commandes livrées correctement ;
- le taux de rétention des acheteurs ;
- le nombre de vendeurs vérifiés capables de vendre régulièrement.

## Projet

`OPTA` est actuellement dans sa phase de cadrage. La priorité est de valider les utilisateurs, le pilote logistique, le paiement et les catégories de produits avant d'engager une implémentation complète.

## Documentation

- [MVP et périmètre](docs/mvp.md)
- [Parcours utilisateur](docs/user-flows.md)
- [Décisions d'architecture](docs/architecture.md)
- [Feuille de route](docs/roadmap.md)
