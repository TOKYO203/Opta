# OPTA Web

Application web OPTA en cours de construction.

## Stack
- React Router v8 en mode framework avec SSR.
- TypeScript et Vite.
- Cloudflare Workers via `@cloudflare/vite-plugin`.
- Supabase sera connecté après validation du prototype SSR et des règles d'accès.

## Commandes

Depuis ce dossier :

- `npm install` : installer les dépendances.
- `npm run dev` : démarrer le développement local.
- `npm run typecheck` : générer les types React Router puis vérifier TypeScript.
- `npm run build` : compiler l'application.
- `npm run preview` : compiler puis lancer l'aperçu local.
- `npm run check` : typecheck, build et dry-run Wrangler.
- `npm run deploy` : construire puis déployer le Worker configuré dans `wrangler.toml`.

## Déploiement de production

Le workflow `.github/workflows/opta-production-deploy.yml` :
- se déclenche sur les changements de l'application dans la branche `feat/opta-mvp-launch` ;
- peut aussi être lancé manuellement lorsque le workflow est disponible depuis la branche par défaut ;
- exécute les validations avant le déploiement ;
- vérifie ensuite les routes publiques `/`, `/catalogue` et `/healthz`.

Configuration requise une seule fois dans le dépôt GitHub :

1. Créer un API Token Cloudflare dédié, limité au compte OPTA avec la permission **Workers Scripts: Edit** (et les permissions de lecture de compte demandées par Cloudflare si nécessaire). Ne pas utiliser un token global.
2. Dans GitHub : **Settings → Secrets and variables → Actions → New repository secret**.
3. Nom du secret : `CLOUDFLARE_API_TOKEN`. Coller la valeur du token dans GitHub, jamais dans le dépôt ni dans une conversation.
4. Après ajout du secret, relancer le workflow de déploiement échoué depuis **Actions → OPTA production deploy → Re-run jobs**, ou pousser une modification de l'application sur `feat/opta-mvp-launch`.

L'identifiant du compte est déjà défini dans le workflow. Aucun domaine payant ni service payant n'est nécessaire.

Garde-fous :
- Déployer uniquement le Worker `opta` via `apps/web/wrangler.toml`.
- Conserver strictement `https://opta.carabin.workers.dev`.
- Ne pas modifier le sous-domaine global Cloudflare, le Worker `optimus` ni son projet Supabase.
- Ne jamais committer `.dev.vars`, `.env` ou une clé Supabase secrète.
- Ne pas ouvrir les commandes, paiements ou stocks avant validation des données et opérations correspondantes.
- Le déploiement ne fusionne pas la PR.

## État de validation

Le workflow de validation `opta-web-validation.yml` a réussi sur le commit `c4421a1722a05bc8466778768ca06a63e312d076` : typecheck, build, dry-run Wrangler et smoke tests SSR. Un run de validation supplémentaire est en cours après les dernières modifications documentaires.

Le déploiement de production ne peut pas s'authentifier tant que le secret GitHub `CLOUDFLARE_API_TOKEN` n'est pas configuré. Le workflow vérifie explicitement sa présence avant toute opération Cloudflare.
