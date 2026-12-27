# OPTA — Registre des décisions

Ce document conserve les décisions structurantes et leur justification. Toute évolution doit être ajoutée avec sa date, son contexte et ses conséquences.

## D-001 — Modèle marketplace
- **Statut :** validé.
- **Décision :** les vendeurs gèrent leurs offres et commercialisent directement via la plateforme.
- **Conséquence :** prévoir des comptes vendeurs, boutiques, catalogue multi-vendeurs, modération, gestion des commandes et règles de commission.
- **À préciser :** rôle exact d'OPTA dans l'encaissement, la livraison et le service après-vente.

## D-002 — Marché cible
- **Statut :** validé.
- **Décision :** Madagascar et diaspora malgache.
- **Conséquence :** concevoir des parcours distincts selon l'adresse de livraison, la devise, les moyens de paiement et les capacités d'expédition.

## D-003 — Politique d'origine des produits
- **Statut :** validé.
- **Décision :** tout produit vendu par un commerçant malgache peut être référencé, qu'il soit local ou importé.
- **Conséquence :** l'origine est un attribut obligatoire, distinct de la localisation ou de la nationalité du vendeur.
- **Valeurs initiales :** fabriqué à Madagascar ; transformé à Madagascar ; importé ; origine à confirmer.
- **Règle :** ne jamais présenter un produit importé comme produit local.

## D-004 — État initial du dépôt
- **Statut :** vérifié le 27 décembre 2026.
- **Constat :** dépôt public TOKYO203/Opta, branche par défaut main, dépôt vide au moment de l'initialisation.
- **Action :** ajout d'un README sur main, puis création d'une branche de travail documentaire docs/product-foundation.
- **Conséquence :** aucune application existante ni stack technique ne doit être présumée.

## D-005 — Livraison pour les acheteurs de la diaspora
- **Statut :** validé le 27 décembre 2026.
- **Décision :** OPTA doit prendre en charge deux scénarios d'achat :
  1. Un acheteur situé à l'étranger commande un produit pour une livraison à un destinataire situé à Madagascar.
  2. Un acheteur situé à l'étranger commande un produit pour une expédition vers son propre pays de résidence ou un autre pays desservi.
- **Conséquence produit :** le parcours de commande doit distinguer le pays de résidence de l'acheteur, le pays de destination, le destinataire et l'adresse de livraison.
- **Conséquence opérationnelle :** l'expédition internationale ne sera proposée que pour les vendeurs, produits, destinations et transporteurs effectivement compatibles.
- **Garde-fou :** ne jamais afficher une destination comme disponible sans validation des coûts, délais, formalités douanières, restrictions produit et responsabilités de livraison.
- **À préciser :** devises et moyens de paiement, qui encaisse, frais de transport et taxes, gestion des retours et litiges transfrontaliers.

## D-006 — Priorités géographiques de l'expédition internationale
- **Statut :** validé le 27 décembre 2026 ; activation opérationnelle différée.
- **Décision :** la France et La Réunion sont les deux premières destinations internationales à étudier et à préparer pour une future ouverture.
- **Limite de lancement :** aucune des deux destinations n'est considérée comme fonctionnelle ou disponible au lancement.
- **Condition d'activation :** chaque destination ne pourra être activée qu'après validation documentée des transporteurs, tarifs, délais, formalités douanières, restrictions produits, modalités de suivi, retours et responsabilités.
- **Conséquence produit :** prévoir une architecture permettant de configurer les destinations et leur statut (non disponible, en préparation, active) sans afficher une destination inactive comme commandable.
- **Priorité initiale :** maintenir le scénario diaspora avec livraison à Madagascar dans le périmètre initial, sous réserve de définir les moyens de livraison et de paiement réellement disponibles.
