# OPTA — Registre des décisions

Ce document conserve les décisions structurantes et leur justification. Toute évolution doit être ajoutée avec sa date, son contexte et ses conséquences.

## D-001 — Ambition marketplace
- **Statut :** validé comme vision d'évolution, pas comme prérequis au lancement.
- **Décision initiale :** OPTA vise à terme un modèle marketplace multi-vendeurs.
- **Conséquence :** prévoir une architecture qui pourra accueillir des vendeurs tiers, sans imposer leur recrutement pour le premier lancement.
- **Précision apportée par D-007 :** le démarrage se fait avec les propres produits et le stock contrôlé par OPTA.

## D-002 — Marché cible
- **Statut :** validé.
- **Décision :** Madagascar et diaspora malgache.
- **Conséquence :** concevoir des parcours distincts selon l'adresse de livraison, la devise, les moyens de paiement et les capacités d'expédition.

## D-003 — Politique d'origine des produits
- **Statut :** validé.
- **Décision :** l'origine réelle de chaque article doit être affichée, qu'il soit fabriqué à Madagascar ou importé.
- **Conséquence :** l'origine est un attribut produit, distinct de l'identité ou de la localisation du vendeur.
- **Valeurs initiales :** fabriqué à Madagascar ; transformé à Madagascar ; importé ; origine à confirmer.
- **Règle :** ne jamais présenter un produit importé comme produit local.

## D-004 — État initial du dépôt
- **Statut :** vérifié le 27 décembre 2026.
- **Constat :** dépôt public TOKYO203/Opta, branche par défaut main, dépôt vide au moment de l'initialisation.
- **Action :** ajout d'un README sur main, puis création d'une branche de travail documentaire docs/product-foundation.
- **Conséquence :** aucune application existante ni stack technique ne doit être présumée.

## D-005 — Livraison pour les acheteurs de la diaspora
- **Statut :** validé le 27 décembre 2026.
- **Décision :** OPTA vise deux scénarios d'achat diaspora :
  1. Un acheteur situé à l'étranger commande un produit pour une livraison à un destinataire situé à Madagascar.
  2. Un acheteur situé à l'étranger commande un produit pour une expédition vers son propre pays ou un autre pays desservi.
- **Conséquence produit :** distinguer le pays de résidence de l'acheteur, le pays de destination, le destinataire et l'adresse de livraison.
- **Garde-fou :** ne jamais promettre une livraison sans validation des coûts, délais, formalités, restrictions et responsabilités.

## D-006 — Priorités géographiques de l'expédition internationale
- **Statut :** validé le 27 décembre 2026 ; activation opérationnelle différée.
- **Décision :** la France et La Réunion sont les deux premières destinations internationales à étudier et préparer.
- **Limite de lancement :** aucune des deux destinations n'est fonctionnelle ou disponible à la commande au lancement.
- **Condition d'activation :** validation documentée des transporteurs, tarifs, délais, formalités douanières, restrictions produits, suivi, retours et responsabilités.
- **Conséquence produit :** prévoir des statuts de destination (non disponible, en préparation, active) sans rendre une destination inactive commandable.
- **Priorité initiale :** le scénario diaspora avec livraison à Madagascar reste prioritaire, sous réserve de définir les moyens de paiement et de livraison.

## D-007 — Modèle commercial du lancement
- **Statut :** validé le 27 décembre 2026.
- **Décision :** OPTA commence par vendre ses propres produits. OPTA sélectionne et achète des articles auprès de magasins ou fournisseurs, contrôle son stock et revend les articles, seuls ou regroupés en kits.
- **Premières gammes envisagées :** kits scolaires et kits pour étudiants en médecine et filières paramédicales.
- **Conséquence :** le MVP doit gérer le catalogue propre d'OPTA, les achats d'approvisionnement, les coûts, les stocks, les composants et la composition des kits.
- **Pas de dépendance au recrutement :** l'ouverture à des vendeurs tiers est une évolution ultérieure ; elle ne conditionne ni le lancement ni la disponibilité du premier catalogue.
- **Transparence :** OPTA ne doit pas prétendre fabriquer les produits qu'il achète et revend. L'origine de chaque article doit rester exacte ; pour un kit, la composition et l'origine des composants doivent être traçables.
- **À préciser :** magasins/fournisseurs ciblés, conditions d'achat, assortiment initial, quantités, budget, politique de prix, stockage, préparation des kits et gestion des invendus.

## D-008 — Public des kits de santé et paramédicaux
- **Statut :** validé le 27 décembre 2026.
- **Décision :** les kits OPTA ne ciblent pas uniquement les étudiants en médecine ; ils s'adressent également aux étudiants des filières paramédicales.
- **Conséquence :** concevoir des kits différenciés selon la filière, le niveau et les besoins pédagogiques réels, plutôt qu'un kit médical générique.
- **Garde-fou :** vérifier les exigences des établissements et la réglementation applicable avant de commercialiser des dispositifs médicaux ou articles soumis à des conditions particulières.
- **À préciser :** filières paramédicales prioritaires et composition des kits par filière.

## D-009 — Orientation technologique initiale
- **Statut :** validé le 27 décembre 2026.
- **Décision :** Cloudflare pour le déploiement applicatif et Supabase pour PostgreSQL.
- **Conséquence :** la conception détaillée suit D-010. Les services complémentaires et leurs limites doivent rester documentés ; aucun service non retenu ne doit être ajouté implicitement.

## D-010 — Architecture technique du MVP
- **Statut :** validé le 27 décembre 2026 ; à confirmer par un prototype technique avant le démarrage du développement fonctionnel.
- **Exécution et déploiement :** Cloudflare Workers avec le plugin Vite officiel Cloudflare et les ressources statiques intégrées. Ne pas démarrer un nouveau projet sur Pages.
- **Framework et langage :** React Router v8 en mode full-stack/SSR, TypeScript et Vite.
- **Accès aux données :** client officiel `@supabase/supabase-js` depuis le Worker, via l'API HTTP Supabase/PostgREST. Les opérations réalisées au nom d'un client doivent transmettre son contexte d'authentification/JWT afin que les politiques RLS s'appliquent. Ne pas utiliser une clé privilégiée pour les requêtes utilisateur ordinaires.
- **Connexion SQL directe :** non retenue pour le MVP. Cloudflare Hyperdrive avec un pilote PostgreSQL/ORM pourra être réévalué si un besoin mesuré justifie une connexion SQL directe.
- **Authentification :** Supabase Auth. Le parcours initial utilise e-mail/mot de passe, vérification d'adresse et réinitialisation du mot de passe. Les rôles applicatifs client/administrateur sont contrôlés côté serveur et en base ; masquer une interface ne constitue pas un contrôle d'accès.
- **Images et fichiers :** Supabase Storage. Bucket public réservé aux images de catalogue destinées à être publiques ; buckets privés pour les documents et fichiers internes, avec politiques d'accès. Les formats, tailles et droits d'upload seront limités.
- **Sécurité PostgreSQL :** RLS activé sur toutes les tables exposées par l'API. Politiques minimales et explicites par rôle et opération (SELECT/INSERT/UPDATE/DELETE). Les coûts d'achat, données internes et fonctions d'administration ne sont jamais accessibles publiquement. La clé publishable/anon peut être présente côté client uniquement avec des politiques RLS correctes ; toute clé secrète/service-role reste exclusivement côté serveur et en secret Cloudflare.
- **Migrations :** schéma et migrations SQL versionnés dans GitHub ; changements reproductibles entre développement, préproduction et production. Pas de modification de schéma uniquement manuelle dans le dashboard.
- **Sauvegardes :** sauvegardes PostgreSQL natives Supabase selon le plan souscrit, complétées par des exports logiques réguliers hors du projet vers un stockage indépendant (Cloudflare R2 ou équivalent). Les objets Storage nécessitent une stratégie distincte de copie/sauvegarde : les sauvegardes PostgreSQL ne contiennent pas les fichiers. Documenter la rétention, les accès et tester périodiquement la restauration.
- **Environnements :** projets/configurations distincts pour développement, préproduction et production ; secrets séparés, jamais commités dans Git.
- **Critère de passage au développement :** réaliser un prototype technique vérifiant le déploiement Workers, SSR, session Supabase Auth, requête utilisateur protégée par RLS, upload contrôlé vers Storage, migrations et procédure de sauvegarde/restauration.
- **Références techniques officielles consultées le 27 décembre 2026 :** guide Cloudflare React Router ; guide Cloudflare Supabase ; documentation Supabase sur les sauvegardes.

## D-011 — Conception des environnements et workflows opérationnels
- **Statut :** orientation validée le 27 décembre 2026 ; détails fonctionnels à concevoir et à valider avant développement.
- **Décision :** OPTA doit prévoir des espaces fonctionnels adaptés aux clients et aux équipes internes, couvrant l'administration, la publication des produits, le contrôle qualité, la modération, les signalements, les opérations de stock/commandes et la livraison.
- **Principe d'architecture UX :** ces espaces peuvent être regroupés dans une même application ; leur séparation est fonctionnelle et dépend des permissions, elle n'impose pas plusieurs applications.
- **Séparation des responsabilités :** contrôle qualité des produits et kits distinct de la modération des contenus, avis et signalements.
- **Sécurité :** permissions minimales par rôle, contrôles côté serveur et en base, journalisation des actions sensibles. Une candidature de livreur ne confère aucun accès opérationnel avant validation.
- **Protection des avis :** un avis négatif ne peut pas être supprimé au seul motif qu'il critique OPTA ; toute modération doit reposer sur un motif objectif et traçable.
- **Signalements :** chaque dossier doit disposer d'un identifiant, d'une catégorie, d'une priorité, d'un statut, d'un responsable et d'un historique.
- **Livreurs — point non tranché :** le recours à des livreurs recrutés par OPTA, à des indépendants partenaires ou aux deux modèles reste à décider. Aucun choix contractuel ou de rémunération n'est présumé.
- **Conséquence feuille de route :** les cartographies, workflows, matrices de permissions, inventaires d'écrans, maquettes et critères d'acceptation constituent une phase obligatoire avant le développement des interfaces.

## D-012 — Hébergement gratuit et stabilité des adresses
- **Statut :** validé le 27 décembre 2026.
- **Décision :** conserver les services gratuits tant qu'ils suffisent au stade actuel, surveiller les quotas et coûts éventuels, et ne pas souscrire à une offre payante sans validation explicite.
- **Adresse publique :** conserver `https://opta.carabin.workers.dev` sans changement.
- **Isolation des projets :** ne pas modifier le sous-domaine global du compte Cloudflare, car cela pourrait changer les adresses d'autres Workers, notamment Optimus. Aucun changement ne doit être apporté au Worker Optimus ni à ses ressources.
- **Conséquence :** privilégier les solutions gratuites compatibles avec les limites réelles des offres ; signaler avant toute action susceptible d'entraîner un coût ou un effet transversal.
## D-013 — Stratégie de session Supabase dans l'application SSR
- **Statut :** orientation retenue le 27 décembre 2026 ; validation technique Worker encore requise.
- **Contexte :** l'application React Router utilise le rendu serveur et doit partager une session entre navigateur et serveur.
- **Décision :** pour une session Supabase portée par des cookies, utiliser `@supabase/ssr` avec un client serveur créé par requête et un adaptateur explicite `getAll`/`setAll` vers les cookies de la requête/réponse. Ce package s'appuie sur `@supabase/supabase-js` et gère le flux PKCE ainsi que le renouvellement des tokens.
- **Distinction :** `@supabase/server` est destiné aux endpoints backend dont l'identité arrive dans l'en-tête Authorization sous forme de Bearer JWT ; il fournit un client limité au demandeur et respectant RLS. Ce n'est pas un substitut direct à la gestion de session cookie SSR.
- **Sécurité :** utiliser la clé publishable côté client et serveur pour les opérations ordinaires soumises à RLS ; aucune clé secrète/service-role dans le navigateur. Toute opération privilégiée doit être isolée côté serveur, contrôlée et journalisée.
- **Validation obligatoire :** tester la persistance de session, la rotation du refresh token, les en-têtes `Set-Cookie`, la validation d'identité et l'application des politiques RLS dans le runtime Cloudflare Workers avant d'activer l'authentification.
- **Référence officielle consultée le 27 décembre 2026 :** guide Supabase « Which package to use » et documentation SSR/Advanced guide.

## D-014 — Privilèges SQL du catalogue public
- **Statut :** appliqué et vérifié le 27 décembre 2026.
- **Constat :** RLS ne remplace pas les privilèges SQL. Les rôles `anon` et `authenticated` disposaient initialement de privilèges de table trop larges, notamment `TRUNCATE` et `TRIGGER`, qui ne sont pas filtrés par RLS.
- **Décision :** retirer tous les privilèges de table aux rôles `PUBLIC`, `anon` et `authenticated`, puis accorder uniquement les privilèges de lecture nécessaires.
- **Lecture publique :** privilèges SELECT au niveau des colonnes du catalogue uniquement. Les colonnes internes comme `stock_quantity`, les statuts techniques et les horodatages internes ne sont pas exposés, à l'exception des colonnes nécessaires à l'évaluation des politiques RLS.
- **RLS :** les politiques existantes restent actives et limitent les lignes aux catégories actives et aux produits publiés.
- **Vérification :** aucun privilège de table ne subsiste pour `anon` et `authenticated` sur ces deux tables ; les colonnes publiques utiles sont accessibles ; `stock_quantity` ne l'est plus.
- **Historique des migrations :** les noms des fichiers SQL versionnés doivent correspondre aux versions réellement présentes dans `supabase_migrations.schema_migrations`. Le fichier initial a été réaligné sur la version Supabase `20261227115121`.
- **Conséquence applicative :** les requêtes catalogue doivent sélectionner explicitement les colonnes publiques ; ne pas utiliser `select('*')`.

## D-015 — Pilote hybride vendeur, qualité, paiement et livraison
- **Statut :** validé pour le modèle de pilote le 27 décembre 2026.
- **Décision vendeur :** la plateforme peut recevoir des vendeurs tiers, mais chaque vente reste soumise au modèle hybride suivant : le vendeur fournit les produits, OPTA vérifie les fiches et les produits avant publication, et les opérations peuvent évoluer vers une participation directe ou une remise du stock.
- **Contrôle qualité :** aucune fiche soumise ou modification sensible ne peut être publiée sans une vérification OPTA documentée.
- **Zone pilote :** Antananarivo uniquement.
- **Livreurs :** recrutés ou activés par OPTA pour le pilote ; une candidature ne donne aucun accès aux missions.
- **Paiement :** paiement à la livraison comme premier mode opérationnel.
- **Remboursement :** les demandes de remboursement sont encadrées par un dossier, un montant, une raison, une décision et une trace d'exécution.
- **Garde-fou :** une candidature vendeur ou livreur ne garantit ni l'acceptation, ni la vente, ni une mission.
