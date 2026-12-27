# Revue de sécurité — migration partenaires et opérations

Date : 27 décembre 2026  
Branche : `fix/opta-worker-validation`  
Migration examinée : `supabase/migrations/20261227163000_add_partner_applications_and_operations.sql`

## Périmètre et méthode

- Revue statique du SQL de la migration.
- Inspection en lecture seule du projet Supabase OPTA `qnozqojflnbrbzphcbvb`.
- Aucune migration appliquée, aucun privilège modifié, aucune donnée métier modifiée.
- Cette revue ne constitue pas une certification de sécurité ni un test d'exécution des triggers.

## État réel de la base

La table des migrations Supabase ne contient que :

- `20261227115121 initial_catalogue_schema`
- `20261227120637 add_products_category_id_index`
- `20261227121614 restrict_public_catalogue_to_select`
- `20261227121659 limit_public_catalogue_columns`

La migration partenaire `20261227163000` est donc bien non appliquée.

L'inspection du catalogue PostgreSQL confirme que les seules tables publiques actuellement présentes sont `categories` et `products`, avec RLS activé. Les politiques observées sont :
- catégories : SELECT pour `anon` et `authenticated`, limité à `is_active = true` ;
- produits : SELECT pour `anon` et `authenticated`, limité à `status = 'published'`.

## Constats sur la migration non appliquée

### Bloquants avant toute application

1. **RLS incomplet sur le schéma public.** La migration active RLS seulement sur `seller_applications` et `courier_applications`. Les autres tables opérationnelles restent sans RLS. La révocation des droits à `public`, `anon` et `authenticated` réduit l'exposition immédiate, mais ne remplace pas RLS comme défense en profondeur dans un schéma exposé.
2. **Pas de modèle d'administration.** Aucun rôle métier ni politique ne définit qui peut examiner les candidatures, approuver un vendeur/livreur, valider une fiche produit, modifier une commande, attribuer une livraison ou traiter un remboursement. Les droits du service_role ne doivent pas devenir l'interface d'administration d'un navigateur.
3. **Transitions d'état non contrôlées.** Les CHECK limitent les valeurs possibles, mais ne limitent pas les transitions autorisées. Un rôle qui reçoit UPDATE pourra potentiellement passer directement d'un état initial à un état final.
4. **Validation qualité insuffisamment liée à la dernière décision.** Le trigger de publication vérifie seulement l'existence d'au moins un contrôle qualité approuvé pour le produit. Il ne vérifie pas que cette approbation correspond à la version actuellement soumise, qu'elle est la décision la plus récente, ni qu'aucune modification substantielle n'a eu lieu depuis.
5. **Intégrité des commandes incomplète.** Aucun trigger/contrôle ne garantit que le total de commande correspond à la somme des lignes, que les prix instantanés sont cohérents avec le catalogue au moment de la commande, ou que le montant COD collecté correspond au montant dû avant clôture.
6. **Intégrité des acteurs incomplète.** `reviewer_id`, `approved_by` et `actor_id` sont des UUID sans clé étrangère vers une identité authentifiée ni vérification d'autorisation. Leur simple présence ne prouve pas qu'un acteur habilité a réalisé l'action.
7. **Consentement et anti-abus.** Les politiques d'INSERT imposent la zone pilote et le consentement, mais ne mettent pas en place de limitation de débit, de protection anti-spam côté serveur ou de mécanisme de déduplication contrôlé. Les index uniques sur nom/téléphone peuvent aussi rejeter des dossiers légitimes partagés par un foyer ou une entreprise ; à valider avec le processus métier.
8. **Triggers SECURITY INVOKER.** Les triggers de validation interrogent d'autres tables avec les privilèges du rôle appelant. Leur fonctionnement dépendra du rôle réel d'exécution et de ses droits SELECT/UPDATE. Il faut les tester sous chaque rôle opérationnel prévu ; ne pas les convertir en SECURITY DEFINER pour masquer un défaut de permissions.
9. **Horodatage de mise à jour.** Plusieurs tables possèdent `updated_at`, mais la migration ne définit pas de trigger générique pour le maintenir. Les dates peuvent devenir incorrectes si les mises à jour ne les renseignent pas explicitement.

### Autres points à clarifier

- `seller_profiles.application_id` est nullable alors que l'activation exige une candidature approuvée ; définir si les profils sans candidature doivent être impossibles.
- Les statuts de remboursement et de livraison ne sont pas séquencés et ne disposent pas de journalisation obligatoire des transitions.
- La table `audit_events` n'est alimentée par aucun trigger dans cette migration ; elle ne garantit donc pas à elle seule une piste d'audit complète.
- La preuve de livraison est représentée par du texte et une URL photo, sans politique Storage, contrôle d'accès, validation de fichier ou durée de conservation définis.
- Le champ `currency` est limité à MGA, cohérent avec le périmètre pilote actuel, mais à réexaminer avant toute extension internationale.
- Les références générées côté application doivent être considérées comme des identifiants de suivi, pas comme des secrets ou des preuves d'authenticité.

## Plan de validation requis

Avant d'écrire une migration corrective :

1. Définir les acteurs : public, opérateur support, gestionnaire vendeur, responsable qualité, responsable livraison, finance, administrateur.
2. Définir pour chaque table les opérations permises par acteur et le niveau d'accès API attendu.
3. Activer RLS sur toutes les tables du schéma public de cette migration, puis accorder explicitement le minimum de privilèges.
4. Écrire des tests pgTAP positifs et négatifs par rôle : SELECT, INSERT, UPDATE, DELETE, accès croisé, tentative de changement d'état et tentative d'usurpation d'acteur.
5. Tester les triggers SECURITY INVOKER avec les rôles réels prévus, notamment publication produit, activation vendeur, attribution livreur et remboursement.
6. Ajouter une machine à états documentée, des contrôles d'intégrité commande/lignes/COD/remboursements et une piste d'audit non falsifiable par les rôles ordinaires.
7. Définir anti-spam, limitation de débit, conservation, suppression et accès aux données personnelles des candidatures.
8. Réaliser une revue complète puis obtenir une approbation explicite avant application sur Supabase.

## Décision

**NO-GO : ne pas appliquer cette migration en l'état.**

La vitrine peut continuer à être validée indépendamment, mais les formulaires vendeurs/livreurs ne doivent pas être annoncés comme opérationnels tant que le stockage, les permissions et le parcours de traitement ne sont pas implémentés et testés.

Aucun changement n'a été apporté à la base Supabase. Le projet Supabase `optimus` et le Worker Cloudflare `optimus` restent hors périmètre.
