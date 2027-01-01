# OPTA Delivery — guide complet de développement et de reprise par GitHub Copilot

**Version :** 1.0 — 1er janvier 2027  
**Dépôt :** TOKYO203/Opta  
**Branche :** feat/opta-delivery-experience  
**PR :** https://github.com/TOKYO203/Opta/pull/11  
**Statut :** cahier des charges et guide de reprise. Le GPS temps réel n'est pas encore implémenté ni activé en production.

## 0. Consigne de reprise

Ce document est le point d'entrée pour tout développeur ou agent IA qui reprend OPTA Delivery.

**Ne reconstruis pas le système de livraison depuis zéro.** Le dépôt possède déjà un workflow de commandes/livraisons, des RPC Supabase, un espace livreur, des écrans d'administration et des tests PGlite. Il faut auditer, préserver et compléter ce socle.

Avant toute modification :

1. Lire intégralement ce guide.
2. Lire docs/DELIVERY_OPERATIONS.md et docs/INTERFACES_AND_WORKFLOWS.md.
3. Inspecter apps/web/app/routes/courier-dashboard.tsx, apps/web/app/routes/order-tracking.tsx, apps/web/app/delivery.css, apps/web/app/lib/courier.server.ts et apps/web/app/lib/order-workflow.ts.
4. Retrouver les routes admin de commande, les types, les tests et toutes les migrations SQL de livraison réellement présentes.
5. Vérifier les routes React Router réelles, notamment /suivi, /connexion et /historique-commandes. Ne pas supposer qu'un lien existe sans vérifier.
6. Vérifier les signatures exactes des RPC et les politiques RLS dans les migrations. Ne jamais inventer une signature SQL.
7. Comparer la branche avec main, lire les derniers commits et consulter l'état GitHub Actions.
8. Respecter les conventions existantes : React Router v8, TypeScript, Vite, Cloudflare Workers, Supabase Auth/PostgreSQL/Storage.
9. Exécuter les tests ciblés puis la suite complète.

En cas de contradiction, le code et le schéma réellement présents font foi ; corriger ensuite la documentation.

### Mission immédiate

Amener OPTA Delivery à un module fiable, sécurisé, testable de bout en bout, par lots incrémentaux. Ne pas fusionner, déployer en production ou appliquer une migration Supabase hébergée sans autorisation explicite du propriétaire.

Interdictions :
- ne pas créer une deuxième application indépendante ni une deuxième base de commandes ;
- ne pas dupliquer les commandes ni inventer des statuts parallèles ;
- ne jamais afficher de coordonnées GPS fictives comme réelles ;
- ne jamais exposer de clé service_role, secret Cloudflare ou donnée personnelle dans le navigateur, les logs ou Git ;
- ne pas contourner RLS avec un accès privilégié depuis le client ;
- ne pas activer paiement, frais de livraison ou prestataire non validés ;
- ne pas promettre un GPS continu en arrière-plan avec une PWA lorsque le navigateur est fermé.

## 1. Vision produit et architecture

OPTA Delivery est un module natif de la plateforme OPTA : mêmes comptes, mêmes commandes, même projet Supabase, même back-office.

| Espace | Utilisateur | Responsabilité |
|---|---|---|
| OPTA Client | Client connecté | Consulter ses commandes, étapes et position du livreur pendant une mission active |
| OPTA Delivery | Livreur approuvé | Recevoir, accepter, récupérer, démarrer, livrer ou signaler un incident |
| OPTA Admin | Personnel autorisé | Préparer, affecter, superviser les missions et traiter les incidents |

Stack à préserver :
- React Router v8, TypeScript, Vite ;
- Cloudflare Workers ;
- Supabase Auth et PostgreSQL ;
- accès à la base via PostgREST/RPC et RLS ;
- Supabase Realtime à intégrer pour la position ;
- Leaflet + OpenStreetMap à évaluer pour la carte, en vérifiant les dépendances et conditions d'utilisation.

Principes UX :
- interface professionnelle, sobre, mobile-first et cohérente avec OPTA ;
- une action principale claire par écran ;
- français compréhensible, pas de jargon technique pour les clients ;
- cartes plutôt que tableaux denses sur mobile ;
- états chargement, vide, erreur, hors-ligne, permission refusée et succès ;
- horodatage de la dernière position toujours visible ;
- si la position est périmée ou indisponible, le dire explicitement ;
- pas de carte décorative ou de fausse animation présentée comme GPS réel.

## 2. Socle métier déjà documenté

Fichiers déjà repérés :
- apps/web/app/routes/courier-dashboard.tsx : espace livreur ;
- apps/web/app/routes/order-tracking.tsx : écran d'entrée du suivi client ;
- apps/web/app/delivery.css : styles Delivery ;
- apps/web/app/lib/courier.server.ts : authentification, contexte livreur, RPC et types ;
- apps/web/app/lib/order-workflow.ts : transitions ;
- docs/DELIVERY_OPERATIONS.md : règles métier existantes ;
- docs/INTERFACES_AND_WORKFLOWS.md : rôles et parcours.

Les routes d'administration, tests et migrations doivent être retrouvés sur la branche courante avant toute intervention.

RPC livreur observées dans le code :
- courier_list_missions ;
- courier_update_profile ;
- courier_update_mission_status.

Relire les migrations pour confirmer les signatures et droits exacts.

Statuts de commande déjà documentés :
draft, confirmed, prepared, assigned, out_for_delivery, delivered, cancelled, refunded.

Statuts de mission :
unassigned, assigned, accepted, picked_up, in_transit, delivered, failed, cancelled.

Transitions livreur :
- assigned vers accepted ou failed ;
- accepted vers picked_up ou failed ;
- picked_up vers in_transit ou failed ;
- in_transit vers delivered ou failed.

Ne pas créer un statut « GPS actif » dans le workflow métier. Le partage GPS est un état technique conditionné par la mission et son cycle de vie.

## 3. Parcours de livraison

### Avant départ
1. Le client passe commande avec le parcours existant.
2. L'équipe confirme et prépare la commande.
3. Un administrateur habilité attribue la mission à un livreur approuvé et actif.
4. Le livreur voit la mission dans son espace et l'accepte ou signale un problème.

### Prise en charge et départ
1. Le livreur confirme la récupération : picked_up.
2. Lorsqu'il démarre réellement le trajet, il passe la mission à in_transit.
3. L'interface explique le partage de position et demande l'autorisation GPS.
4. Le suivi n'est actif que pour cette mission et pendant un état autorisé.
5. Si le GPS est refusé ou indisponible, le livreur peut continuer les étapes manuelles. Le client voit « Position indisponible » ; le statut métier reste fiable.

### Fin ou incident
- À delivered, failed ou cancelled, arrêter la collecte et le partage.
- La dernière position doit devenir inaccessible au client après clôture, sauf nouvelle décision produit documentée et limitée dans le temps.
- Un échec ne doit pas annuler automatiquement la commande ; respecter le workflow admin existant.
- Les transitions restent historisées par le système actuel.

## 4. Spécification P0 — suivi GPS client en direct

### Fonction attendue

Dans le détail de sa commande, le client voit un bouton « Suivre ma livraison en direct » uniquement lorsque sa mission est in_transit.

L'écran de suivi montre :
- une carte avec la dernière position réellement reçue ;
- la destination uniquement si ses coordonnées sont fiables et disponibles ;
- l'heure de dernière actualisation ;
- un état de fraîcheur : récente, retardée ou indisponible ;
- les étapes de commande et de livraison ;
- un message clair si le GPS est refusé, désactivé, hors réseau ou trop ancien.

Ne pas géocoder ou transmettre une adresse personnelle à un fournisseur externe sans décision produit, information utilisateur et analyse de confidentialité.

### Cycle de collecte

- Aucune collecte pendant candidature, affectation, acceptation ou simple récupération.
- Début uniquement après confirmation serveur du passage à in_transit.
- Informer le livreur avant de demander l'autorisation système.
- Utiliser navigator.geolocation.watchPosition dans le navigateur si supporté.
- Fréquence adaptative à tester, par exemple toutes les 5 à 15 secondes en mouvement ; ce réglage est une hypothèse de prototype et doit être mesuré.
- Arrêter le watcher à delivered, failed, cancelled, déconnexion, changement de mission, permission révoquée ou démontage du composant.
- Le serveur doit refuser les écritures si la mission n'est plus in_transit. Le contrôle côté navigateur ne suffit pas.
- En cas de perte réseau, afficher hors ligne et ne pas prétendre que la position est transmise.
- Éviter une file locale persistante de coordonnées et ne pas rejouer des positions anciennes plusieurs heures plus tard.

### Modèle de données à concevoir après audit

Avant la migration, inspecter les tables réelles des commandes, missions, profils, rôles, fonctions et politiques RLS. Réutiliser la clé de mission existante.

Modèle recommandé : une seule dernière position par mission active, dans une table dédiée ou un modèle équivalent justifié par le schéma actuel. Champs proposés :
- mission_id : clé étrangère unique vers la mission ;
- latitude et longitude : numériques avec contraintes de plage ;
- accuracy_m : précision en mètres ;
- heading_deg et speed_mps : facultatifs, uniquement si utiles ;
- recorded_at : horodatage UTC de la position ;
- updated_at : horodatage de réception serveur.

Ne pas enregistrer un historique détaillé de tous les déplacements pour le MVP. La dernière position suffit au besoin initial et réduit les données personnelles conservées. Toute conservation historique future nécessite une justification, une durée et une décision séparées.

### Sécurité obligatoire en base

**Écriture :**
- authentification requise ;
- utilisateur lié au livreur propriétaire de la mission ;
- mission strictement in_transit ;
- coordonnées et précision validées ;
- écriture par RPC sécurisée ou mécanisme équivalent qui vérifie explicitement auth.uid() ;
- interdire de choisir arbitrairement le propriétaire ou une autre mission.

**Lecture client :**
- client authentifié ;
- commande associée à la mission appartient à auth.uid(), selon le vrai champ de propriété des commandes ;
- mission encore in_transit ;
- aucune lecture possible par simple connaissance d'un UUID ou d'une référence.

**Lecture livreur :** uniquement sa mission active et les données nécessaires.

**Lecture admin :** uniquement les rôles et permissions opérationnels existants.

**Accès anon/public :** aucun accès direct à la table de position.

Ajouter des tests négatifs prouvant qu'un autre client, un autre livreur et un visiteur anonyme ne peuvent ni lire ni écrire ces positions.

### Supabase Realtime

- Vérifier la configuration et les capacités RLS du projet Supabase.
- Ne pas supposer qu'un abonnement Realtime rend les lignes privées automatiquement.
- Choisir un canal privé ou Postgres Changes avec un modèle d'autorisation compatible avec la configuration.
- Le client ne s'abonne qu'à la mission qui lui appartient et qui est active.
- Se désabonner à la clôture, à la déconnexion ou à la sortie de l'écran.
- Charger la position initiale via une lecture sécurisée et prévoir un rafraîchissement de secours.
- Aucun token privilégié dans le navigateur.

### Confidentialité

- Partage uniquement pendant une mission active, avec information et consentement du livreur.
- Accès limité au strict besoin opérationnel.
- Ne pas inclure les coordonnées dans les logs, analytics ou messages d'erreur.
- Pas de table publique ni de lien de suivi anonyme.
- Nettoyer ou rendre inaccessible la position à la clôture.
- Documenter les durées de conservation, l'information des personnes et la procédure d'incident.
- Une permission GPS refusée ne doit pas bloquer la clôture manuelle de la mission.

### Limite PWA

Android peut suspendre une PWA lorsque le navigateur passe en arrière-plan, que l'écran est verrouillé ou que l'économie de batterie est active. Tester sur de vrais appareils. Si le suivi écran verrouillé devient indispensable, évaluer une application native ou un service de localisation en arrière-plan dans un lot distinct. Ne pas promettre une continuité non garantie.

## 5. P1 et P2

P1 après la sécurité et le GPS :
- notifications de commande récupérée, départ, livreur proche, livraison terminée et incident ;
- ETA indicative, jamais garantie ;
- contact livreur selon règles de confidentialité ;
- preuve de livraison (photo, code OTP ou signature), stockage privé et durée de conservation ;
- notifications in-app d'abord ; push, email ou SMS uniquement après validation du fournisseur, du coût et du consentement.

P2 :
- historique des livraisons côté client ;
- rapports de performance admin ;
- optimisation de tournées si le volume le justifie.

Aucun fournisseur payant ne doit être activé sans accord.

## 6. Écrans attendus

### Client
- Suivi par étapes toujours disponible même sans GPS.
- CTA « Suivre ma livraison en direct » uniquement pour une mission in_transit.
- Carte responsive et commandes accessibles.
- Mention « Dernière position reçue à HH:mm ».
- États : préparation, livreur en route, position récente, retardée, GPS désactivé, terminée, incident.
- Ne pas exposer inutilement téléphone ou données du livreur.

### Livreur
- Résumé des missions et historique.
- Action principale selon le statut.
- État « Partage de position actif » seulement si une position est réellement transmise.
- Dernière synchronisation, précision, réseau et erreurs.
- Actions de statut, incident et contact selon les droits.
- Fin de mission arrête immédiatement le partage.
- Profil et historique existants conservés.

### Administration
- File de commandes à affecter.
- Missions en cours et fraîcheur GPS.
- Vue carte des seules missions actives, avec permission dédiée.
- Alertes de position ancienne ou incident ; une position ancienne ne prouve pas à elle seule un incident.
- Historique et actions conformes aux RPC et permissions existantes.
- Aucune position des livreurs hors mission.

## 7. Plan de développement obligatoire

### Lot 0 — stabiliser PR #11
1. Vérifier les changements et la route réelle de /suivi.
2. Vérifier les classes CSS et composants partagés.
3. Vérifier que les liens connexion et historique pointent vers des routes existantes.
4. Lancer typecheck, tests, build, dry-run Wrangler et smoke SSR.
5. Corriger les régressions et ajouter les tests manquants.
6. Ne pas fusionner ni déployer sans autorisation.

Livrable : PR #11 validée techniquement et rapport de tests.

### Lot 1 — audit SQL et conception GPS
1. Identifier tables exactes des missions, commandes, profils et rôles.
2. Lire toutes les migrations livraison.
3. Identifier la relation commande-client et la relation mission-livreur.
4. Examiner les politiques RLS, RPC et publication Realtime.
5. Rédiger le schéma SQL et le diagramme d'autorisation proposés.
6. Écrire les tests de sécurité prévus avant d'appliquer une migration.
7. Documenter rétention et stratégie Realtime.

Livrable : plan SQL vérifiable, sans migration de production.

### Lot 2 — base et sécurité
1. Ajouter une migration versionnée pour la dernière position.
2. Ajouter contraintes de latitude, longitude et précision.
3. Ajouter RPC d'écriture vérifiant auth.uid(), le livreur propriétaire et in_transit.
4. Ajouter RPC de lecture vérifiant le client propriétaire et la mission active.
5. Ajouter RLS deny-by-default, aucun accès anon.
6. Limiter les accès admin aux permissions nécessaires.
7. Rendre la position inaccessible à la clôture.
8. Configurer Realtime avec contrôle d'accès.
9. Ajouter tests SQL/PGlite positifs et négatifs.

Livrable : migration, RPC, politiques et tests locaux. Ne pas appliquer en production.

### Lot 3 — capture GPS livreur
1. Créer un hook/composant isolé et typé.
2. Démarrer uniquement après confirmation serveur de in_transit.
3. Expliquer le partage et demander permission.
4. Filtrer points impossibles et limiter la fréquence.
5. Transmettre via RPC sécurisée.
6. Afficher précision, dernière synchronisation, réseau et erreurs.
7. Arrêter à la clôture, déconnexion, changement de mission ou permission révoquée.
8. Prévoir fallback manuel.
9. Tester erreurs GPS, réseau intermittent et démontage.

Livrable : position réelle envoyée uniquement pendant une mission active.

### Lot 4 — carte client
1. Intégrer Leaflet/OSM après vérification des dépendances et conditions d'utilisation.
2. Charger la position initiale par RPC sécurisée.
3. S'abonner au flux Realtime autorisé.
4. Mettre à jour le marqueur sans recharger toute la page.
5. Afficher horodatage, fraîcheur et erreurs.
6. Vérifier propriété de commande et statut in_transit.
7. Se désabonner et refuser les lectures après clôture.
8. Garder un fallback par étapes si carte ou réseau indisponible.

Livrable : le client suit réellement sa commande sans accès croisé.

### Lot 5 — supervision admin
1. Ajouter vue des missions actives et fraîcheur GPS.
2. Alerter sur une position périmée sans créer de faux incident.
3. Ajouter outils de résolution selon workflow existant.
4. Ne jamais journaliser les coordonnées sans nécessité.
5. Documenter le support opérationnel.

Livrable : supervision des livraisons.

### Lot 6 — notifications et ETA
1. Utiliser les transitions métier existantes comme source d'événements.
2. Dédupliquer les notifications.
3. Ajouter notifications in-app.
4. Évaluer ensuite push/email/SMS selon coût et consentement.
5. ETA indicative calculée par un service cartographique choisi ; ne pas estimer à vol d'oiseau.

Livrable : communication client fiable.

### Lot 7 — QA et lancement pilote
1. Tests unitaires et intégration.
2. Tests RLS négatifs.
3. Tests E2E client → admin → livreur → client.
4. Tests Android réel : application ouverte, arrière-plan, écran verrouillé, économie batterie, GPS désactivé, réseau faible.
5. Tests responsive 360 px, tablette et desktop.
6. Vérification accessibilité, contraste et clavier.
7. Vérification secrets, CSP, logs, quotas et coûts.
8. Migration en environnement de test.
9. Autorisation explicite avant migration hébergée et déploiement.
10. Préparer rollback et support.

Livrable : rapport Go/No-Go.

## 8. Critères d'acceptation

### Sécurité
- [ ] Anonyme ne peut pas lire une position.
- [ ] Client A ne peut pas lire la position du client B.
- [ ] Livreur A ne peut pas lire ou écrire la mission du livreur B.
- [ ] Livreur ne peut pas écrire si mission hors in_transit.
- [ ] Client ne peut plus lire après clôture.
- [ ] Impossible de changer mission_id ou propriétaire par requête forgée.
- [ ] Aucun secret privilégié dans bundle client, logs ou Git.
- [ ] Chaque RPC revalide les droits en base.

### Fonctionnel
- [ ] Workflow existant d'affectation et de statuts non régressé.
- [ ] Position horodatée côté serveur.
- [ ] Carte reflète une position réellement reçue.
- [ ] Fraîcheur visible.
- [ ] Permission refusée et GPS indisponible gérés.
- [ ] Collecte arrêtée à livraison, échec et annulation.
- [ ] Suivi par étapes disponible sans GPS.
- [ ] Realtime se désabonne correctement ; fallback sécurisé.

### Qualité
- [ ] npm run check passe.
- [ ] Tests existants non régressés.
- [ ] Tests SQL/PGlite des RPC et politiques.
- [ ] Build Cloudflare et dry-run réussis.
- [ ] Smoke SSR des routes publiques et protégées.
- [ ] Aucun overflow horizontal à 360 px.
- [ ] États chargement/erreur accessibles.
- [ ] Documentation reflète précisément ce qui est livré et ce qui ne l'est pas.

## 9. Hors périmètre sans décision du propriétaire

- paiement en ligne, portefeuille ou remboursement automatisé ;
- frais de livraison ou tarification inventés ;
- prestataire transporteur externe ;
- suivi GPS hors mission ou partage public anonyme ;
- historique permanent des trajets ;
- application native Android/iOS ;
- optimisation automatique des tournées ;
- ETA garantie ;
- commission ou modèle financier non validé.

## 10. Environnements et règles de déploiement

- Dépôt cible : TOKYO203/Opta uniquement.
- Ne pas toucher au projet séparé « universités » ni au projet Optimus médical.
- Cloudflare Workers reste l'hébergement ; ne pas introduire Vercel.
- Conserver les domaines et sous-domaines existants.
- Prioriser les services gratuits ou déjà disponibles.
- Versionner et relire toutes les migrations.
- Ne jamais appliquer une migration hébergée ou déployer en production sans autorisation explicite.
- Ne jamais demander de coller un token ou secret dans le chat.
- Valider sur un environnement de test avant la production.

## 11. Rapport obligatoire à chaque lot

Copilot doit mettre à jour ce guide ou docs/DELIVERY_OPERATIONS.md et rendre un compte rendu avec :
1. Terminé : fichiers et fonctionnalités réels.
2. Tests : commandes et résultats exacts.
3. Sécurité : politiques et tests négatifs vérifiés.
4. Non terminé : limites restantes.
5. Prochaine action : lot suivant et dépendances.
6. Production : préciser si migration ou déploiement a été effectué (par défaut : non).

Une compilation réussie ne suffit pas à déclarer le GPS terminé. Il faut tests d'accès, tests sur appareil réel et validation de bout en bout.

## 12. Prompt prêt à copier dans GitHub Copilot

Tu reprends le développement d'OPTA Delivery dans le dépôt TOKYO203/Opta. Lis intégralement docs/OPTA_DELIVERY_DEVELOPER_GUIDE.md, docs/DELIVERY_OPERATIONS.md et docs/INTERFACES_AND_WORKFLOWS.md.

Commence par auditer la PR #11 et le code réel : routes, composants, styles, RPC, migrations, RLS, tests et CI. Ne reconstruis pas les fonctionnalités déjà présentes. Vérifie chaque route et signature dans le dépôt avant de les utiliser.

Ton objectif est de livrer progressivement un système intégré à OPTA : suivi client par étapes et carte GPS pendant une mission active, espace livreur mobile avec partage GPS consenti, espace admin de supervision et gestion des incidents. Utilise la stack existante React Router v8, TypeScript, Cloudflare Workers et Supabase.

Respecte strictement la sécurité : un livreur ne peut écrire que la position de sa propre mission en in_transit ; un client ne peut lire que sa propre commande pendant la mission active ; aucun accès anon ; arrêt et invalidation à la clôture ; aucun secret privilégié dans le navigateur ; aucune position fictive.

Travaille dans l'ordre des lots du guide. Pour chaque lot, implémente, teste, documente et rapporte les résultats exacts. Commence par le Lot 0 : vérifie et corrige la PR #11, lance tests et CI, confirme routes et liens. Puis réalise l'audit SQL du Lot 1 avant toute migration GPS.

Ne fusionne pas, ne déploie pas, n'applique pas de migration sur Supabase hébergé, n'active aucun paiement et n'ajoute aucun service payant sans autorisation explicite. Si une information manque, inspecte le code et les migrations, ne devine pas. À la fin, indique fichiers modifiés, tests passés/échoués, limites et prochaine étape. Mets à jour la documentation.

## 13. État de référence au 1er janvier 2027

- PR #11 ouverte et non fusionnée au moment de la rédaction.
- Branche feat/opta-delivery-experience : six commits au moment de la création de la PR.
- Fichiers de la PR : apps/web/app/delivery.css, apps/web/app/routes/courier-dashboard.tsx, apps/web/app/routes/order-tracking.tsx et docs/DELIVERY_OPERATIONS.md.
- Aucun GPS temps réel implémenté dans ce lot.
- Aucun changement Supabase hébergé ou déploiement production effectué.
- Résultat CI à vérifier dans GitHub Actions ; ne pas considérer la validation acquise sans run vert.

Ce guide doit être maintenu à jour au fil du développement.

## 14. Reprise Lot 0 — 1er janvier 2027

### Vérifié

- Branche locale : `feat/opta-delivery-experience`, suivie sur `origin/feat/opta-delivery-experience`.
- PR #11 : ouverte, non fusionnée, ouverte pour révision. La vérification GitHub Actions disponible sur le head initial échoue sur l’étape `npm audit --audit-level=high` avec cinq vulnérabilités high dans les dépendances Cloudflare/React Router/WebSocket. Cette analyse ne fait pas partie de `npm run check` et aucune mise à niveau forcée ou rupture de dépendances n’a été appliquée.
- Routes vérifiées : `/suivi`, `/connexion` et `/historique-commandes` existent et sont enregistrées dans `routes.ts`.
- Liens vérifiés : `/suivi` pointe vers la connexion et l’historique client existants.
- Régression corrigée : la page `/suivi` conserve sa nouvelle classe `delivery-customer-page` tout en conservant la classe historique `order-tracking`, utilisée par les tests partagés.
- Test partagé corrigé : `apps/web/tests/final-polish.test.ts` accepte maintenant les deux classes du suivi client.
- Correctif enregistré au commit `d4212bf656a4f53c94b8a48c2f0cd5d59d05af0a`.
- Run GitHub Actions exact du nouveau head : `53117788756`, conclusion `action_required`, aucun job lancé; aucune preuve verte distante n’est donc disponible pour ce head.

### Tests locaux

- `npm test` : 94 tests exécutés, 94 réussites.
- `npm run typecheck` : réussie.
- `npm run build` : réussie.
- `wrangler deploy --dry-run` : réussie.
- `npm run check` : réussie dans son ensemble.

### Production et données

- Aucun changement Supabase hébergé.
- Aucune migration appliquée.
- Aucune donnée mutée ou importée.
- Aucun secret créé ou modifié.
- Aucun déploiement Cloudflare effectué.
- Aucun fournisseur de paiement ou de livraison ajouté.

### Non terminé

- Obtenir un run GitHub Actions vert sur le head corrigé exact.
- Corriger ou accepter formellement les cinq vulnérabilités npm déclarées par l’audit CI.
- Commencer Lot 1 uniquement après validation exacte du head.
- GPS, Realtime, migration position et RPC restent non implémentés.

## 15. Lots 1 à 5 — implémentation locale du suivi GPS

### État vérifié

- Lot 1 — audit SQL terminé : la propriété client est `orders.user_id`, la mission référence `courier_application_id`, les statuts sont verrouillés par les RPC existantes et les tables restent protégées par RLS.
- Lot 2 — migration locale ajoutée : `20270101093000_delivery_live_positions.sql`.
- Table `delivery_positions` : dernière position seulement, contraintes de latitude/longitude/précision, sans historique permanent.
- RPC livreur : `courier_update_mission_position` exige un courier approuvé, propriétaire de la mission, strictement `in_transit`.
- RPC client : `customer_get_mission_position` et `customer_get_order_position` exigent authentification et propriété de la commande.
- RPC admin : `admin_list_active_mission_positions` exige `orders.read`.
- Toutes les positions sont supprimées à `delivered`, `failed` ou `cancelled`.
- Aucun accès direct anon/authenticated, aucune clé service_role, aucune position dans les journaux applicatifs.
- La publication Supabase Realtime est ajoutée lorsqu’elle existe dans l’environnement hébergé. Le client utilise actuellement un rafraîchissement sécurisé toutes les 10 secondes comme mécanisme de repli; l’abonnement Realtime privé reste à valider sur le projet hébergé.

### Livreur

- Le partage GPS apparaît uniquement sur une mission `in_transit`.
- L’autorisation système est expliquée et déclenchée explicitement par le livreur.
- Le navigateur utilise `watchPosition`, limite les transmissions à cinq secondes et les arrête au démontage ou à la sortie de `in_transit`.
- Les positions transitent par une action React Router et une RPC serveur, sans exposer le token Supabase au navigateur.

### Client

- Le suivi est disponible dans le détail de commande pour une commande `out_for_delivery`.
- Une carte Leaflet/OpenStreetMap affiche seulement la dernière position autorisée.
- La page affiche fraîche, retardée ou indisponible et la précision estimée.
- Aucun lien, UUID ou téléphone ne constitue une autorisation de lecture.

### Administration

- Le détail de commande affiche l’heure de dernière position et la précision pour une mission active.
- Les coordonnées ne sont pas affichées ni journalisées dans le back-office.
- Une position ancienne n’est pas présentée comme un incident automatique.

### Production

- Migration ajoutée mais non appliquée.
- Aucun déploiement, secret, donnée, paiement, tarif, prestataire ou application native activé.

### Validation finale des lots 1 à 5

- `npm run check` réussi : 95 tests, typecheck, build et dry-run Wrangler.
- Revue de code : deux corrections appliquées après constat.
- Les positions plus anciennes ne peuvent pas écraser une position plus récente.
- La carte Leaflet est supprimée et recréée proprement après une indisponibilité temporaire.
- Aucun secret privilégié ni donnée GPS n’a été ajoutée aux fichiers ou journaux du dépôt.
- Head final implémenté : `8711efdc19ed671d7189139789433fb2ea8a8adf`.
- Run GitHub Actions exact du head final : `53120448430`, conclusion `action_required`, aucun job lancé; la CI distante reste à obtenir avec l’approbation appropriée.

## 16. Finalisation autorisée — 1er janvier 2027

- PR #11 fusionnée en `main`.
- Merge commit : `ba6f23533e6f2cc9523579eba1306c75217feb89`.
- CI `main` exacte : run `53125197967`, succès.
- Déploiement Worker autorisé : run `53128640649`, succès.
- DNS public n’a pas répondu depuis cet environnement local au moment de la vérification directe, mais le workflow de déploiement a réussi ses vérifications internes des routes production.
- Migration GPS `20270101093000_delivery_live_positions.sql` créée, testée et prête, mais non appliquée en production faute d’une session authentifiée Supabase CLI.
- Un workflow manuel dédié, `.github/workflows/opta-delivery-migration.yml`, sécurise désormais l’application : cible Supabase OPTA fixée, confirmation manuelle du projet, secrets d’environnement, prévisualisation du ledger et refus si une autre migration est en attente.
- Le workflow requiert les secrets d’environnement `production` `SUPABASE_ACCESS_TOKEN` et `SUPABASE_DB_PASSWORD`. Ils ne sont pas accessibles à cette session GitHub; aucun secret ne doit être transmis dans le chat.
- Realtime hébergé, test Android réel et migration Supabase isolée/hébergée restent à confirmer avec les outils d’accès appropriés.
- La CI suivante a démarré sur le head final exact et a trouvé uniquement une étape d’audit bloquante sur cinq vulnérabilités high du toolchain Cloudflare/React Router.
