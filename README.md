# OPTA

**Le marché malgache, à portée de clic.**

OPTA démarre comme une boutique en ligne qui sélectionne, achète et revend ses propres produits à Madagascar. Le premier catalogue envisagé comprend des kits scolaires et des kits destinés aux étudiants en médecine et aux filières paramédicales.

À terme, OPTA pourra également accueillir des vendeurs partenaires et évoluer vers une marketplace multi-vendeurs. Le recrutement de vendeurs tiers n'est pas une condition du lancement.

## Positionnement produit

- **Démarrage :** OPTA agit comme vendeur et gère son propre stock.
- **Approvisionnement :** sélection et achat de produits auprès de magasins et fournisseurs ; les conditions d'approvisionnement restent à définir.
- **Premières offres :** kits scolaires et kits pour étudiants en médecine et filières paramédicales, vendus en kits assemblés/curatés et éventuellement en articles individuels.
- **Évolution :** ouverture progressive à des vendeurs partenaires, après validation du modèle initial.
- **Marché :** Madagascar et diaspora malgache.
- **Origine :** origine réelle des articles et composants indiquée sans ambiguïté ; ne pas présenter un article importé comme fabriqué localement.

## Architecture technique du MVP

- **Cloudflare Workers** pour le déploiement applicatif.
- **React Router v8**, **TypeScript** et **Vite** pour l'application full-stack.
- **Supabase PostgreSQL** pour les données.
- **Supabase Auth** pour l'authentification et **Supabase Storage** pour les images/fichiers.
- **RLS** sur les tables exposées ; clés privilégiées conservées côté serveur.
- Migrations SQL versionnées dans GitHub ; sauvegardes PostgreSQL et copie indépendante des fichiers.
- Un prototype technique devra valider l'intégration et la restauration avant le développement fonctionnel.

## Principes produit

1. Démarrer avec une offre maîtrisée et un stock contrôlé par OPTA.
2. Décrire précisément le contenu de chaque kit.
3. Suivre le coût d'achat, le prix de vente et le stock des composants.
4. Expérience mobile-first adaptée aux usages locaux.
5. Paiement et livraison adaptés aux réalités malgaches.
6. Expédition internationale vers la France et La Réunion préparée pour une phase ultérieure, pas disponible au lancement.

## Environnements opérationnels à concevoir

La conception couvrira les espaces client, administration, publication, contrôle qualité, modération, stock/commandes et livraison. Les rôles, permissions, workflows et maquettes seront spécifiés et validés avant leur développement.

## Documentation

La documentation produit, les décisions, la feuille de route et la spécification des interfaces/workflows (`docs/INTERFACES_AND_WORKFLOWS.md`) sont maintenues dans le dossier `docs/`.

## État du projet

Phase de cadrage produit et conception technique. Aucun paiement ni fournisseur logistique n'est présumé intégré à ce stade.
