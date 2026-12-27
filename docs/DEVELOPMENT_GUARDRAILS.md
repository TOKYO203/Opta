# OPTA — Garde-fous de développement et objectif de lancement

Date : 27 décembre 2026

## Principe directeur

**OPTA doit être une plateforme complète, testée et prête à accueillir son premier produit avant la publication de ce produit.**

Le développement ne doit pas être artificiellement limité à une vitrine ou à un catalogue statique. Les agents sont autorisés à construire les fonctionnalités nécessaires au lancement : comptes, authentification, panier, checkout, commandes, administration, gestion des vendeurs, logistique et intégrations de paiement/livraison lorsque les prérequis externes existent.

La priorité est la qualité et la préparation du produit, pas la publication prématurée d'un premier article.

## 1. Autonomie de développement — AUTORISÉE

Tout agent travaillant sur OPTA peut, sans demander une autorisation à chaque étape :

- inspecter le dépôt et l'infrastructure OPTA en lecture seule ;
- créer des branches de travail et des commits ;
- modifier le front-end, le backend, les migrations et les tests dans des branches ;
- construire les pages, API, fonctions serveur, modèles de données et intégrations nécessaires ;
- ajouter et maintenir la documentation, les tests de non-régression et les workflows CI ;
- ouvrir et mettre à jour des pull requests ;
- corriger les défauts détectés par les tests et la revue de code ;
- lancer les validations locales et CI ;
- fusionner une PR vers `main` lorsque les conditions de fusion ci-dessous sont satisfaites ;
- déclencher un déploiement manuel du Worker OPTA après fusion et contrôles réussis ;
- effectuer des tests synthétiques de production en lecture seule.

L'agent doit agir concrètement et ne pas s'arrêter à la rédaction d'un plan. Il doit néanmoins respecter les critères de qualité, les périmètres et les protections ci-dessous.

## 2. Fusion vers main — AUTORISÉE SOUS CONDITIONS

La fusion d'une PR OPTA vers `main` est autorisée sans approbation ponctuelle si :

1. la PR cible bien le dépôt `TOKYO203/Opta` et ne modifie que le périmètre OPTA autorisé ;
2. les workflows CI obligatoires sont verts ;
3. les tests pertinents, y compris les tests de non-régression, ont été exécutés ;
4. le diff a été inspecté et ne contient ni secret, ni donnée personnelle réelle, ni changement hors périmètre ;
5. les migrations SQL ont été testées sur une base locale ou de test lorsqu'elles sont concernées ;
6. la documentation et les notes de lancement sont actualisées ;
7. aucun défaut critique ou vulnérabilité bloquante connue ne subsiste.

Si une condition échoue ou si le résultat n'est pas vérifiable, ne pas fusionner. Corriger, relancer les contrôles et documenter le blocage.

La fusion n'autorise pas automatiquement une migration de base de données en production.

## 3. Déploiement front-end OPTA — AUTORISÉ SOUS CONDITIONS

Après fusion vers `main`, un agent peut déclencher le workflow manuel de déploiement du Worker OPTA si :

- la CI de la version fusionnée est verte ;
- le build et le dry-run Cloudflare réussissent ;
- le workflow cible explicitement le Worker `opta` ;
- le déploiement conserve l'URL publique `https://opta.carabin.workers.dev` ;
- les smoke tests post-déploiement sont exécutés ;
- en cas d'échec, l'agent stoppe les changements, documente l'incident et prépare un rollback ou une correction contrôlée.

Les tests de production doivent privilégier les requêtes GET et les parcours non destructifs. Ne pas créer de fausses commandes, paiements, candidatures ou données commerciales en production. Les tests transactionnels doivent utiliser un environnement de test ou des comptes/données de test explicitement prévus.

Un déploiement front-end ne donne pas l'autorisation de modifier le schéma ou les données Supabase de production.

## 4. Actions qui restent protégées

Une autorisation explicite distincte est toujours nécessaire avant :

- appliquer une migration SQL sur Supabase de production ;
- modifier, supprimer ou réinitialiser des données de production ;
- configurer, remplacer ou afficher des secrets et clés ;
- activer un service payant, dépasser les offres gratuites ou engager une dépense ;
- acheter un domaine ou modifier le DNS global ;
- modifier le Worker Cloudflare `optimus` ou le projet Supabase `optimus` ;
- changer l'URL publique ou le sous-domaine global `carabin` ;
- activer un fournisseur réel de paiement ou de livraison impliquant contrat, frais, compte marchand ou engagement externe ;
- lancer une campagne commerciale ou publier le premier produit.

Les agents peuvent préparer le code, les adaptateurs, les environnements sandbox et les procédures de ces fonctions sans activer les services externes ni exposer de secrets.

## 5. Objectif « plateforme prête avant le premier produit »

Le premier produit ne doit pas servir de test grandeur nature du système. Avant sa publication commerciale, OPTA doit disposer au minimum de :

### Socle technique
- architecture front-end et backend cohérente ;
- authentification et gestion des sessions ;
- RBAC et autorisations côté serveur ;
- API serveur sécurisées ;
- RLS et migrations auditées ;
- validation des entrées, protections anti-abus et journalisation ;
- gestion des erreurs, sauvegarde et observabilité ;
- tests automatisés et non-régression.

### Parcours client
- catalogue réel ;
- page détail produit ;
- recherche, filtres et tri ;
- panier persistant ou comportement de panier clairement défini ;
- checkout avec collecte et validation des informations nécessaires ;
- confirmation de commande ;
- consultation et suivi du statut de commande ;
- gestion des erreurs réseau et reprise.

### Opérations internes
- administration ;
- gestion des vendeurs et candidatures ;
- création, modification et validation des produits ;
- contrôle qualité avant publication ;
- gestion des stocks ;
- gestion des commandes et annulations ;
- préparation et suivi des livraisons ;
- support et audit des actions sensibles.

### Paiement et livraison
- définir les modes de paiement et de livraison réellement disponibles ;
- développer et tester les intégrations en sandbox ;
- vérifier les callbacks, signatures, idempotence, statuts et rapprochements ;
- ne passer en réel qu'après validation des comptes fournisseurs, contrats, secrets et tests de bout en bout.

Si un mode de paiement ou de livraison n'est pas disponible, ne pas simuler son fonctionnement en production : afficher uniquement les options effectivement opérationnelles.

### Qualité de lancement
- tests de bout en bout des parcours principaux ;
- tests mobile et desktop ;
- tests sécurité et permissions ;
- tests de charge proportionnés au lancement ;
- revue UX, accessibilité et contenu ;
- procédure de support, surveillance et rollback ;
- revue humaine finale avant ouverture commerciale.

## 6. Fonctionnalités à développer

Les fonctionnalités suivantes ne sont plus interdites par principe. Elles entrent dans la feuille de route produit, avec activation progressive :

- comptes clients et authentification ;
- page détail produit `/catalogue/:slug`, galerie et composition du kit ;
- tri et filtres (prix, nouveauté, origine) ;
- squelettes de chargement ;
- fil d'Ariane ;
- navigation mobile sticky et recherche accessible ;
- erreurs réseau avec action « Réessayer » ;
- pagination ou défilement progressif ;
- panier, checkout, confirmation et suivi ;
- administration et espaces métier ;
- intégrations de paiement et de livraison en sandbox, puis en réel après validation des prérequis.

Les avis, notes et recommandations IA ne doivent être activés que lorsque les données et mécanismes nécessaires existent. Ne jamais fabriquer des avis, notes, statistiques ou recommandations présentés comme réels.

## 7. Vérification de production proposée

Le parcours de validation front-end après fusion est :

1. vérifier le commit exact présent sur `main` ;
2. lancer le déploiement manuel autorisé du Worker `opta` ;
3. vérifier les routes publiques, notamment `/`, `/catalogue`, `/panier`, `/checkout` et `/suivi` ;
4. tester le parcours catalogue → panier → checkout → confirmation avec un mode de test non destructif ;
5. consigner URL, statut HTTP, version Worker, résultat et éventuel Ray ID ;
6. ne jamais prétendre qu'un parcours est opérationnel si seule la réponse HTTP 200 a été vérifiée.

Les routes de panier, checkout et suivi doivent être présentes et testées, mais une page accessible ne signifie pas que la transaction complète est opérationnelle.

## 8. Périmètres et ressources protégés

- URL publique à conserver : `https://opta.carabin.workers.dev`.
- Ne pas modifier le sous-domaine global Cloudflare `carabin`.
- Ne pas toucher au Worker `optimus`.
- Ne pas toucher au projet Supabase `optimus`.
- Rester sur les offres gratuites sans accord explicite pour une dépense.
- Ne jamais exposer de secrets.
- Ne jamais inventer de données produits, prix, stock, origine, avis, paiement ou livraison.
- Le code et les tests peuvent avancer indépendamment de l'activation des services externes.

## 9. Méthode obligatoire pour chaque changement

1. Inspecter avant de modifier.
2. Identifier le défaut ou le besoin.
3. Ajouter un test de non-régression.
4. Effectuer une modification ciblée.
5. Exécuter les tests pertinents.
6. Inspecter le diff.
7. Actualiser la documentation.
8. Vérifier la CI.
9. Fusionner et déployer uniquement selon les conditions ci-dessus.
10. Rapporter les commits, fichiers, tests, résultats, limites et prochaine tâche.

## 10. Décision de lancement

Le lancement du premier produit est une étape distincte. Il nécessite une revue humaine finale et une validation explicite du propriétaire du projet. Cette validation porte sur l'ouverture commerciale et la publication du premier produit, pas sur chaque tâche de développement courante.

**Règle finale : autonomie pour construire et livrer le logiciel OPTA ; contrôles stricts pour les données de production, les secrets, les dépenses, les systèmes hors périmètre et l'ouverture commerciale.**
