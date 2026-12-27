# Parcours utilisateur

## Vérification d'un vendeur

1. Le vendeur crée son compte et renseigne son identité commerciale.
2. Il transmet les justificatifs demandés.
3. Un administrateur consulte la demande dans son tableau de bord.
4. L'administrateur accepte, demande des informations supplémentaires ou refuse.
5. Toute décision est enregistrée avec son auteur, sa date et son motif.

Un vendeur refusé ou non vérifié ne peut pas publier un produit actif.

## Achat

1. L'acheteur consulte les produits disponibles dans la zone pilote.
2. Il vérifie le prix, le stock, l'origine et les frais avant ajout au panier.
3. Il saisit une adresse ou choisit une remise disponible.
4. Il confirme les conditions de vente avant paiement.
5. Le système crée une commande avec l'état `en attente de paiement`.
6. Après confirmation du paiement, la commande passe à `confirmée`.
7. Le vendeur prépare la commande puis met à jour son état.
8. Une livraison ou une remise confirme la transition vers `livrée`.

## États de commande

- `brouillon`
- `en attente de paiement`
- `confirmée`
- `préparée`
- `expédiée`
- `livrée`
- `annulée`
- `litige`
- `remboursée`

Une transition d'état doit être autorisée selon le rôle, enregistrée dans un historique immuable et accompagnée d'une date.

## Annulation

- Avant paiement : l'acheteur peut annuler sans frais.
- Après paiement : l'annulation déclenche une vérification automatique ou administrative avant remboursement.
- Après expédition : une demande d'annulation devient une demande de retour ou de litige selon les règles.

## Litige

1. L'acheteur décrit le problème et fournit les preuves disponibles.
2. La commande passe à `litige`.
3. Le vendeur répond avec les éléments disponibles.
4. Un administrateur examine les preuves.
5. Il décide d'un remboursement, d'un remplacement, d'un refus ou d'une autre issue.
6. La décision est communiquée aux deux parties et ajoutée à l'historique.
