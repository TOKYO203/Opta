# OPTA — Registre des décisions

Ce document conserve les décisions structurantes et leur justification. Toute évolution doit être ajoutée avec sa date, son contexte et ses conséquences.

## D-001 — Ambition marketplace
- **Statut :** validé comme vision d'évolution, pas comme prérequis au lancement.
- **Décision initiale :** OPTA vise à terme un modèle marketplace multi-vendeurs.
- **Conséquence :** prévoir une architecture qui pourra accueillir des vendeurs tiers, sans imposer leur recrutement pour le premier lancement.
- **Précision apportée par D-007 :** le démarrage se fait avec les propres produits et le stock contrôlé par OPTA.

## D-002 — Marché cible
- **Statut :** validé.
- **Décision :** Madagascar et diaspora malgache.
- **Conséquence :** concevoir des parcours distincts selon l'adresse de livraison, la devise, les moyens de paiement et les capacités d'expédition.

## D-003 — Politique d'origine des produits
- **Statut :** validé.
- **Décision :** l'origine réelle de chaque article doit être affichée, qu'il soit fabriqué à Madagascar ou importé.
- **Conséquence :** l'origine est un attribut produit, distinct de l'identité ou de la localisation du vendeur.
- **Valeurs initiales :** fabriqué à Madagascar ; transformé à Madagascar ; importé ; origine à confirmer.
- **Règle :** ne jamais présenter un produit importé comme produit local.

## D-004 — État initial du dépôt
- **Statut :** vérifié le 27 décembre 2026.
- **Constat :** dépôt public TOKYO203/Opta, branche par défaut main, dépôt vide au moment de l'initialisation.
- **Action :** ajout d'un README sur main, puis création d'une branche de travail documentaire docs/product-foundation.
- **Conséquence :** aucune application existante ni stack technique ne doit être présumée.

## D-005 — Livraison pour les acheteurs de la diaspora
- **Statut :** validé le 27 décembre 2026.
- **Décision :** OPTA vise deux scénarios d'achat diaspora :
  1. Un acheteur situé à l'étranger commande un produit pour une livraison à un destinataire situé à Madagascar.
  2. Un acheteur situé à l'étranger commande un produit pour une expédition vers son propre pays ou un autre pays desservi.
- **Conséquence produit :** distinguer le pays de résidence de l'acheteur, le pays de destination, le destinataire et l'adresse de livraison.
- **Garde-fou :** ne jamais promettre une livraison sans validation des coûts, délais, formalités, restrictions et responsabilités.

## D-006 — Priorités géographiques de l'expédition internationale
- **Statut :** validé le 27 décembre 2026 ; activation opérationnelle différée.
- **Décision :** la France et La Réunion sont les deux premières destinations internationales à étudier et préparer.
- **Limite de lancement :** aucune des deux destinations n'est fonctionnelle ou disponible à la commande au lancement.
- **Condition d'activation :** validation documentée des transporteurs, tarifs, délais, formalités douanières, restrictions produits, suivi, retours et responsabilités.
- **Conséquence produit :** prévoir des statuts de destination (non disponible, en préparation, active) sans rendre une destination inactive commandable.
- **Priorité initiale :** le scénario diaspora avec livraison à Madagascar reste prioritaire, sous réserve de définir les moyens de paiement et de livraison.

## D-007 — Modèle commercial du lancement
- **Statut :** validé le 27 décembre 2026.
- **Décision :** OPTA commence par vendre ses propres produits. OPTA sélectionne et achète des articles auprès de magasins ou fournisseurs, contrôle son stock et revend les articles, seuls ou regroupés en kits.
- **Premières gammes envisagées :** kits scolaires et kits pour étudiants en médecine et filières paramédicales.
- **Conséquence :** le MVP doit gérer le catalogue propre d'OPTA, les achats d'approvisionnement, les coûts, les stocks, les composants et la composition des kits.
- **Pas de dépendance au recrutement :** l'ouverture à des vendeurs tiers est une évolution ultérieure ; elle ne conditionne ni le lancement ni la disponibilité du premier catalogue.
- **Transparence :** OPTA ne doit pas prétendre fabriquer les produits qu'il achète et revend. L'origine de chaque article doit rester exacte ; pour un kit, la composition et l'origine des composants doivent être traçables.
- **À préciser :** magasins/fournisseurs ciblés, conditions d'achat, assortiment initial, quantités, budget, politique de prix, stockage, préparation des kits et gestion des invendus.

## D-008 — Public des kits de santé et paramédicaux
- **Statut :** validé le 27 décembre 2026.
- **Décision :** les kits OPTA ne ciblent pas uniquement les étudiants en médecine ; ils s'adressent également aux étudiants des filières paramédicales.
- **Conséquence :** concevoir des kits différenciés selon la filière, le niveau et les besoins pédagogiques réels, plutôt qu'un kit médical générique.
- **Garde-fou :** vérifier les exigences des établissements et la réglementation applicable avant de commercialiser des dispositifs médicaux ou articles soumis à des conditions particulières.
- **À préciser :** filières paramédicales prioritaires et composition des kits par filière.

## D-009 — Orientation technologique initiale
- **Statut :** choix d'orientation validé le 27 décembre 2026 ; architecture détaillée à concevoir.
- **Décision :** déployer l'application sur l'écosystème Cloudflare et utiliser Supabase comme service de base de données.
- **Périmètre confirmé :** Cloudflare est la plateforme de déploiement ; Supabase héberge la base de données.
- **Non présumé :** le choix précis entre Cloudflare Workers et Pages, ainsi que l'utilisation de Supabase Auth, Storage, Edge Functions ou d'autres services, reste à étudier et valider.
- **Exigences avant implémentation :** définir les connexions sécurisées, la gestion des secrets, les migrations SQL, les permissions et politiques RLS, les sauvegardes, la stratégie de tests et la gestion des environnements.
- **Conséquence :** les prochains travaux d'architecture doivent partir de cette orientation et en vérifier la compatibilité avec les besoins réels d'OPTA.
