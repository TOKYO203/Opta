# OPTA — Product brief

## 1. Vision
Construire une boutique en ligne fiable qui propose une sélection utile de produits à Madagascar, avec un premier catalogue maîtrisé par OPTA, puis la possibilité d'évoluer vers une marketplace multi-vendeurs.

## 2. Problème à résoudre
Les acheteurs peuvent perdre du temps à chercher séparément des fournitures adaptées, comparer des articles dispersés et vérifier leur disponibilité. OPTA veut simplifier l'achat grâce à une sélection cohérente, des kits préparés selon des besoins précis, des prix transparents et un parcours de commande traçable.

## 3. Cibles
### Acheteurs à Madagascar
- Élèves, parents et étudiants recherchant des fournitures regroupées.
- Étudiants en médecine et étudiants des filières paramédicales recherchant des kits adaptés à leur filière, leur niveau et leurs besoins pédagogiques.
- Acheteurs souhaitant connaître le contenu, le prix et la disponibilité avant commande.

### Diaspora malgache
- Personnes à l'étranger qui commandent pour une livraison à un proche ou à une adresse située à Madagascar.
- À terme, personnes qui souhaitent une expédition internationale, uniquement lorsque le service est réellement activé.

### Vendeurs partenaires — phase ultérieure
- Commerçants qui pourront proposer leurs produits sur OPTA après ouverture de la marketplace.
- Leur recrutement n'est pas nécessaire au lancement.

## 4. Modèle commercial progressif
### Phase de lancement : vente par OPTA
- OPTA sélectionne et achète des articles auprès de magasins ou fournisseurs.
- OPTA devient responsable de son assortiment, de son stock, de la préparation des commandes et de la relation client.
- Les articles peuvent être vendus individuellement ou regroupés dans des kits conçus par OPTA.
- OPTA agit comme revendeur ; il ne doit pas laisser croire qu'il fabrique les articles achetés auprès de tiers.

### Évolution : marketplace
- Des vendeurs tiers pourront demander à rejoindre la plateforme.
- Leurs produits, stocks, responsabilités, paiements et livraisons devront être clairement séparés de ceux d'OPTA.
- Cette évolution sera cadrée après validation du modèle de vente propre.

## 5. Premières gammes envisagées
### Kits scolaires
Kits définis selon le niveau scolaire ou un besoin précis. La composition exacte devra être affichée, avec quantités, caractéristiques, prix et disponibilité.

### Kits pour étudiants en médecine et filières paramédicales
Les kits seront définis selon la filière, le niveau d'étude et les besoins pédagogiques réels. Les filières à servir en premier restent à prioriser. La composition devra être vérifiée auprès des étudiants, enseignants ou établissements concernés. Les dispositifs médicaux et articles soumis à des exigences réglementaires ou de sécurité feront l'objet d'une vérification préalable.

Ces gammes sont des orientations initiales, pas encore un assortiment final validé.

## 6. Transparence et traçabilité des articles
Chaque article doit avoir une fiche avec désignation, caractéristiques, fournisseur d'approvisionnement, coût d'achat, prix de vente, stock et origine réelle lorsque cette information est disponible et vérifiable.

Statuts d'origine :
- **Fabriqué à Madagascar**
- **Transformé à Madagascar**
- **Importé**
- **Origine à confirmer** — statut temporaire, sans mise en avant comme produit local.

Pour chaque kit, conserver :
- la liste des composants ;
- la quantité de chaque composant ;
- la version de la composition ;
- le coût des composants et le coût total du kit ;
- le stock disponible, calculé à partir des composants disponibles si le kit est assemblé à la commande.

## 7. Périmètre MVP
### Acheteur
- Découvrir les catégories et les kits.
- Consulter la composition détaillée, les photos, le prix et la disponibilité.
- Acheter un article seul ou un kit.
- Ajouter au panier et passer commande.
- Indiquer une adresse de livraison à Madagascar.
- Pour la diaspora, commander depuis l'étranger pour une livraison à Madagascar.
- Suivre l'état de la commande et contacter le service client.

### Gestion interne OPTA
- Créer et mettre à jour les fiches produits.
- Enregistrer les achats auprès des magasins/fournisseurs.
- Suivre les coûts d'achat et les prix de vente.
- Gérer le stock des articles et composants.
- Créer et versionner les compositions de kits.
- Préparer les commandes et suivre les sorties de stock.
- Enregistrer les retours, annulations et pertes de stock.

### Administration
- Gérer les catégories, fiches et contenus.
- Contrôler les informations d'origine.
- Gérer les commandes, incidents et remboursements.
- Consulter l'historique des modifications sensibles.

## 8. Architecture technique retenue pour le MVP
- **Déploiement :** Cloudflare Workers avec ressources statiques intégrées et plugin Vite officiel Cloudflare.
- **Framework :** React Router v8 en mode full-stack/SSR.
- **Langage et build :** TypeScript et Vite.
- **Base de données :** Supabase PostgreSQL.
- **Accès aux données :** `@supabase/supabase-js` via l'API HTTP Supabase/PostgREST ; les requêtes réalisées pour un utilisateur transmettent son contexte d'authentification afin que RLS soit appliqué.
- **SQL direct :** non retenu au MVP ; Hyperdrive pourra être évalué ultérieurement si un besoin mesuré le justifie.
- **Authentification :** Supabase Auth, avec e-mail/mot de passe, vérification d'adresse et réinitialisation.
- **Fichiers :** Supabase Storage ; images publiques du catalogue séparées des fichiers privés internes.
- **Sécurité :** RLS sur toutes les tables exposées, politiques explicites par rôle et opération. Les clés secrètes/service-role restent côté serveur dans les secrets Cloudflare ; aucune clé privilégiée dans le navigateur.
- **Migrations :** SQL versionné dans GitHub et appliqué de manière reproductible.
- **Sauvegardes :** sauvegardes PostgreSQL Supabase selon le plan, exports indépendants vers Cloudflare R2 ou équivalent, stratégie distincte pour les objets Storage et tests de restauration.
- **Environnements :** développement, préproduction et production séparés, avec secrets distincts.
- **Condition préalable au développement fonctionnel :** prototype technique validant Workers/SSR, Auth, accès RLS, Storage, migrations et restauration.


## 9. Expédition internationale — hors lancement
La France et La Réunion sont les deux premières destinations internationales prioritaires à étudier. **Elles ne sont pas fonctionnelles au lancement et ne doivent pas être présentées comme disponibles à la commande.**

L'activation sera conditionnée, destination par destination, à la validation documentée des transporteurs, tarifs, délais, formalités douanières, taxes, restrictions produits, suivi, retours et responsabilités.

Le scénario « acheteur à l'étranger → livraison à Madagascar » reste distinct de l'expédition internationale et constitue le parcours diaspora prioritaire, sous réserve de valider les moyens de paiement et de livraison.

## 10. Hors périmètre initial
- Recrutement obligatoire de vendeurs tiers.
- Marketplace multi-vendeurs pleinement opérationnelle dès le lancement.
- Fabrication propre des articles achetés auprès de magasins.
- Expédition internationale vers la France ou La Réunion au lancement.
- Paiement multi-devises automatisé avant validation des prestataires et obligations.
- Logistique propriétaire et gestion avancée d'entrepôts.
- Application mobile native.

## 11. Exigences non fonctionnelles
- Interface mobile-first et performante sur connexions limitées.
- Sécurité des comptes et contrôle d'accès.
- Protection des données personnelles.
- Traçabilité des commandes, achats, stocks et mouvements.
- Prévention des ventes au-delà du stock disponible.
- Composition des kits claire et à jour.
- Architecture documentée et testable, permettant une future ouverture multi-vendeurs sans complexifier inutilement le MVP.

## 12. Indicateurs de réussite du pilote
- Nombre de références et de kits disponibles.
- Marge brute par produit et par kit.
- Rotation du stock et taux de rupture.
- Taux de commandes honorées.
- Délai de préparation et de livraison.
- Taux d'annulation, de retour et de réclamation.
- Satisfaction et taux de réachat.

## 13. Questions à trancher avant le développement transactionnel
1. Quels kits scolaires lancer en premier (niveaux et contenu) ?
2. Quelles filières paramédicales prioriser et quels besoins spécifiques couvrir par filière et niveau ?
3. Quels magasins/fournisseurs approcher et à quelles conditions (achat au détail, demi-gros ou gros) ?
4. Quel budget initial et quelles quantités acheter ?
5. Où stocker les articles et qui prépare les kits ?
6. Quelle politique de prix, marge, livraison et retour ?
7. Quels moyens de paiement et de livraison sont réellement disponibles à Madagascar ?
8. Quel cadre juridique et fiscal s'applique à l'activité de revente ?
9. Le prototype technique confirme-t-il la compatibilité et les performances de l'architecture retenue sur les parcours prioritaires ?

Ces décisions doivent être validées avant de figer l'architecture transactionnelle.


## 14. Environnements, rôles et workflows opérationnels

La conception des interfaces opérationnelles constitue une étape explicite du projet. Elle précède le développement des écrans et doit aboutir à des parcours, règles métier, états, permissions et critères d'acceptation documentés.

### 14.1 Environnements fonctionnels à concevoir

1. **Boutique et espace client** : découverte du catalogue, panier, commandes, suivi, avis, signalements et échanges avec le support.
2. **Administration OPTA** : tableau de bord transversal, gestion des équipes et permissions, supervision des opérations, paramètres et rapports.
3. **Gestion du catalogue et publication** : création des fiches, médias, prix, origine, disponibilité, soumission, corrections et publication.
4. **Contrôle qualité** : vérification des produits physiques, composants de kits, conformité de la fiche, cohérence des informations et traçabilité des validations.
5. **Modération** : examen des contenus publiés, avis et signalements, application de règles documentées, escalade et journal des décisions.
6. **Opérations et stock** : approvisionnement, réception, inventaire, mouvements, préparation des kits et commandes.
7. **Livraison** : gestion des zones et missions, affectation, suivi, preuve de livraison et incidents.
8. **Espace livreur** : candidature publique, suivi de candidature et, après acceptation, accès aux missions autorisées.

Ces environnements ne signifient pas nécessairement huit applications distinctes. Ils peuvent être regroupés dans une même application avec des espaces et menus adaptés aux droits de chaque compte.

### 14.2 Rôles de travail à détailler

Les rôles ci-dessous constituent une base de conception et ne sont pas encore une décision définitive sur l'organigramme ou les recrutements :

- **Super administrateur** : configuration critique et gestion des administrateurs.
- **Administrateur** : supervision générale selon les permissions accordées.
- **Responsable catalogue/publication** : préparation et suivi des fiches produits.
- **Responsable qualité** : contrôles et validations qualité.
- **Modérateur** : avis, contenus et signalements.
- **Gestionnaire de stock/approvisionnement** : fournisseurs, réceptions, inventaire et mouvements.
- **Gestionnaire des commandes** : préparation et suivi opérationnel des commandes.
- **Responsable livraison** : zones, affectations, suivi et incidents.
- **Livreur** : consultation et exécution des seules missions attribuées.
- **Client** : commandes, avis, signalements et suivi de ses dossiers.

Un même membre de l'équipe pourra éventuellement cumuler plusieurs fonctions au démarrage, mais les permissions devront rester séparées et attribuées explicitement. Le principe du moindre privilège s'applique à tous les rôles.

### 14.3 Principes de contrôle d'accès

- Les droits sont définis par action et par ressource : consulter, créer, modifier, soumettre, valider, publier, suspendre, affecter, clôturer ou exporter.
- Les contrôles sont appliqués côté serveur et dans les politiques de base de données lorsque pertinent ; masquer un bouton ou un menu n'est jamais une mesure de sécurité suffisante.
- Les actions sensibles doivent être journalisées avec acteur, date, objet concerné, action, motif et résultat.
- Les coûts d'achat, données internes, documents de candidature et données personnelles ne sont visibles que par les rôles autorisés.
- Un livreur ne voit que les informations nécessaires à ses missions et ne peut pas consulter l'ensemble du portefeuille clients.
- Une candidature de livreur ne donne aucun accès automatique à l'espace opérationnel ni aux missions.

### 14.4 Workflow de publication d'un produit

Workflow cible à valider en conception :

1. Création d'une fiche en brouillon par un utilisateur autorisé.
2. Ajout des photos, caractéristiques, prix, origine, fournisseur interne et informations de stock.
3. Soumission à la vérification.
4. Contrôle qualité des informations et, si nécessaire, du produit physique ou des composants.
5. Retour à l'auteur avec motifs précis si une correction est nécessaire.
6. Vérification de la présentation et des règles de publication.
7. Autorisation de mise en ligne par le rôle habilité.
8. Publication, puis suivi des modifications et possibilité de suspension motivée.

États à prototyper : **Brouillon → En vérification → À corriger → Validé → Publié → Suspendu**. Les transitions autorisées, les rôles responsables et les conditions de retour arrière seront spécifiés. Une modification sensible d'une fiche publiée devra déclencher une nouvelle vérification ; elle ne devra pas modifier silencieusement les informations déjà validées.

### 14.5 Workflow qualité

Le contrôle qualité est distinct de la modération. Il porte notamment sur l'exactitude de la fiche, l'état du produit, la cohérence des caractéristiques, la composition des kits, les quantités et les informations d'origine.

Chaque contrôle doit pouvoir enregistrer : objet contrôlé, version, checklist, résultat, anomalies, preuves éventuelles, contrôleur, date et décision. Les résultats possibles et les critères de blocage seront définis par type de produit.

### 14.6 Workflow avis et signalements

Le client doit pouvoir donner un avis et signaler un problème lié notamment à un produit, une information, une commande, une livraison ou une interaction avec le support.

Chaque signalement devient un dossier traçable comprenant au minimum : identifiant, catégorie, description, pièces jointes éventuelles, date, priorité, statut, responsable, historique des échanges et décision de clôture.

États à concevoir : **Reçu → À qualifier → En cours → En attente du client/partenaire → Résolu → Clos**, avec réouverture possible selon des règles à définir. Les priorités et délais de traitement seront définis après analyse des capacités opérationnelles.

La modération ne doit pas supprimer un avis simplement parce qu'il est négatif envers OPTA. Une intervention doit reposer sur un motif objectif et documenté : spam, fraude, insultes, divulgation de données personnelles ou contenu illicite, par exemple. Les désaccords commerciaux doivent suivre le circuit de réclamation plutôt qu'une suppression arbitraire de l'avis.

### 14.7 Espace livreur et candidature

Une page publique « Devenir livreur chez OPTA » permettra de présenter les conditions et de recueillir les candidatures. Le formulaire et les documents demandés devront respecter le principe de minimisation des données.

Après examen et acceptation explicite, un compte opérationnel pourra être activé avec des permissions limitées. L'espace livreur devra présenter les missions attribuées, les informations nécessaires à leur réalisation, les statuts, la preuve de livraison, l'historique utile et le signalement d'incidents.

**Décision encore ouverte :** le modèle de collaboration (équipe recrutée par OPTA, livreurs indépendants partenaires, ou coexistence des deux) n'est pas arrêté. Les règles contractuelles, justificatifs, rémunération, assurance, disponibilité et affectation ne seront pas figés avant cette décision.

### 14.8 Tableau de bord d'administration

Le tableau de bord devra être conçu autour des opérations et alertes nécessitant une action, plutôt qu'autour de simples indicateurs décoratifs. Les domaines envisagés sont : vue générale, catalogue/publications, qualité, modération/signalements, commandes, stocks/approvisionnement, livraison, livreurs, clients, équipe/permissions, rapports et paramètres.

Chaque écran devra préciser son objectif, ses utilisateurs, les actions autorisées, les filtres, les états vides/chargement/erreur, les confirmations pour actions sensibles et les traces d'audit attendues.

### 14.9 Livrables obligatoires avant développement des interfaces

- Cartographie des acteurs, rôles et responsabilités.
- Matrice de permissions par rôle, ressource et action.
- Diagrammes des workflows et transitions d'état.
- Inventaire des écrans et navigation par environnement.
- Maquettes responsive des parcours prioritaires.
- Spécifications des validations, erreurs, notifications et journaux d'audit.
- Critères d'acceptation et scénarios de tests pour chaque parcours.
- Revue des données personnelles et des risques de sécurité.

La conception doit distinguer clairement ce qui est validé, ce qui reste une proposition et ce qui dépend d'une décision commerciale ou opérationnelle.
