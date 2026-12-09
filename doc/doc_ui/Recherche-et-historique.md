# Recherche des logs et historique récent

## Écran de recherche

L'écran `#search` est implémenté dans
[SearchLog.tsx](../../app/Monitoring-frontend/src/pages/SearchLogs/SearchLog.tsx).
Il permet de rechercher les événements indexés selon :

- un texte libre ou une expression de recherche;
- le niveau (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`);
- le service;
- une plage de dates et heures;
- une pagination de 20 résultats par page, triés par défaut du plus récent au
  plus ancien.

L'interface fournit également des exemples de syntaxe, les services disponibles,
un total de résultats, les heures, les niveaux, les messages et une navigation
de pagination. Elle appelle `GET /api/logs/search`; le backend filtre les
documents Elasticsearch de `logs-ecom-*`.

Le service de recherche accepte une recherche textuelle libre multi-champs ou la
syntaxe `simple_query_string` pour les expressions avec guillemets, opérateurs
booléens et `field:value`. La liste effective des champs recherchables et la
réponse sont documentées dans
[LogSearchRoute.md](../doc_api/LogSearchRoute.md).

## Historique récent local

Le panneau « Recent searches » de l'écran Search est actuellement un historique
local au navigateur :

- clé `localStorage` : `logsight.recent-searches`;
- maximum : cinq entrées;
- données sauvegardées : texte, niveau, service, dates, nombre de résultats et
  date de recherche;
- une recherche réussie est mémorisée; la pagination ne crée pas une nouvelle
  entrée;
- relancer une entrée restaure ses filtres et exécute à nouveau la recherche.

Cette liste n'est pas synchronisée entre navigateurs ou appareils. Elle reste
distincte de l'historique persistant décrit ci-dessous.

## Historique persistant par utilisateur

La page `#history` affiche les recherches persistées en MongoDB pour l'utilisateur
connecté. Une recherche réussie enregistre les critères et le nombre de
résultats; des critères identiques mettent à jour l'entrée existante et son
horodatage au lieu de créer un doublon. Les dates, le texte, le niveau et le
service sont conservés afin de permettre une relance.

La page présente cinq entrées par page, avec filtres résumés, total de résultats,
date de dernière recherche et bouton « Run again ». La relance envoie
`POST /api/logs/search-history/:id/run`, exécute la recherche, puis revient à
`#search` avec les résultats et critères sauvegardés. Les logs restent dans
Elasticsearch; seuls les critères et métadonnées sont stockés dans MongoDB.

Le backend expose `DELETE /api/logs/search-history` pour effacer l'historique,
mais la page actuelle ne propose pas de bouton « Clear history ». Les endpoints,
schémas et erreurs sont documentés dans
[SearchHistoryRoute.md](../doc_api/SearchHistoryRoute.md).
