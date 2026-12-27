# OPTA — État du lancement

Date de mise à jour : 27 décembre 2026

## Adresse et coût
- Adresse publique conservée : https://opta.carabin.workers.dev
- Aucun domaine personnalisé acheté ou configuré.
- Le sous-domaine global Cloudflare reste inchangé afin de ne pas affecter les autres Workers du compte, notamment Optimus.
- Objectif : rester sur les offres gratuites disponibles. Aucun service payant ne sera activé sans validation explicite.

## Production actuellement déployée
- Worker Cloudflare `opta` : https://opta.carabin.workers.dev
- Dernier déploiement de production documenté : commit `9ea903042440ccb6f76597fba82f30fc2da1e214`.
- Ce déploiement précède la page vendeurs de la branche `feat/opta-premium-site`.
- Le workflow de production reste manuel. Aucun déploiement de cette branche n'a été lancé.
- Les routes de production déjà vérifiées sont /, /catalogue et /healthz. /vendeurs ne sera vérifiée en production qu'après un déploiement approuvé.

## Application web
- React Router SSR, TypeScript et Vite dans `apps/web/`.
- Entrée Worker dédiée : `apps/web/workers/app.ts`.
- Pages de pré-lancement : accueil, catalogue et information vendeurs.
- La page vendeurs explique le programme envisagé mais ne collecte aucune candidature.
- Le workflow CI de la branche `feat/opta-premium-site` utilise `npm ci`, effectue le typecheck, le build, le dry-run Wrangler et les smoke tests SSR.
- Les deux exécutions CI associées au commit `2bb0199ada18692cd38fc011132acf97c23c681c` ont réussi.

## Supabase
- Projet Supabase OPTA indépendant : `qnozqojflnbrbzphcbvb`, région `ap-south-1`.
- Tables actuelles : `categories` et `products`.
- Migrations appliquées : schéma catalogue initial, index de catégorie, restriction des droits publics à la lecture et limitation des colonnes publiques.
- Aucune Edge Function n'est actuellement déployée.
- Le frontend de pré-lancement ne dépend pas encore de Supabase ; aucune variable Supabase n'est nécessaire pour ces pages statiques.
- Ne pas créer de schéma candidature avant définition des champs, documents, statuts et du processus de traitement.

## Fonctions non disponibles
- Authentification applicative et espace client.
- Administration du catalogue et des vendeurs.
- Catalogue connecté et gestion opérationnelle des stocks.
- Panier, commandes, paiement, livraison et suivi.
- Téléversement des images vers Storage.

La vitrine n'est pas une boutique transactionnelle. Aucun produit, prix ou stock réel n'est simulé. Le paiement reste hors périmètre jusqu'à nouvel ordre.

## Blocages et contrôles restants
- Le secret GitHub Actions `CLOUDFLARE_API_TOKEN` appartient à l'environnement `production`. L'API GitHub disponible dans cette connexion ne permet pas de lire les secrets ni même de vérifier leur présence ; sa configuration reste donc non vérifiée.
- Le workflow de production a été aligné sur le lockfile avec `npm ci` et inclut maintenant un smoke test de /vendeurs.
- Le secret doit être contrôlé dans Settings → Environments → production → Environment secrets. Ne jamais copier sa valeur dans le dépôt ou dans une conversation.
- Après confirmation du secret, un déclenchement de production nécessitera toujours une approbation explicite distincte.
- Revue humaine de l'accessibilité, du responsive design, de la performance réelle et de l'ergonomie mobile encore à effectuer.

## Garde-fous
- Aucun merge sans validation explicite.
- Aucun déploiement de production sans approbation explicite.
- Aucun domaine ni service payant sans accord explicite.
- Ne jamais exposer une clé Supabase service role ou un secret Cloudflare côté navigateur.
- Le Worker Cloudflare `optimus` et le projet Supabase `optimus` sont hors périmètre et ne doivent pas être modifiés.
