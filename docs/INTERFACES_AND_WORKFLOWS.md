# OPTA — Architecture fonctionnelle des interfaces

**Statut :** document de conception initiale. Les éléments marqués « à valider » ne constituent pas encore des règles contractuelles ou une configuration définitive des permissions.

## 1. Principes directeurs

1. Une plateforme cohérente, avec des espaces adaptés aux tâches et aux droits de chaque utilisateur ; pas une application indépendante par métier par défaut.
2. Une navigation simple, mobile-first, avec une priorité à l'exécution des tâches plutôt qu'à la densité d'indicateurs.
3. Le serveur et la base de données font autorité pour les permissions. L'interface ne fait que refléter les droits réellement accordés.
4. Toute transition métier importante doit être explicite, contrôlée et traçable.
5. Les données personnelles et les informations commerciales internes sont limitées au strict besoin opérationnel.
6. Les erreurs, refus, retours à corriger et incidents doivent être compréhensibles et actionnables.
7. Les rôles décrivent des responsabilités ; ils ne présument ni le nombre de salariés ni l'organigramme définitif d'OPTA.

## 2. Espaces et navigation

### 2.1 Boutique et espace client

**Navigation publique**
- Accueil et mise en avant des gammes.
- Catalogue, catégories et recherche.
- Fiche produit et fiche kit.
- Panier et commande.
- Informations livraison, paiement, retours et contact.

**Espace client authentifié**
- Tableau de bord et commandes récentes.
- Mes commandes et détail d'une commande.
- Mes adresses.
- Mes avis.
- Mes signalements et réclamations.
- Notifications et paramètres du compte.

La page produit doit distinguer les caractéristiques du produit, sa composition lorsqu'il s'agit d'un kit, sa disponibilité, son origine vérifiée et les conditions de livraison applicables.

### 2.2 Administration OPTA

Navigation cible :
- Vue d'ensemble et alertes.
- Catalogue et publications.
- Contrôle qualité.
- Modération et signalements.
- Commandes.
- Approvisionnement et stocks.
- Préparation des kits.
- Livraison et incidents.
- Livreurs et candidatures.
- Clients.
- Équipe et permissions.
- Rapports.
- Paramètres.

Les menus visibles dépendent du rôle, mais l'autorisation est toujours recontrôlée sur chaque action côté serveur.

### 2.3 Espaces de travail spécialisés

**Publication/catalogue**
- Liste des fiches selon leur statut.
- Création et édition de fiche.
- Gestion des photos et documents.
- Composition et version des kits.
- Soumission et retours de vérification.
- Historique des modifications.

**Qualité**
- File des contrôles à effectuer.
- Détail d'un contrôle et checklist.
- Saisie des anomalies et preuves.
- Validation, refus ou demande de correction.
- Historique des contrôles par produit et version.

**Modération**
- File des signalements et avis à examiner.
- Détail du dossier, motif, éléments transmis et historique.
- Décision motivée, demande d'information, escalade et clôture.
- Journal des actions de modération.

**Livraison**
- Tableau des commandes à affecter.
- Zones et règles d'affectation.
- Suivi des missions et incidents.
- Historique des preuves de livraison.

**Livreur**
- Candidature publique et accusé de réception.
- Suivi du statut de candidature.
- Après activation : missions attribuées, détail d'une mission, mise à jour des statuts, preuve de livraison, incident et historique.

## 3. Rôles et matrice initiale des permissions

Les rôles ci-dessous sont des profils fonctionnels proposés. Les droits précis seront ajustés après validation des workflows et des personnes qui assureront réellement ces tâches.

Légende :
- **Oui** : responsabilité principale proposée.
- **Limité** : accès uniquement aux objets affectés ou au périmètre autorisé.
- **Demande** : peut soumettre ou demander une action, sans l'approuver.
- **Non** : pas d'accès dans le modèle initial.

| Domaine / action | Super admin | Admin | Catalogue | Qualité | Modération | Stock | Commandes | Livraison | Livreur | Client |
|---|---|---|---|---|---|---|---|---|---|---|
| Gérer les administrateurs et rôles | Oui | Limité | Non | Non | Non | Non | Non | Non | Non | Non |
| Consulter le tableau de bord global | Oui | Oui | Limité | Limité | Limité | Limité | Limité | Limité | Non | Non |
| Créer/modifier une fiche brouillon | Oui | Oui | Oui | Demande | Non | Demande | Non | Non | Non | Non |
| Soumettre une fiche en vérification | Oui | Oui | Oui | Non | Non | Non | Non | Non | Non | Non |
| Effectuer le contrôle qualité | Oui | Limité | Non | Oui | Non | Demande | Non | Non | Non | Non |
| Corriger une fiche | Oui | Oui | Oui | Demande | Demande | Demande | Non | Non | Non | Non |
| Autoriser la publication | Oui | Oui | Non | Demande | Limité | Non | Non | Non | Non | Non |
| Publier/suspendre une fiche | Oui | Oui | Non | Non | Limité | Non | Non | Non | Non | Non |
| Traiter avis et signalements | Oui | Limité | Non | Non | Oui | Non | Demande | Demande | Non | Demande |
| Gérer achats et mouvements de stock | Oui | Limité | Non | Consultation ciblée | Non | Oui | Limité | Non | Non | Non |
| Préparer une commande | Oui | Limité | Non | Non | Non | Limité | Oui | Limité | Non | Non |
| Affecter une livraison | Oui | Oui | Non | Non | Non | Non | Demande | Oui | Non | Non |
| Voir/exécuter une mission de livraison | Oui | Limité | Non | Non | Non | Non | Non | Oui | Limité | Non |
| Déposer une candidature livreur | Non | Non | Non | Non | Non | Non | Non | Non | Demande | Non |
| Consulter ses propres commandes | Non | Non | Non | Non | Non | Non | Non | Non | Non | Oui |
| Déposer un avis ou signalement | Non | Non | Non | Non | Non | Non | Non | Non | Non | Oui |

**Attention :** cette matrice est un outil de discussion, pas une politique de sécurité prête à implémenter. Les colonnes « Admin », « Super admin » et les rôles opérationnels devront être détaillés par permission atomique. Les opérations irréversibles ou sensibles pourront exiger une seconde validation.

### 3.1 Règles transversales

- Un utilisateur ne peut pas s'accorder lui-même des droits.
- Les changements de rôle sont réservés aux personnes habilitées et journalisés.
- Un administrateur ne peut pas consulter automatiquement les secrets d'authentification ou les mots de passe.
- Les informations d'achat et marges sont internes ; elles ne sont pas exposées dans le catalogue public.
- Le client consulte uniquement ses propres commandes et dossiers.
- Le livreur consulte uniquement les missions qui lui sont attribuées et les données strictement nécessaires.
- Les pièces justificatives de candidature sont privées, avec accès limité et durée de conservation à définir.
- Les décisions de qualité, publication et modération enregistrent l'auteur, l'heure, le motif et la version de l'objet concerné.

## 4. Workflows et états à spécifier

### 4.1 Fiche produit

États initiaux proposés :
- Brouillon
- En vérification
- À corriger
- Validé
- Publié
- Suspendu
- Archivé

Transitions attendues :
- Brouillon → En vérification : soumission par un rôle autorisé.
- En vérification → À corriger : retour avec motifs obligatoires.
- En vérification → Validé : contrôle positif documenté.
- Validé → Publié : publication par rôle habilité.
- Publié → Suspendu : motif obligatoire et notification selon le cas.
- Suspendu → En vérification ou Publié : après résolution et nouvelle autorisation.
- Toute modification sensible après validation peut invalider le contrôle et exiger une nouvelle revue.

À définir : quelles modifications sont sensibles, qui peut publier, si une double validation est nécessaire et comment sont gérées les ruptures de stock.

### 4.2 Contrôle qualité

Un contrôle doit référencer la fiche et sa version, le produit ou lot physique si applicable, la checklist utilisée, les résultats, les anomalies, les preuves, l'agent et la date.

Résultats possibles à prototyper :
- Conforme.
- Conforme avec réserve.
- Non conforme.
- Contrôle impossible / informations manquantes.

Un résultat non conforme bloque la publication ou déclenche une suspension selon le contexte. Les critères doivent être spécifiques aux familles de produits ; aucune checklist médicale universelle ne doit être inventée.

### 4.3 Avis et signalements

Catégories initiales :
- Produit différent de la fiche.
- Produit défectueux ou incomplet.
- Prix ou information contestés.
- Problème de commande ou de paiement.
- Retard ou incident de livraison.
- Comportement inapproprié.
- Avis suspect ou contenu abusif.
- Autre problème.

États proposés :
- Reçu.
- À qualifier.
- En cours.
- En attente d'une réponse.
- Résolu.
- Clos.
- Réouvert.

Un dossier doit contenir un identifiant, un déclarant, une catégorie, une description, une date, une priorité, un responsable, un statut, les échanges, les pièces utiles et une conclusion. Le déclarant doit pouvoir suivre l'état sans accéder aux notes internes.

### 4.4 Candidature et activité livreur

Cycle de candidature proposé :
- Reçue.
- À examiner.
- Informations complémentaires demandées.
- Entretien/validation en cours, si nécessaire.
- Acceptée.
- Refusée.
- En attente / liste de réserve.

L'acceptation n'active un compte opérationnel qu'après vérification et validation explicite par un responsable habilité. Le modèle contractuel, les pièces requises, la rémunération, l'assurance et les responsabilités restent à définir.

Cycle de mission à concevoir :
- À affecter.
- Proposée/assignée.
- Acceptée ou refusée selon les règles.
- En cours de collecte.
- En cours de livraison.
- Livrée avec preuve.
- Échec / incident.
- Annulée ou réaffectée.

Les transitions, délais, preuves acceptables et règles d'escalade devront être définis avant développement.

## 5. Inventaire des écrans prioritaires

| Priorité | Écran | Utilisateur principal | Résultat attendu |
|---|---|---|---|
| P0 | Accueil/catalogue | Visiteur/client | Découvrir les offres |
| P0 | Fiche produit/kit | Visiteur/client | Comprendre l'offre, le contenu et le prix |
| P0 | Panier/commande | Client | Passer une commande |
| P0 | Liste des produits | Catalogue/admin | Suivre les fiches et leurs statuts |
| P0 | Éditeur de fiche | Catalogue | Créer une fiche complète |
| P0 | File de contrôle qualité | Qualité | Traiter les contrôles en attente |
| P0 | Détail contrôle qualité | Qualité | Enregistrer une décision traçable |
| P0 | Tableau de bord admin | Admin | Voir alertes et opérations à traiter |
| P1 | File de modération | Modération | Prioriser les dossiers |
| P1 | Détail signalement | Modération/client | Suivre et traiter un dossier |
| P1 | Gestion stock | Stock | Suivre les quantités et mouvements |
| P1 | Préparation commande | Commandes | Préparer et faire avancer une commande |
| P1 | Gestion livraison | Livraison | Affecter et suivre les missions |
| P1 | Candidature livreur | Candidat | Postuler et suivre son dossier |
| P1 | Espace livreur | Livreur accepté | Exécuter une mission |
| P2 | Équipe et permissions | Super admin/admin | Gérer les accès |
| P2 | Rapports | Admin | Suivre les performances |
| P2 | Historique/audit | Admin habilité | Vérifier les actions sensibles |

P0/P1/P2 sont des priorités de conception proposées, à confirmer selon le périmètre réel du premier pilote.

## 6. Exigences UX communes

Chaque écran devra spécifier :
- son objectif métier et son utilisateur ;
- les prérequis d'accès ;
- les données affichées et leur provenance ;
- les actions possibles et leurs conséquences ;
- les validations de champs et messages d'erreur ;
- les états chargement, vide, succès, erreur et accès refusé ;
- les confirmations avant action sensible ;
- les comportements mobile et desktop ;
- les notifications attendues ;
- les événements à inscrire dans l'historique.

Les formulaires longs seront découpés en étapes cohérentes, avec sauvegarde brouillon lorsque nécessaire. Les photos devront être compressées et leur téléversement tolérer les connexions instables.

## 7. Critères d'acceptation transversaux

- Un utilisateur non autorisé ne peut ni voir ni modifier une ressource en appelant directement l'API.
- Un client ne peut consulter les commandes ou signalements d'un autre client.
- Un livreur ne peut voir que les missions qui lui sont affectées.
- Une fiche ne peut être publiée sans les validations requises.
- Toute décision de qualité, modération, suspension ou publication est associée à un acteur, une date et un motif.
- Un signalement conserve son historique et sa conclusion.
- Un avis négatif légitime ne peut être retiré au seul motif de son caractère critique.
- Une candidature ne donne pas accès aux missions avant activation explicite.
- Les parcours prioritaires sont utilisables sur smartphone.
- Les états d'erreur et les actions de reprise sont testés.

## 8. Décisions à obtenir avant maquettes finales

1. Modèle de collaboration des livreurs : équipe recrutée, indépendants partenaires ou les deux.
2. Qui peut publier une fiche : administrateur uniquement ou responsable publication habilité ?
3. La validation qualité est-elle obligatoire pour toutes les références ou dépend-elle des familles de produits ?
4. Qui traite les réclamations commerciales et qui traite les signalements de contenu ?
5. Quels rôles seront réellement cumulés au démarrage, compte tenu de la taille de l'équipe ?
6. Quels documents et quelles données sont réellement nécessaires à une candidature livreur ?
7. Quels délais de traitement et niveaux de priorité OPTA peut-il tenir ?

Aucune de ces décisions ne doit être supposée dans le code. Les maquettes peuvent avancer avec des hypothèses explicitement étiquetées, mais les règles de sécurité et les responsabilités doivent être validées avant implémentation.

## 9. Exigences d'ergonomie — simplicité d'utilisation obligatoire

L'objectif UX est qu'un nouvel utilisateur comprenne quoi faire sans formation. La simplicité prime sur la densité fonctionnelle.

### 9.1 Règles communes
- Une action principale clairement identifiable par écran ; les actions secondaires restent discrètes.
- Navigation courte et prévisible : accueil, catalogue, panier (lorsqu'il sera activé), compte. Ne pas multiplier les menus.
- Libellés concrets en français courant ; éviter les termes techniques, acronymes non expliqués et boutons ambigus (« Valider » doit préciser ce qui est validé).
- Afficher le prix total, les frais éventuels, la disponibilité, le délai et les conditions avant toute confirmation de commande.
- Ne jamais faire dépendre une action essentielle d'un survol ; les commandes tactiles doivent être confortables sur mobile.
- Limiter les formulaires au strict nécessaire, indiquer les champs obligatoires, conserver les saisies en cas d'erreur et expliquer comment corriger.
- Prévoir systématiquement les états de chargement, vide, succès, erreur et hors connexion, avec une prochaine action compréhensible.
- Confirmer les actions destructrices ou engageantes ; proposer Annuler lorsque c'est techniquement possible.
- Utiliser une typographie lisible, un contraste suffisant, des cibles tactiles suffisamment grandes et une mise en page sans défilement horizontal à 360 px.
- Ne pas afficher de tableaux denses sur mobile : transformer les données en cartes ou lignes synthétiques.
- Éviter les fenêtres modales pour les tâches longues ; préférer une page ou un panneau avec contexte.
- Ne pas demander deux fois une information déjà fournie ; préremplir les données sûres et permettre leur correction.

### 9.2 Parcours client prioritaire
1. Comprendre immédiatement ce que vend OPTA et dans quelle zone le service est disponible.
2. Trouver un article par catégorie ou recherche, sans devoir connaître le nom exact.
3. Comprendre une fiche en un coup d'œil : photos, nom, prix, variantes, contenu exact du kit, origine, disponibilité et conditions de livraison.
4. Ajouter au panier et modifier facilement les quantités.
5. Voir un récapitulatif complet avant de confirmer : articles, quantités, sous-total, frais, total et mode de paiement.
6. Recevoir une confirmation claire et pouvoir retrouver sa commande.

Aucun parcours de commande ne sera activé tant que prix, stock, paiement, livraison, retours et contact ne sont pas définis et testés de bout en bout.

### 9.3 Parcours administration prioritaire
- Tableau de bord centré sur les tâches à traiter, pas sur des graphiques décoratifs.
- Recherche, filtres simples et statuts compréhensibles.
- Formulaire produit organisé en étapes courtes : informations, prix/stock, origine, photos, vérification.
- Brouillon sauvegardé automatiquement ou explicitement ; avertir avant de quitter avec des modifications non enregistrées.
- Les erreurs sont affichées à côté du champ concerné et résumées en haut du formulaire.
- Toute publication, suspension ou correction indique clairement son effet et demande confirmation si elle est sensible.
- Chaque tâche indique qui doit agir, ce qui manque et comment la terminer.

### 9.4 Critères d'acceptation UX avant lancement
- Un testeur qui découvre le site peut trouver une catégorie et comprendre une fiche produit sans aide.
- Sur un smartphone de 360 px de large, les parcours prioritaires ne présentent ni débordement horizontal ni commande difficile à toucher.
- Les informations de prix, disponibilité et livraison sont visibles avant la décision d'achat.
- Une erreur de formulaire ne fait pas perdre les données déjà saisies.
- Les états vides et erreurs proposent une action utile ou expliquent pourquoi aucune action n'est possible.
- Les tests utilisateurs couvrent au minimum un nouvel utilisateur, un client récurrent et une personne chargée de l'administration.
- Aucun bouton ou lien visible ne mène à une fonction inactive ; si une fonction est en préparation, son statut est explicite et elle ne ressemble pas à une action disponible.
