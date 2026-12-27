# OPTA — État du lancement

Date de mise à jour : 27 décembre 2026

## Adresse et coût
- Adresse publique conservée : https://opta.carabin.workers.dev
- Aucun domaine personnalisé acheté ou configuré.
- Le sous-domaine global Cloudflare reste inchangé afin de ne pas affecter les autres Workers du compte, notamment Optimus.
- Objectif : rester sur les offres gratuites disponibles. Aucun service payant ne sera activé sans validation explicite.

## Production actuellement déployée
- Worker Cloudflare `opta` : https://opta.carabin.workers.dev
- Dernier déploiement : commit `411d112b0f472b255781aaab2e61ba63daa5c887`, le 27 décembre 2026.
- Le workflow `OPTA production deploy` a réussi : installation, validation TypeScript, build, dry-run Wrangler, déploiement et smoke tests.
- Ce déploiement contient la vitrine de lancement (accueil, catalogue, `/healthz`) ; il ne contient pas encore les pages vendeurs, livreurs et confidentialité, fusionnées ensuite sur `main` (commit `3aa8fe3`), ni la refonte visuelle premium en cours.
- Le déploiement des pages candidatures reste à faire après validation des secrets et de la migration Supabase.
- Le workflow de production reste manuel et requiert une approbation explicite.

## Application web
- React Router SSR, TypeScript et Vite dans `apps/web/`.
- Entrée Worker dédiée : `apps/web/workers/app.ts`.
- Pages publiques : accueil, catalogue, détail produit, panier, passage en caisse, confirmation, suivi de commande, wishlist, connexion, inscription, mot de passe oublié, vendeurs et livreurs.
- Infrastructure marketplace : cart (localStorage), commandes (Supabase), suivi par référence, wishlist, authentification, soumission vendeur, avis produits.
- Pages vendeur : tableau de bord, soumission de produits.
- Page admin : panneau d'administration.
- Formulaires vendeur et livreur fusionnés dans `main` (commit `3aa8fe3`) ; leur enregistrement Supabase et leur déploiement restent à valider avant de les annoncer actifs.
- Refonte visuelle premium de la vitrine en cours sur une branche de travail : en-tête et pied de page communs, menu mobile, liens React Router et styles optimisés.
- Le workflow CI de la branche `feat/opta-premium-site` utilise `npm ci`, effectue le typecheck, le build, le dry-run Wrangler et les smoke tests SSR.
- Le dernier workflow de production sur `main` a réussi après la fusion de la PR #2.

## Supabase
- Projet Supabase OPTA indépendant : `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Tables actuelles : `categories` et `products`.
- Migrations appliquées : schéma catalogue initial, index de catégorie, restriction des droits publics à la lecture et limitation des colonnes publiques.
- Tables supplémentaires (via migrations) : `orders`, `order_items`, `refunds`, `delivery_missions` - infrastructure commandes.
- Fonctions côté serveur : création de commandes, lecture de commandes par référence, gestion des missions de livraison.
- Une migration de travail pour les candidatures, contrôles qualité, commandes COD, remboursements et missions de livraison est versionnée dans la branche vendeurs ; elle n'est pas encore appliquée au projet.
- Aucune Edge Function n'est actuellement déployée.
- Les routes de candidature requièrent `SUPABASE_URL` et `SUPABASE_ANON_KEY` côté Worker. Vérifier leur configuration et le RLS par un test d'enregistrement contrôlé avant de les annoncer actives.
- Les candidatures doivent être traitées via un processus administratif contrôlé ; aucun panneau d'administration n'est livré à ce stade.

## Fonctions disponibles (infrastructure marketplace)
- Authentification complète : connexion, inscription, mot de passe oublié.
- Pages publique : panier, passage en caisse, confirmation et suivi de commande.
- Catalogue connecté à Supabase avec recherche, filtres et ajout au panier.
- Page détail produit avec description, avis et notation.
- Wishlist avec ajout et suppression de produits.
- Création de commande dans Supabase (statut brouillon).
- Suivi de commande par référence.
- Paiement COD disponible, Mobile Money et virement en étude.
- Soumission de produits par les vendeurs.
- Avis et notation produits (1-5 étoiles + commentaire).
- Tableau de bord vendeur et admin.

## Fonctions non disponibles
- Téléversement des images vers Storage (preuve de paiement, photos produits).
- Application mobile native.
- Notifications push.
- Chat en direct client-vendeur.
- Intégration paiement Mobile Money réelle (en étude).

La vitrine reste une pré-lancement, pas une boutique transactionnelle. Le schéma COD ne signifie pas que les commandes ou les livraisons sont opérationnelles.

## Blocages et contrôles restants
- Le secret GitHub Actions `CLOUDFLARE_API_TOKEN` appartient à l'environnement `production`. L'API GitHub disponible dans cette connexion ne permet pas de lire les secrets ni même de vérifier leur présence ; sa configuration reste donc non vérifiée.
- Le dernier déploiement a validé uniquement les routes présentes sur `main` ; les nouvelles routes candidature doivent être ajoutées aux smoke tests après leur fusion.
- Le secret doit être contrôlé dans Settings → Environments → production → Environment secrets. Ne jamais copier sa valeur dans le dépôt ou dans une conversation.
- L'accès Supabase disponible dans la session ne permet pas d'appliquer ni de vérifier la nouvelle migration ; vérifier les migrations appliquées dans le projet OPTA.
- Les pages candidatures fusionnées doivent être déployées et vérifiées en production après configuration des secrets Cloudflare et application de la migration Supabase.
- Revue humaine de l'accessibilité, du responsive design, de la performance réelle et de l'ergonomie mobile encore à effectuer.

## Garde-fous
- Aucun merge sans validation explicite.
- Aucun déploiement de production sans approbation explicite.
- Aucun domaine ni service payant sans accord explicite.
- Ne jamais exposer une clé Supabase service role ou un secret Cloudflare côté navigateur.
- Le Worker Cloudflare `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
