# OPTA — Plan de livraison vers le premier lancement

**Date :** 28 décembre 2026  
**Base :** `main` `c3962b2` et PR #9 comme base de travail.  
**Document d'analyse associé :** [ANALYSE_2026-12-28.md](ANALYSE_2026-12-28.md).

## 1. Objectif du plan

Atteindre un **premier lancement commercial sûr et utilisable**, avec un périmètre assez réduit pour être réellement terminé.

La cible proposée est :

> Un client à Antananarivo peut créer un compte, consulter un catalogue réel, composer un panier, commander en paiement à la livraison, suivre sa commande et recevoir son colis. L'équipe OPTA peut gérer le catalogue, les kits, le stock, le contrôle qualité, les commandes, la livraison, le COD et les remboursements. Les données et les autorisations sont protégées et testées.

Ce plan retient la **vente directe OPTA** comme périmètre du premier lancement, conformément à D-007 et au README. Le pilote hybride avec vendeurs tiers (D-015) et la marketplace multi-vendeurs restent une phase ultérieure. Si le propriétaire retient explicitement le pilote hybride dès le premier lancement, ajouter le lot « vendeurs » décrit au jalon J7 avant la mise en production.

## 2. Définition de « terminé »

Le lancement est considéré comme prêt lorsque les critères suivants sont satisfaits :

- [ ] une personne peut créer un compte, se connecter, se déconnecter et réinitialiser son mot de passe ;
- [ ] un administrateur peut créer un produit ou un kit, l'envoyer en contrôle qualité, le faire publier et le suspendre ;
- [ ] un produit non approuvé ou suspendu n'est pas visible publiquement, y compris par un appel direct à l'API ;
- [ ] un kit affiche sa composition, ses quantités, son origine et sa disponibilité réelle ;
- [ ] un client peut ajouter des produits au panier et passer une commande en COD ;
- [ ] le serveur recalcule tous les prix et vérifie le stock ; un panier modifié par le client est rejeté ou corrigé ;
- [ ] deux commandes concurrentes ne peuvent pas vendre le même dernier article ;
- [ ] une commande peut être annulée et le stock est libéré une seule fois ;
- [ ] le client ne voit que ses propres commandes, avec un suivi sûr sans exposition par simple référence ;
- [ ] l'équipe peut préparer, affecter, livrer et encaisser une commande, avec preuve et historique ;
- [ ] un remboursement ne peut pas dépasser le montant réellement encaissé ;
- [ ] toutes les tables exposées ont RLS, privilèges minimaux et tests négatifs ;
- [ ] les parcours critiques ont des tests automatisés et passent sur le commit candidat ;
- [ ] la restauration des données PostgreSQL et des fichiers a été testée ;
- [ ] la revue humaine de sécurité, d'accessibilité, de mobile et d'exploitation est signée ;
- [ ] la migration et le déploiement de production ont été approuvés explicitement.

## 3. Ce qui est hors périmètre du premier lancement

- expédition internationale vers la France ou La Réunion ;
- paiement en ligne, Mobile Money et multi-devises ;
- marketplace et comptes vendeurs autonomes ;
- versements, commissions et paiements aux vendeurs ;
- application mobile native ;
- programme de fidélité, promotions complexes, recommandations IA ;
- gestion avancée d'entrepôts ou logistique propriétaire.

Le code vendeur déjà présent dans la PR #9 peut rester dans le dépôt, mais il ne doit pas bloquer le chemin critique du premier lancement.

## 4. Décisions à confirmer avant de commencer J1

1. **Périmètre** : vente directe d'abord (recommandé) ou pilote hybride avec vendeurs dès le lancement ?
2. **Authentification** : `@supabase/ssr` + `@supabase/supabase-js` (recommandé, conforme à D-013) ou maintien documenté du client maison ?
3. **Commande sans compte** : compte obligatoire (recommandé) ou commande invité avec vérification séparée ?
4. **Politique de stock** : réservation à la confirmation puis sortie définitive à la préparation (recommandé) ou décrément immédiat à la commande ?
5. **Rôles internes** : qui peut publier, contrôler la qualité, préparer, livrer et rembourser au lancement ?
6. **Assortiment** : quels kits, quels articles, quels fournisseurs, quels prix et quelles marges ?

Le plan ci-dessous utilise les recommandations par défaut. Les décisions 1 et 2 doivent être prises avant de toucher à l'architecture de la PR #9.

## 5. Jalons

### J0 — Reprendre le contrôle du dépôt

**Objectif :** arriver à une base unique, intégrée, testable et documentée avant d'ajouter des fonctionnalités.

**Travaux**

- Trancher le périmètre et la stratégie d'authentification.
- Intégrer les 2 commits manquants de `main` dans la PR #9, résoudre les conflits et inspecter le diff combiné.
- Fusionner la PR #9 après levée des bloqueurs connus, en laissant checkout, avis, soumission vendeur et suivi fermés tant que leurs APIs ne sont pas prêtes.
- Fermer ou remplacer les PR #1, #3, #5 et #8 après extraction des éléments utiles (garde-fous, audit, plan de tests, CI Wrangler).
- Consolider sur `main` : `AGENTS.md`, `DEVELOPMENT_GUARDRAILS`, plan de tests sécurité, modèle RBAC et un seul `LAUNCH_STATUS`.
- Mettre la validation CI sur les pull requests **et** les pushs `main` ; ajouter un smoke test Wrangler distinct du test SSR.
- Ajouter un socle de tests : tests unitaires, tests E2E navigateur et tests PostgreSQL/pgTAP exécutables localement et en CI.
- Corriger l'incohérence `published_at` (privilège ou requête) et remplacer les erreurs silencieuses du catalogue par un état d'erreur observable.
- Ne pas appliquer de migration de production.

**Critères de sortie**

- la CI passe sur `main` et sur le commit candidat ;
- la PR #9 est fusionnée ou remplacée par une branche plus petite et relue ;
- il existe un seul périmètre écrit et un seul plan de livraison ;
- au moins un test d'intégration reproduit et empêche la régression du catalogue vide ;
- les tests SQL peuvent être lancés sur une base jetable.

### J1 — Identité, rôles et sécurité

**Objectif :** disposer d'une session fiable et de contrôles d'accès prouvés.

**Travaux**

- Mettre en œuvre l'authentification retenue : inscription, vérification d'adresse, connexion, déconnexion, mot de passe oublié et fin du parcours de réinitialisation.
- Finaliser le renouvellement de session, la rotation des cookies, l'expiration, la révocation et la propagation des en-têtes `Set-Cookie` dans les loaders et actions.
- Ajouter limitation de débit et protection anti-abus sur les formulaires publics et les endpoints d'authentification.
- Définir les rôles et permissions : administrateur plateforme, catalogue, qualité, opérations/livraison, finance si nécessaire, client.
- Appliquer les contrôles de rôle côté serveur sur chaque action et chaque ressource, pas seulement à l'affichage.
- Activer RLS sur toutes les tables opérationnelles, appliquer le moindre privilège aux colonnes, corriger l'horodatage de consentement côté serveur et interdire les écritures directes non nécessaires.
- Écrire la matrice de tests RLS et d'autorisation pour `anon`, `authenticated`, client, vendeur non approuvé, vendeur approuvé et administrateur.
- Ajouter les événements d'audit pour les actions sensibles.

**Critères de sortie**

- une session expirée est renouvelée ou refusée proprement ;
- un utilisateur ne peut pas accéder aux données d'un autre utilisateur ;
- un compte sans rôle admin ne peut ni atteindre ni appeler une action d'administration ;
- les tests négatifs d'authentification, de rôle et de RLS passent ;
- aucun secret n'est exposé au navigateur.

### J2 — Catalogue, kits, stock et administration

**Objectif :** rendre le catalogue réellement exploitable par l'équipe OPTA et vérifiable par le client.

**Travaux**

- Compléter le modèle de données :
  - fournisseurs et achats d'approvisionnement, coûts d'achat ;
  - images produit et révisions de fiche ;
  - composition versionnée des kits et quantités ;
  - stock par article/composant et mouvements de stock ;
  - contrôle qualité lié à la révision exacte du contenu ;
  - lien entre les produits publiés, les soumissions et les lignes de commande.
- Trancher le modèle de publication : `products` comme source publique et/ou `product_submissions` comme file de soumission, avec une transition explicite et testée.
- Construire l'administration : liste et édition des fiches, médias dans Supabase Storage, statut brouillon/soumission/qualité/publication/suspension, file qualité, suspensions motivées.
- Construire l'administration des achats, réceptions et mouvements de stock.
- Construire la fiche produit/kit publique : composition détaillée, origine, prix, disponibilité, images et états d'erreur.
- Ajouter recherche, filtres et tri utiles sans complexité inutile.
- Mettre en place les tests d'intégration catalogue et les tests négatifs de publication.

**Critères de sortie**

- un administrateur crée un kit, un contrôleur qualité l'approuve, un administrateur le publie ;
- la fiche publique montre exactement la composition et l'origine contrôlées ;
- un produit non approuvé, suspendu ou sans prix valide n'est pas consultable publiquement ;
- une modification sensible invalide le contrôle précédent ;
- les images sont téléversées et servies depuis le stockage prévu ;
- les quantités affichées correspondent au stock réel.

### J3 — Panier, commande et suivi client

**Objectif :** ouvrir le premier parcours de vente de bout en bout, en COD.

**Travaux**

- Finaliser le panier comme aide UX, avec validation des entrées et sans confiance dans les prix ou le stock côté navigateur.
- Implémenter le checkout authentifié avec validation des coordonnées et de l'adresse.
- Faire de la RPC de commande la seule voie de création : lecture des prix, titres et origines depuis la base, verrouillage des lignes, stock, idempotence, snapshots et audit.
- Trancher et appliquer la politique de stock retenue ; garantir la libération du stock à l'annulation.
- Ajouter confirmation de commande, historique client et suivi propriétaire uniquement.
- Interdire tout suivi par simple référence ou téléphone.
- Ajouter les tests de concurrence, de rejeu d'idempotence, de panier falsifié, de rupture de stock et d'accès croisé.

**Critères de sortie**

- une commande COD complète est créée dans un environnement isolé ;
- un prix ou un total modifié par le client n'a aucun effet ;
- deux commandes concurrentes ne dépassent jamais le stock ;
- un rejeu réseau ne crée pas de doublon ;
- un client ne voit que ses commandes ;
- la commande apparaît dans l'administration.

### J4 — Exploitation, livraison, COD et après-vente

**Objectif :** pouvoir honorer une commande réelle et traiter les exceptions.

**Travaux**

- Construire le parcours d'exploitation : confirmation, préparation, contrôle, affectation, expédition, livraison, encaissement.
- Relier les comptes livreurs à une candidature approuvée et n'ouvrir l'espace mission qu'après activation explicite.
- Permettre au livreur de voir uniquement ses missions et de mettre à jour les étapes, la preuve de livraison et le montant COD collecté.
- Implémenter les transitions de commande, mission et remboursement avec contrôle du rôle, de l'état source et du motif.
- Rapprocher le COD encaissé du montant dû ; un écart doit devenir une exception tracée.
- Plafonner les remboursements au montant réellement encaissé et non au total initial de la commande.
- Ajouter les annulations, litiges, réclamations et l'historique d'audit.

**Critères de sortie**

- une commande peut suivre le cycle préparé → affecté → livré → encaissé ;
- une commande livrée n'est pas considérée payée sans rapprochement ;
- un livreur ne voit pas les autres missions ;
- un remboursement hors plafond, non motivé ou auto-approuvé est refusé ;
- toutes les transitions sensibles produisent un événement d'audit.

### J5 — Qualité et préparation du lancement

**Objectif :** passer d'une application « prête techniquement » à un lancement maîtrisé.

**Travaux**

- Finaliser l'assortiment réel, les compositions de kits, les fournisseurs, les coûts, les prix et les marges.
- Définir les zones et frais de livraison, les règles COD, les annulations, retours et remboursements.
- Vérifier la conformité des fiches, les mentions légales, la confidentialité, la conservation et la suppression des données.
- Mettre en place la sauvegarde et un test de restauration effectif pour PostgreSQL et Storage.
- Mettre en place observabilité, alertes, journaux exploitables et procédure d'incident.
- Tester l'accessibilité, le mobile à 360 px, les performances, les erreurs réseau et la reprise après panne.
- Mettre en place les tests de charge proportionnés au pilote.
- Rédiger les procédures : publication, contrôle qualité, commande manuelle exceptionnelle, remboursement, demande de données, rollback.
- Réaliser une revue sécurité indépendante et une revue humaine complète.
- Préparer le plan de migration et de déploiement, avec approbation explicite.

**Critères de sortie**

- le catalogue réel est prêt et chaque produit a une origine, un prix et un stock vérifiés ;
- les procédures d'exploitation et de rollback sont écrites et testées ;
- la restauration des données a été prouvée ;
- les tests de sécurité, d'accessibilité et de mobile sont passés ;
- aucune vulnérabilité critique ou élevée connue ne reste ouverte ;
- le propriétaire a signé la décision de lancement.

### J6 — Pilote contrôlé

**Objectif :** ouvrir à un périmètre limité et apprendre sans mettre l'entreprise en risque.

**Travaux**

- Appliquer les migrations de production uniquement après approbation explicite.
- Déployer le Worker `opta` et exécuter les smoke tests en lecture seule.
- Ouvrir le COD sur Antananarivo avec l'assortiment initial.
- Suivre les incidents, les délais, les annulations, les retours, les écarts de caisse et la satisfaction.
- Corriger les bloqueurs avant toute extension.
- Décider ensuite d'étendre les produits et les zones, ou d'ouvrir la phase marketplace.

**Critères de sortie**

- des commandes réelles sont honorées de bout en bout ;
- les indicateurs du pilote sont suivis ;
- aucun incident critique n'est ouvert ;
- la décision d'extension est documentée.

### J7 — Vendeurs et marketplace (option)

À n'ouvrir qu'après le pilote de vente directe, sauf décision contraire explicite.

**Travaux**

- Rattacher les candidatures vendeur à un compte et à un profil approuvé.
- Permettre la soumission de produits par un vendeur approuvé, avec version et contrôle qualité.
- Définir le modèle commercial : qui encaisse, qui livre, qui rembourse, quelle commission, quels délais de versement.
- Construire la gestion des vendeurs, des commissions, des litiges et des suspensions.
- Étendre les tests d'autorisation et de sécurité au périmètre multi-vendeurs.

**Critères de sortie**

- un vendeur approuvé ne voit que ses produits, stocks et commandes ;
- aucun produit ne peut être publié sans contrôle OPTA ;
- les responsabilités et flux financiers sont documentés et validés.

## 6. Piste métier parallèle

Le code ne peut pas avancer seul sur les décisions commerciales. Ces livrables doivent être prêts avant les jalons correspondants :

| Livrable métier | Responsable | Échéance |
|---|---|---|
| Périmètre et décisions d'architecture | Propriétaire | Avant J1 |
| Rôles et personnes habilitées | Propriétaire | Avant J1 |
| Assortiment initial, kits, prix et marges | Propriétaire / opérations | Avant J2 |
| Fournisseurs, coûts, stock initial et stockage | Propriétaire / opérations | Avant J2 |
| Zones, frais et règles de livraison | Propriétaire / opérations | Avant J4 |
| Politique COD, annulations, retours, remboursements | Propriétaire / finance | Avant J4 |
| Mentions légales, confidentialité et conservation | Propriétaire / conseil | Avant J5 |
| Budget et limites des offres gratuites | Propriétaire | En continu |

## 7. Ordre critique

```
Décider périmètre + auth
        ↓
J0 — intégrer, nettoyer, tester
        ↓
J1 — identité, rôles, RLS
        ↓
J2 — catalogue, kits, stock, administration
        ↓
J3 — panier, commande, suivi
        ↓
J4 — livraison, COD, remboursements
        ↓
J5 — sécurité, sauvegardes, qualité de lancement
        ↓
J6 — pilote Antananarivo
        ↓
J7 — marketplace (plus tard)
```

Les données commerciales et les décisions de rôles avancent en parallèle, mais elles bloquent la publication et le lancement.

## 8. Premiers chantiers concrets

1. Trancher le périmètre (vente directe ou pilote hybride) et la stratégie d'authentification.
2. Rebaser/intégrer la PR #9 et fermer les PR obsolètes.
3. Corriger le privilège `published_at` et le silence des erreurs du catalogue.
4. Installer un socle de tests et exécuter les tests PostgreSQL sur une base jetable.
5. Consolider la documentation sur `main` avant d'ajouter de nouvelles fonctionnalités.

## 9. Estimation indicative

Pour un développeur à temps plein assisté par agent, hors temps d'attente des décisions commerciales et des partenaires :

- J0 : 0,5 à 1 semaine ;
- J1 : 1 à 2 semaines ;
- J2 : 2 à 3 semaines ;
- J3 : 1 à 2 semaines ;
- J4 : 1 à 2 semaines ;
- J5 : 1 à 2 semaines ;
- J6 : 2 à 4 semaines de pilote.

Ces durées sont indicatives et doivent être recalibrées après J0. Le risque principal du planning n'est pas la vitesse de développement, mais les décisions métier, les tests de sécurité et la disponibilité des données réelles.
