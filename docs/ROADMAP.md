# OPTA — Feuille de route

La progression est organisée par jalons vérifiables. Le lancement doit pouvoir fonctionner avec les produits et le stock d'OPTA, sans dépendre du recrutement de vendeurs tiers.

> **Mise à jour du 28 décembre 2026 :** cette feuille conserve la vision produit. L'audit de l'objectif 01 est dans [AUDIT_OBJECTIF_01.md](AUDIT_OBJECTIF_01.md), l'état vérifié dans [ANALYSE_2026-12-28.md](ANALYSE_2026-12-28.md) et le plan séquencé de livraison dans [PLAN_DE_LIVRAISON.md](PLAN_DE_LIVRAISON.md).

## Phase 0 — Cadrage et fondations
- [x] Confirmer Madagascar et la diaspora comme marchés cibles.
- [x] Identifier les kits scolaires et les kits pour étudiants en médecine et filières paramédicales comme premières gammes envisagées.
- [x] Décider que le lancement repose sur les produits achetés et revendus par OPTA.
- [x] Confirmer que la marketplace multi-vendeurs est une évolution ultérieure.
- [x] Définir la transparence sur l'origine des articles.
- [x] Identifier la France et La Réunion comme destinations internationales prioritaires à préparer, sans activation au lancement.
- [x] Retenir Cloudflare pour le déploiement applicatif et Supabase pour la base de données.
- [x] Fixer la contrainte de gratuité au stade actuel et conserver l'adresse publique `https://opta.carabin.workers.dev` sans modifier le sous-domaine global Cloudflare.
- [ ] Définir précisément le premier assortiment et les exclusions.
- [ ] Valider budget, fournisseurs, stockage, prix et responsabilités.

## Phase 1 — Définition de l'offre et conception
- [ ] Définir les kits scolaires par niveau/besoin et établir leur nomenclature.
- [ ] Prioriser les filières paramédicales et définir les kits selon les besoins pédagogiques vérifiés.
- [ ] Identifier les magasins/fournisseurs et comparer les conditions d'approvisionnement.
- [ ] Calculer coûts complets, prix de vente et marges cibles.
- [ ] Définir le stockage, la préparation des kits et le traitement des retours.
- [ ] Cartographier les parcours acheteur, gestionnaire de stock et administrateur.
- [ ] Définir les écrans et états vides/erreurs/chargement.
- [x] Arrêter l'architecture de référence : Cloudflare Workers, React Router v8, TypeScript/Vite, Supabase PostgreSQL, Supabase Auth et Storage.
- [x] Définir l'approche initiale d'accès aux données via `@supabase/supabase-js`/PostgREST, sans connexion SQL directe au MVP.
- [x] Fixer les exigences de sécurité : RLS, séparation des rôles, secrets côté serveur et migrations SQL versionnées.
- [x] Définir le principe des sauvegardes PostgreSQL et de la copie indépendante des fichiers Storage.
- [x] Écrire le premier squelette React Router v8 SSR avec Cloudflare Vite plugin, route de santé et page d'accueil (validation technique encore en attente).
- [ ] Installer les dépendances, générer et committer le lockfile, puis exécuter typegen, typecheck, build, dry-run et tests HTTP locaux.
- [ ] Réaliser un prototype technique complet de validation (Workers/SSR, Auth, RLS, Storage, migrations et restauration).
- [ ] Définir le modèle de données, les rôles détaillés, les tests et l'observabilité.
- [ ] Produire un prototype validable avant implémentation.

## Phase 1A — Conception des environnements et workflows
Cette phase est obligatoire avant le développement des interfaces opérationnelles. Elle peut avancer en parallèle de la définition de l'assortiment, mais ses livrables doivent être validés avant implémentation.

- [x] Produire une première architecture fonctionnelle des espaces, une matrice initiale des permissions, un inventaire des écrans et des workflows : `docs/INTERFACES_AND_WORKFLOWS.md` (version de travail à valider).
- [ ] Cartographier et valider les acteurs et les environnements : client, administration, publication, qualité, modération, stock, commandes et livraison.
- [ ] Définir les rôles définitifs, responsabilités et cumuls possibles au lancement.
- [ ] Produire une matrice de permissions par rôle, ressource et action.
- [ ] Décrire et valider les workflows de publication, contrôle qualité, correction, avis, signalements, commandes, stock et livraison.
- [ ] Concevoir la page publique de candidature livreur, son traitement et les conditions d'activation d'un compte.
- [ ] Trancher le modèle de collaboration des livreurs avant de définir contrats, justificatifs, rémunération et règles d'affectation.
- [ ] Définir le tableau de bord d'administration et les alertes opérationnelles.
- [ ] Définir les parcours client pour avis, signalement et suivi des dossiers.
- [ ] Produire les diagrammes de navigation, les inventaires d'écrans et les états (vide, chargement, erreur, succès).
- [ ] Réaliser les maquettes responsive mobile-first des parcours prioritaires.
- [ ] Définir les journaux d'audit, notifications, règles de confidentialité et exigences de sécurité.
- [ ] Écrire les critères d'acceptation et scénarios de tests avant développement.
- [ ] Faire valider les workflows et maquettes avant de commencer l'implémentation des interfaces.

## Phase 2 — MVP catalogue et gestion interne
- [ ] Catalogue public, catégories, recherche et fiches produits.
- [ ] Fiches kits avec composition détaillée.
- [ ] Gestion des achats d'approvisionnement et des coûts.
- [ ] Gestion du stock par article et composant.
- [ ] Calcul de disponibilité des kits selon leur composition.
- [ ] Interface responsive mobile-first.
- [ ] Tests fonctionnels et de sécurité de base.

## Phase 3 — Commandes et vente directe
- [ ] Panier et commandes.
- [ ] Réservation et décrémentation fiable du stock.
- [ ] Préparation, expédition locale et statuts de commande.
- [ ] Notifications transactionnelles.
- [ ] Gestion des annulations, retours et réclamations.
- [ ] Parcours diaspora avec livraison à Madagascar, après validation des moyens de paiement et de livraison.

## Phase 4 — Paiement et livraison
- [ ] Étudier les prestataires Mobile Money disponibles.
- [ ] Étudier paiement à la livraison et preuve de paiement.
- [ ] Définir les zones, tarifs et responsabilités de livraison à Madagascar.
- [ ] Tester les parcours diaspora et les devises réellement supportées.
- [ ] Intégrer uniquement après validation contractuelle et technique.
- [ ] Préparer l'étude transport, coûts, délais, douanes, restrictions, retours et responsabilités pour la France et La Réunion ; aucune activation sans validation complète.

## Phase 5 — Pilote contrôlé
- [ ] Acheter un assortiment limité auprès de fournisseurs identifiés.
- [ ] Vérifier les articles, leur qualité, leur origine et les coûts réels.
- [ ] Préparer un stock initial maîtrisé de kits et d'articles.
- [ ] Lancer dans une zone géographique limitée.
- [ ] Mesurer marge, rotation du stock, commandes honorées et incidents.
- [ ] Corriger les problèmes bloquants avant extension.

## Phase 6 — Extension
- [ ] Étendre progressivement l'assortiment et les zones de livraison à Madagascar.
- [ ] Optimiser achats, stocks, préparation et service client.
- [ ] Évaluer l'ouverture à des vendeurs tiers et les exigences marketplace.
- [ ] Activer progressivement l'expédition vers la France et La Réunion uniquement après validation opérationnelle, réglementaire et commerciale, destination par destination.
- [ ] Évaluer une application mobile si l'usage le justifie.

## Règle de qualité
Aucun jalon n'est considéré comme terminé sur la seule base d'une interface visuellement aboutie. Il faut des critères d'acceptation, des tests reproductibles, une documentation à jour et une revue des risques.
