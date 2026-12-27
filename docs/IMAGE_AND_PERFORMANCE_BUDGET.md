# OPTA — Images et budget de performance

## Décision

OPTA vise une direction artistique premium, avec de grandes photographies éditoriales, sans imposer le téléchargement de fichiers 4K aux visiteurs.

La résolution 4K décrit la qualité du fichier source ou du master. Elle ne doit pas devenir la taille systématiquement servie au navigateur.

## Règles de production des images

- Conserver un master haute définition (jusqu'à 3840 px de large si la photographie le justifie).
- Générer des variantes adaptées aux écrans : environ 640 px, 960 px, 1440 px et 1920 px de large.
- Servir AVIF en priorité et WebP en solution de repli lorsque le pipeline le permet.
- Utiliser `srcset` et `sizes` pour laisser le navigateur choisir la bonne variante.
- Définir explicitement `width`, `height` ou un ratio d'aspect pour éviter les décalages de mise en page (CLS).
- Charger en priorité l'image réellement visible au-dessus de la ligne de flottaison ; utiliser le chargement différé pour les images plus basses.
- Ne pas charger une image 4K sur mobile par défaut.
- Ne pas utiliser de vidéo en arrière-plan au lancement.

## Budgets cibles initiaux

Ces valeurs sont des objectifs de conception, à mesurer sur les pages réelles avant lancement.

| Élément | Objectif initial |
| --- | ---: |
| Image héroïque mobile | ≤ 180 Ko |
| Image héroïque desktop | ≤ 350 Ko |
| Carte produit / collection | ≤ 120 Ko |
| Images chargées immédiatement | 1 image principale maximum |
| JavaScript initial | Réduit au strict nécessaire |
| Mise en page | Aucun saut causé par les images |

Les budgets sont des plafonds de travail, pas des garanties de performance. La qualité visuelle doit être contrôlée à chaque variante.

## Direction artistique

- Photographies lumineuses, cadrages sobres, fonds cohérents et couleurs naturelles.
- Montrer uniquement des produits réellement sélectionnés ou vendus par OPTA.
- Ne pas utiliser de photographie qui laisse croire qu'un article est en stock ou disponible alors qu'il ne l'est pas.
- Éviter les banques d'images génériques qui ne représentent pas l'offre réelle.
- Pour les kits, photographier le contenu exact et maintenir la cohérence entre photo, description et composition.

## Déploiement progressif

1. Stabiliser la structure visuelle du landing page.
2. Sélectionner ou produire une photographie héroïque correspondant à la vraie offre.
3. Créer les variantes AVIF/WebP et vérifier le poids réel.
4. Tester sur mobile et connexion limitée.
5. Mesurer LCP, CLS et poids transféré avant publication.

## Coût

Le pipeline doit rester compatible avec les offres gratuites existantes. Pas de service payant d'optimisation d'image, de CDN tiers payant ni d'abonnement requis. Les masters peuvent être conservés hors du site ; seules les variantes nécessaires sont publiées.
