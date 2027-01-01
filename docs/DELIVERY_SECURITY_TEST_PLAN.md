# OPTA Delivery — plan de validation sécurité GPS

Dernière vérification : 1er janvier 2027.

## État confirmé sur Supabase

La migration `20270101093000_delivery_live_positions.sql` est appliquée sur le projet OPTA.

Contrôles en lecture seule effectués sur la base distante :

- RLS activée sur `public.delivery_positions`.
- Aucun droit SELECT direct pour `anon` ou `authenticated`.
- Les cinq RPC GPS sont `SECURITY DEFINER` avec `search_path = ''`.
- Les cinq RPC refusent l'exécution par `anon`.
- Les cinq RPC sont exécutables par `authenticated`.
- `delivery_positions` figure dans la publication `supabase_realtime`.

Ces résultats valident les privilèges et la configuration, pas encore l'isolation fonctionnelle entre deux clients ou deux livreurs.

## Tests pgTAP ajoutés

Le fichier `supabase/tests/20270101093000_delivery_live_positions.test.sql` contient 18 assertions sur :

- RLS et absence de lecture directe de la table ;
- durcissement des RPC et `search_path` ;
- refus des appels anonymes ;
- privilèges du rôle authentifié.

Le projet distant ne dispose pas actuellement de l'extension pgTAP activée. Le test n'a donc pas été exécuté sur la production et aucune extension n'a été activée pour ce seul besoin. Les contrôles catalogues équivalents ont été exécutés en lecture seule et ont tous réussi.

## Realtime : décision de sécurité

Ne pas abonner le navigateur directement à `postgres_changes` sur `delivery_positions` à ce stade.

La table est volontairement sans privilège SELECT direct pour les rôles applicatifs. La présence dans la publication ne suffit pas à établir qu'un client peut recevoir les changements, et il ne faut surtout pas accorder un SELECT global pour faire fonctionner la carte.

La voie recommandée est un Broadcast privé, avec :

1. un topic déterministe par mission ;
2. une fonction trigger qui émet uniquement les champs strictement nécessaires ;
3. des politiques sur `realtime.messages` qui autorisent uniquement le client propriétaire de la commande, le livreur affecté et les administrateurs habilités ;
4. des tests positifs et négatifs pour client A/client B, livreur A/livreur B, administrateur autorisé/non autorisé et utilisateur anonyme ;
5. relecture des docs Supabase actuelles avant toute migration.

Tant que ces politiques ne sont pas implémentées et testées, conserver le polling HTTP authentifié toutes les 10 secondes. Ne pas publier de coordonnées dans un canal public.

## Validation terrain restante

- Deux appareils Android distincts (livreur et client).
- Autorisation GPS accordée/refusée.
- Réseau interrompu puis rétabli.
- Application en arrière-plan et écran verrouillé (sans promettre une collecte PWA garantie).
- Mission terminée : arrêt du partage et suppression de la dernière position.
- Vérifier qu'un autre client et un autre livreur ne peuvent jamais obtenir la position.

## Garde-fous de livraison

Aucune donnée de production modifiée, aucune nouvelle migration appliquée, aucun secret changé et aucun déploiement déclenché pendant cet audit.
