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

- [Analyse de l'état du projet au 28 décembre 2026](docs/ANALYSE_2026-12-28.md)
- [Audit et cartographie — objectif 01](docs/AUDIT_OBJECTIF_01.md)
- [Stabilisation technique — objectif 02](docs/OBJECTIF_02_STABILISATION.md)
- [Intégration de la PR #9 — objectif 03](docs/OBJECTIF_03_INTEGRATION.md)
- [Back-office administrateur](docs/ADMIN_BACKOFFICE.md)
- [Publication de produits](docs/PRODUCT_PUBLISHING.md)
- [Gestion des images produits](docs/PRODUCT_IMAGE_MANAGEMENT.md)
- [Fil d'actualité de la page d'accueil](docs/HOME_FEED.md)
- [Fiche produit](docs/PRODUCT_DETAIL.md)
- [Panier et commandes](docs/CART_AND_ORDERS.md)
- [Espace vendeur](docs/SELLER_SPACE.md)
- [Livraisons et opérations de commande](docs/DELIVERY_OPERATIONS.md)
- [Guide complet de développement OPTA Delivery — reprise par GitHub Copilot](docs/OPTA_DELIVERY_DEVELOPER_GUIDE.md)
- [Audit de sécurité et non-régression](docs/SECURITY_AUDIT.md)
- [Revue produit finale et finitions](docs/FINAL_PRODUCT_REVIEW.md)
- [Plan de livraison vers le premier lancement](docs/PLAN_DE_LIVRAISON.md)

## État du projet — 27 décembre 2026

- Vitrine de pré-lancement publiée sur [opta.carabin.workers.dev](https://opta.carabin.workers.dev).
- Projet Supabase OPTA distinct créé ; schéma initial catalogue appliqué et accès publics durcis.
- Vitrine React Router v8 SSR validée en CI (typecheck, build, dry-run Wrangler et smoke tests SSR) ; une refonte visuelle premium est en cours sur une branche de travail, non déployée.
- Aucun compte client, dashboard admin, catalogue connecté, panier, commande, paiement, livraison ou gestion opérationnelle du stock n'est encore disponible.
- Audit npm du 27 décembre 2026 : 0 vulnérabilité rapportée après mise à jour de Wrangler ; le lockfile `apps/web/package-lock.json` est versionné pour permettre une installation reproductible avec `npm ci`.
- Hébergement gratuit prioritaire ; aucun domaine payant ni changement du sous-domaine global Cloudflare.
- Le Worker et le projet Supabase Optimus sont hors périmètre et ne doivent pas être modifiés.

La vitrine actuelle reste une page de pré-lancement, pas une boutique transactionnelle. Aucun paiement ni fournisseur logistique n'est présumé intégré à ce stade.
