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
- Comprendre les prix, devises, délais, frais et possibilités réelles d'expédition.
- Acheter pour soi ou, si le service le permet, faire livrer à un proche à Madagascar.

### Vendeurs
- Présenter leur boutique et leur catalogue.
- Gérer les prix, stocks et commandes.
- Communiquer clairement les conditions de vente et de livraison.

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
- Des règles de confiance, de modération et de résolution des litiges.

## 6. Périmètre MVP
### Acheteur
- Navigation par catégories.
- Recherche et filtres simples.
- Fiche produit avec photos, prix, disponibilité, vendeur, origine et conditions.
- Panier et création de commande.
- Consultation de l'état de commande.
- Contact / assistance et signalement d'un problème.

### Vendeur
- Demande d'inscription et profil de boutique.
- Validation manuelle par l'administration au lancement.
- Création et modification de produits.
- Gestion simple du stock et des prix.
- Réception et mise à jour des commandes.

### Administration
- Validation et suspension des vendeurs.
- Modération des produits et des contenus.
- Gestion des catégories et attributs.
- Consultation des commandes et incidents.
- Journal des actions sensibles.

## 7. Hors périmètre initial
- Application mobile native.
- Logistique propriétaire.
- Expansion internationale complexe.
- Paiement multi-devises automatisé tant que les prestataires et obligations ne sont pas validés.
- Gestion avancée des entrepôts et des expéditions.
- Programme de fidélité élaboré.

## 8. Exigences non fonctionnelles
- Mobile-first et performance sur connexions limitées.
- Sécurité des comptes et contrôle d'accès par rôle.
- Protection des données personnelles.
- Traçabilité des changements de statut et des actions administratives.
- Accessibilité et interface en français au lancement.
- Architecture testable, documentée et maintenable.

## 9. Indicateurs de réussite du pilote
- Nombre de vendeurs validés et actifs.
- Nombre de produits publiés et conformes.
- Taux de conversion visite → commande.
- Taux de commandes acceptées puis honorées.
- Délai moyen de traitement.
- Taux d'annulation, de litige et de remboursement.
- Satisfaction acheteurs et vendeurs.

## 10. Questions à trancher avant le développement transactionnel
1. Quels produits et catégories sont autorisés au lancement ?
2. La diaspora commande-t-elle uniquement pour une livraison à Madagascar, ou aussi pour une expédition à l'étranger ?
3. Qui encaisse le paiement : le vendeur ou OPTA ?
4. Quel modèle de livraison est proposé par ville et par vendeur ?
5. Quelle commission et quelles règles de remboursement ?
6. Quelle entité juridique exploite la plateforme et assume les obligations applicables ?

Ces décisions conditionnent les choix techniques et réglementaires. Elles ne doivent pas être inventées par l'équipe de développement.
