# OPTA — Product brief

## 1. Vision
Construire une boutique en ligne fiable qui propose une sélection utile de produits à Madagascar, avec un premier catalogue maîtrisé par OPTA, puis la possibilité d'évoluer vers une marketplace multi-vendeurs.

## 2. Problème à résoudre
Les acheteurs peuvent perdre du temps à chercher séparément des fournitures adaptées, comparer des articles dispersés et vérifier leur disponibilité. OPTA veut simplifier l'achat grâce à une sélection cohérente, des kits préparés selon des besoins précis, des prix transparents et un parcours de commande traçable.

## 3. Cibles
### Acheteurs à Madagascar
- Élèves, parents et étudiants recherchant des fournitures regroupées.
- Étudiants en médecine recherchant des kits adaptés à leurs besoins réels.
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

### Kits pour étudiants en médecine
Kits construits selon les besoins réels des étudiants et les exigences pédagogiques locales. Le contenu devra être vérifié avant commercialisation ; les articles réglementés, dispositifs médicaux ou équipements nécessitant des conditions particulières feront l'objet d'une vérification préalable.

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

## 8. Expédition internationale — hors lancement
La France et La Réunion sont les deux premières destinations internationales prioritaires à étudier. **Elles ne sont pas fonctionnelles au lancement et ne doivent pas être présentées comme disponibles à la commande.**

L'activation sera conditionnée, destination par destination, à la validation documentée des transporteurs, tarifs, délais, formalités douanières, taxes, restrictions produits, suivi, retours et responsabilités.

Le scénario « acheteur à l'étranger → livraison à Madagascar » reste distinct de l'expédition internationale et constitue le parcours diaspora prioritaire, sous réserve de valider les moyens de paiement et de livraison.

## 9. Hors périmètre initial
- Recrutement obligatoire de vendeurs tiers.
- Marketplace multi-vendeurs pleinement opérationnelle dès le lancement.
- Fabrication propre des articles achetés auprès de magasins.
- Expédition internationale vers la France ou La Réunion au lancement.
- Paiement multi-devises automatisé avant validation des prestataires et obligations.
- Logistique propriétaire et gestion avancée d'entrepôts.
- Application mobile native.

## 10. Exigences non fonctionnelles
- Interface mobile-first et performante sur connexions limitées.
- Sécurité des comptes et contrôle d'accès.
- Protection des données personnelles.
- Traçabilité des commandes, achats, stocks et mouvements.
- Prévention des ventes au-delà du stock disponible.
- Composition des kits claire et à jour.
- Architecture documentée et testable, permettant une future ouverture multi-vendeurs sans complexifier inutilement le MVP.

## 11. Indicateurs de réussite du pilote
- Nombre de références et de kits disponibles.
- Marge brute par produit et par kit.
- Rotation du stock et taux de rupture.
- Taux de commandes honorées.
- Délai de préparation et de livraison.
- Taux d'annulation, de retour et de réclamation.
- Satisfaction et taux de réachat.

## 12. Questions à trancher avant le développement transactionnel
1. Quels kits scolaires lancer en premier (niveaux et contenu) ?
2. Quels kits pour étudiants en médecine, et selon quelles exigences pédagogiques ?
3. Quels magasins/fournisseurs approcher et à quelles conditions (achat au détail, demi-gros ou gros) ?
4. Quel budget initial et quelles quantités acheter ?
5. Où stocker les articles et qui prépare les kits ?
6. Quelle politique de prix, marge, livraison et retour ?
7. Quels moyens de paiement et de livraison sont réellement disponibles à Madagascar ?
8. Quel cadre juridique et fiscal s'applique à l'activité de revente ?

Ces décisions doivent être validées avant de figer l'architecture transactionnelle.
