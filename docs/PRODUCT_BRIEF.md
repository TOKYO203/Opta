# OPTA — Product brief

## 1. Vision
Faire d'OPTA une marketplace fiable qui facilite l'achat auprès des commerçants établis à Madagascar, pour les clients locaux comme pour la diaspora.

## 2. Problème à résoudre
Acheter à distance ou auprès de vendeurs peu connus peut exposer les clients à des difficultés : manque d'information, incertitude sur la disponibilité, paiement peu pratique, livraison complexe et faible recours en cas de litige.

OPTA doit réduire ces frictions par une offre structurée, des vendeurs identifiables, des fiches produits normalisées et un parcours de commande traçable.

## 3. Cibles
### Acheteurs à Madagascar
- Trouver des produits auprès de vendeurs accessibles localement.
- Comparer les offres, prix, disponibilité et conditions de livraison.
- Commander avec des moyens de paiement adaptés au marché.

### Diaspora malgache
- Découvrir les offres de commerçants établis à Madagascar.
- Commander pour une livraison à un proche ou à une adresse située à Madagascar.
- À terme, commander pour une expédition à l'étranger, lorsque le vendeur, le produit et la destination sont éligibles et que le service est effectivement activé.
- Comprendre avant paiement les prix, devises, frais, délais, formalités et conditions de livraison.

### Vendeurs
- Présenter leur boutique et leur catalogue.
- Gérer les prix, stocks et commandes.
- Communiquer clairement les conditions de vente et de livraison.
- Définir les zones desservies et, à terme, les produits expédiables à l'international.

## 4. Périmètre de l'offre et transparence
OPTA est ouvert aux produits commercialisés par des vendeurs malgaches. L'origine ne doit jamais être déduite de la nationalité du vendeur.

Chaque produit doit porter une qualification d'origine explicite :
- **Fabriqué à Madagascar** : produit fabriqué localement.
- **Transformé à Madagascar** : matière première ou produit transformé localement.
- **Importé** : produit fabriqué hors de Madagascar et revendu localement.
- **Origine à confirmer** : statut temporaire, non acceptable pour une mise en avant comme produit local.

Les justificatifs exigés dépendront de la catégorie et du niveau de risque. Les produits réglementés ou soumis à autorisation feront l'objet de règles spécifiques avant leur admission.

## 5. Proposition de valeur
- Un catalogue multi-vendeurs organisé.
- Des informations fiables et comparables.
- Une meilleure visibilité pour les commerçants malgaches.
- Des parcours adaptés aux acheteurs locaux et à la diaspora.
- Livraison à Madagascar pour les commandes de la diaspora.
- Préparation progressive de l'expédition internationale, sans promesse de disponibilité prématurée.
- Des règles de confiance, de modération et de résolution des litiges.

## 6. Périmètre MVP
### Acheteur
- Navigation par catégories.
- Recherche et filtres simples.
- Fiche produit avec photos, prix, disponibilité, vendeur, origine et conditions.
- Panier et création de commande.
- Saisie du pays de destination et de l'adresse de livraison.
- Parcours diaspora permettant une livraison à un destinataire situé à Madagascar.
- Affichage des frais et délais applicables avant validation de la commande.
- Consultation de l'état de commande.
- Contact / assistance et signalement d'un problème.

### Vendeur
- Demande d'inscription et profil de boutique.
- Validation manuelle par l'administration au lancement.
- Création et modification de produits.
- Gestion simple du stock et des prix.
- Définition des zones de livraison effectivement desservies.
- Paramètres préparatoires à l'expédition internationale, sans activation automatique.

### Administration
- Validation et suspension des vendeurs.
- Modération des produits et des contenus.
- Gestion des catégories et attributs.
- Gestion des destinations et règles de livraison autorisées.
- Consultation des commandes et incidents.
- Journal des actions sensibles.
- Contrôle du statut des destinations internationales : non disponible, en préparation ou active.

## 7. Expédition internationale — hors lancement
La France et La Réunion sont les deux premières destinations internationales prioritaires à étudier. **Elles ne sont pas fonctionnelles au lancement et ne doivent pas être présentées comme disponibles à la commande.**

Leur activation sera conditionnée, destination par destination, à la validation documentée :
- d'un transporteur et de son périmètre de service ;
- des tarifs et délais réellement applicables ;
- des formalités douanières, taxes et responsabilités ;
- des restrictions selon les catégories de produits ;
- du suivi, de la preuve de livraison, des retours et de la gestion des incidents.

Le statut d'une destination doit être configurable :
- **Non disponible** : aucune commande internationale autorisée.
- **En préparation** : destination prioritaire à l'étude, mais non commandable.
- **Active** : commande autorisée uniquement pour les vendeurs et produits éligibles, avec frais et délais vérifiés affichés avant validation.

Le scénario « acheteur à l'étranger → livraison à Madagascar » reste distinct de l'expédition internationale et constitue le parcours diaspora prioritaire du MVP.

## 8. Hors périmètre initial
- Application mobile native.
- Logistique propriétaire.
- Expédition internationale opérationnelle vers la France ou La Réunion au lancement.
- Toute autre expansion internationale sans partenaires et règles validés.
- Paiement multi-devises automatisé tant que les prestataires et obligations ne sont pas validés.
- Gestion avancée des entrepôts et des expéditions.
- Programme de fidélité élaboré.

## 9. Exigences non fonctionnelles
- Mobile-first et performance sur connexions limitées.
- Sécurité des comptes et contrôle d'accès par rôle.
- Protection des données personnelles.
- Traçabilité des changements de statut et des actions administratives.
- Accessibilité et interface en français au lancement.
- Architecture testable, documentée et maintenable.
- Pas de promesse de livraison ou de coût international sans données vérifiées.
- Une destination internationale inactive ne doit jamais être sélectionnable pour finaliser une commande.

## 10. Indicateurs de réussite du pilote
- Nombre de vendeurs validés et actifs.
- Nombre de produits publiés et conformes.
- Taux de conversion visite → commande.
- Taux de commandes acceptées puis honorées.
- Délai moyen de traitement.
- Taux d'annulation, de litige et de remboursement.
- Part des destinations réellement desservies et taux de livraison réussie.
- Satisfaction acheteurs et vendeurs.

## 11. Questions à trancher avant le développement transactionnel
1. Quels produits et catégories sont autorisés au lancement ?
2. Qui encaisse le paiement : le vendeur ou OPTA ?
3. Quels prestataires de paiement et devises seront réellement supportés ?
4. Quel modèle de livraison est proposé par ville et vendeur à Madagascar ?
5. Qui assume les frais, taxes, formalités douanières, retours et litiges transfrontaliers lors de l'activation future de l'international ?
6. Quelle commission et quelles règles de remboursement ?
7. Quelle entité juridique exploite la plateforme et assume les obligations applicables ?

Ces décisions conditionnent les choix techniques et réglementaires. Elles ne doivent pas être inventées par l'équipe de développement.
