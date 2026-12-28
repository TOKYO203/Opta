# OPTA Web

Application web OPTA en cours de construction.

## Stack
- React Router v8 en mode framework avec SSR.
- TypeScript et Vite.
- Cloudflare Workers via `@cloudflare/vite-plugin`.
- Supabase sera connecté après validation du prototype SSR et des règles d'accès.

## Pages
- `/` : présentation OPTA et collections en préparation.
- `/catalogue` : état du catalogue et transparence sur les commandes.
- `/vendeurs` : présentation du programme partenaire, principes de contrôle qualité et état du pilote.
- `/vendeurs/candidature` : formulaire vendeur du pilote, soumis à Supabase avec RLS.
- `/livreurs/candidature` : formulaire livreur du pilote, soumis à Supabase avec RLS.
- `/panier` : panier local avec quantités, retrait et vidage.
- `/checkout` : passage en caisse, désactivé par défaut.
- `/historique-commandes` : historique privé des commandes du propriétaire.
- `/vendeur/tableau-de-bord` : profil, publications et commandes du vendeur.
- `/vendeur/soumettre-produit` : brouillons, photos et soumission produit.
- `/livreur/tableau-de-bord` : profil, missions attribuées et historique du livreur.
- `/admin/commandes/:id` : détail de commande, attribution de livreur et suivi des statuts.
- `/healthz` : vérification de disponibilité.

## Commandes

Depuis ce dossier :

- `npm ci` : installer les dépendances depuis le lockfile versionné.
- `npm install` : mettre à jour le lockfile après un changement volontaire des dépendances.
- `npm test` : exécuter les tests de non-régression (catalogue, panier, commandes, vendeur, livraison, sécurité et pages produit).
- `npm run dev` : démarrer le développement local.
- `npm run typecheck` : générer les types React Router puis vérifier TypeScript.
- `npm run build` : compiler l'application.
- `npm run preview` : compiler puis lancer l'aperçu local.
- `npm run check` : tests, typecheck, build et dry-run Wrangler.
- `npm run deploy` : construire puis déployer le Worker configuré dans `wrangler.toml`.

## Variables Cloudflare requises

Les candidatures vendeur et livreur utilisent l'API HTTP Supabase depuis le Worker.
Configurer uniquement la clé publishable/anon :

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

Le checkout requiert en plus la variable non secrète `OPTA_CHECKOUT_ENABLED=true`
et les migrations de commande appliquées dans l'environnement cible. Sans cette
variable, la page reste sur l'écran d'indisponibilité et aucune commande n'est
créée. Ne pas l'activer avant d'avoir appliqué et testé les migrations
`20261227163000`, `20261228100000` et `20261228170000`.

L'espace vendeur dépend des migrations `20261228180000` et `20261228181000`.
L'espace livreur et le workflow de commande dépendent de la migration `20261228190000`.
Le durcissement Storage de l'audit dépend de la migration `20261228200000`.

Ne jamais configurer une clé `service_role` dans les variables d'environnement publiques.
Sans ces variables, les formulaires restent visibles mais retournent explicitement que l'enregistrement n'est pas activé.

## Déploiement de production

Le workflow `.github/workflows/opta-production-deploy.yml` est déclenché **uniquement par workflow_dispatch**. Aucun push ou pull request ne déploie automatiquement en production.

Règle opérationnelle : obtenir une approbation explicite dans la conversation avant de lancer manuellement le workflow. L'environnement GitHub `production` peut également être configuré avec des approbateurs requis dans Settings → Environments.

Configuration requise dans le dépôt GitHub :

1. Créer un API Token Cloudflare dédié, limité au compte OPTA avec la permission **Workers Scripts: Edit** (et les permissions de lecture de compte demandées par Cloudflare si nécessaire). Ne pas utiliser un token global.
2. Dans GitHub : **Settings → Secrets and variables → Actions → New repository secret**.
3. Nom du secret : `CLOUDFLARE_API_TOKEN`. Coller la valeur du token dans GitHub, jamais dans le dépôt ni dans une conversation.
4. Lancer le workflow depuis **Actions → OPTA production deploy → Run workflow**, uniquement après approbation explicite et validation réussie.

L'identifiant du compte est défini dans le workflow. Aucun domaine payant ni service payant n'est nécessaire.

Garde-fous :
- Déployer uniquement le Worker `opta` via `apps/web/wrangler.toml`.
- Conserver strictement `https://opta.carabin.workers.dev`.
- Ne pas modifier le sous-domaine global Cloudflare, le Worker `optimus` ni son projet Supabase.
- Ne jamais committer `.dev.vars`, `.env` ou une clé Supabase secrète.
- Ne pas ouvrir les commandes, paiements ou stocks avant validation des données et opérations correspondantes.
- Le déploiement ne fusionne pas la PR.

## État de validation

Au 27 décembre 2026, le commit `9ea903042440ccb6f76597fba82f30fc2da1e214` a passé le workflow OPTA web validation : typecheck, build, dry-run Wrangler et smoke tests SSR sur la page d'accueil et `/healthz`.

Le déploiement du Worker `opta` a également réussi sur ce commit. Les routes publiques `/`, `/catalogue` et `/healthz` ont été vérifiées en production. Cela valide la vitrine de pré-lancement, pas une boutique transactionnelle.

Le lockfile est versionné afin de rendre les installations reproductibles. L'audit npm réalisé le 27 décembre 2026 ne signale aucune vulnérabilité connue ; le refaire périodiquement, car les avis évoluent.
