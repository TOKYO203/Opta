# OPTA — Feuille de route

La progression est organisée par jalons vérifiables. Chaque phase doit produire un résultat testable avant le passage à la suivante.

## Phase 0 — Cadrage et fondations
- [x] Confirmer le modèle marketplace.
- [x] Confirmer Madagascar + diaspora comme marchés cibles.
- [x] Confirmer l'ouverture aux produits vendus par des commerçants malgaches.
- [x] Exiger l'affichage explicite de l'origine des produits.
- [x] Initialiser le dépôt et la documentation produit.
- [x] Valider les deux scénarios diaspora : livraison à Madagascar et expédition internationale future sous conditions.
- [x] Identifier la France et La Réunion comme destinations internationales prioritaires à préparer, sans activation au lancement.
- [ ] Définir les catégories et exclusions du pilote.
- [ ] Valider les responsabilités juridiques et opérationnelles.

## Phase 1 — Conception UX et architecture
- [ ] Cartographier les parcours acheteur local, diaspora avec livraison à Madagascar, vendeur et administrateur.
- [ ] Définir les écrans et états vides/erreurs/chargement.
- [ ] Définir le parcours international futur et ses états de disponibilité, sans le rendre commandable au lancement.
- [ ] Choisir la stack après comparaison des besoins et contraintes.
- [ ] Définir le modèle de données et les rôles/permissions.
- [ ] Définir stratégie de tests, observabilité et sauvegardes.
- [ ] Produire un prototype validable avant implémentation complète.

## Phase 2 — MVP catalogue
- [ ] Catégories, recherche et filtres.
- [ ] Fiches produits structurées.
- [ ] Profil vendeur et informations de confiance.
- [ ] Origine produit obligatoire et contrôlée.
- [ ] Interface responsive mobile-first.
- [ ] Tests fonctionnels et de sécurité de base.

## Phase 3 — Marketplace et commandes
- [ ] Authentification et gestion des rôles.
- [ ] Espace vendeur et modération.
- [ ] Panier et commandes.
- [ ] Gestion des stocks et statuts.
- [ ] Notifications transactionnelles.
- [ ] Gestion des annulations, retours et litiges.
- [ ] Prendre en charge les commandes diaspora avec livraison à Madagascar, après validation des moyens de paiement et de livraison correspondants.

## Phase 4 — Paiement et livraison
- [ ] Étudier les prestataires Mobile Money disponibles.
- [ ] Étudier paiement à la livraison et preuve de paiement.
- [ ] Définir les zones, tarifs et responsabilités de livraison à Madagascar.
- [ ] Tester les parcours diaspora et les devises réellement supportées.
- [ ] Intégrer uniquement après validation contractuelle et technique.
- [ ] Préparer l'étude transport, coûts, délais, douanes, restrictions, retours et responsabilités pour la France et La Réunion ; aucune activation sans validation complète.

## Phase 5 — Pilote contrôlé
- [ ] Recruter un premier groupe de vendeurs.
- [ ] Vérifier manuellement les boutiques et produits.
- [ ] Lancer dans une zone géographique limitée.
- [ ] Mesurer conversion, commandes honorées et incidents.
- [ ] Corriger les problèmes bloquants avant extension.

## Phase 6 — Extension
- [ ] Étendre les zones de livraison à Madagascar.
- [ ] Ajouter des catégories après analyse des risques.
- [ ] Améliorer les outils vendeurs et administrateurs.
- [ ] Évaluer une application mobile si l'usage le justifie.
- [ ] Activer progressivement l'expédition vers la France et La Réunion uniquement après validation opérationnelle, réglementaire et commerciale, destination par destination.
- [ ] Développer d'autres destinations selon les capacités logistiques réelles.

## Règle de qualité
Aucun jalon n'est considéré comme terminé sur la seule base d'une interface visuellement aboutie. Il faut des critères d'acceptation, des tests reproductibles, une documentation à jour et une revue des risques.
