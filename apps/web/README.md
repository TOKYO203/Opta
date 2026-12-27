# OPTA Web

Application web OPTA en cours de construction.

## Stack
- React Router v8 en mode framework avec SSR.
- TypeScript et Vite.
- Cloudflare Workers via `@cloudflare/vite-plugin`.
- Supabase sera connecté après validation du prototype SSR et des règles d'accès.

## Commandes

Depuis ce dossier :

- `npm install` : installer les dépendances et générer le lockfile npm.
- `npm run dev` : démarrer le développement local.
- `npm run typecheck` : générer les types React Router puis vérifier TypeScript.
- `npm run build` : compiler l'application.
- `npm run preview` : compiler puis lancer l'aperçu local.
- `npm run check` : typecheck, build et dry-run Wrangler.

## Sécurité et déploiement
- Ne jamais committer `.dev.vars`, `.env` ou une clé Supabase secrète.
- Le Worker conserve une route `/healthz`.
- Le fichier `worker.js` historique est conservé comme référence de la vitrine actuellement déployée.
- La nouvelle application n'est pas déployée. Ne pas lancer `npm run deploy` avant validation du build, des routes et de l'aperçu.
- L'adresse publique actuelle reste `https://opta.carabin.workers.dev`.

## État de validation
Le squelette a été écrit dans le dépôt, mais les dépendances n'ont pas encore été installées dans un environnement de build. Le lockfile npm, la génération des types, le typecheck, le build, le dry-run et les tests HTTP locaux restent à effectuer avant toute bascule.
