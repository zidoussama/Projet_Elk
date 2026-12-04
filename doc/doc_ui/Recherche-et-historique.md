# Recherche des logs et historique récent

## Écran de recherche

L'écran `#search` est implémenté dans
[SearchLog.tsx](../../app/Monitoring-frontend/src/pages/SearchLogs/SearchLog.tsx).
Il permet de rechercher les événements indexés selon :

- un texte libre ou une expression de recherche;
- le niveau (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`);
- le service;
- une plage de dates et heures;
- une pagination de 50 résultats par page, triés par défaut du plus récent au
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

## Historique récent actuel

Le panneau « Recent searches » de l'écran Search est actuellement un historique
local au navigateur :

- clé `localStorage` : `logsight.recent-searches`;
- maximum : cinq entrées;
- données sauvegardées : texte, niveau, service, dates, nombre de résultats et
  date de recherche;
- une recherche réussie est mémorisée; la pagination ne crée pas une nouvelle
  entrée;
- relancer une entrée restaure ses filtres et exécute à nouveau la recherche.

Cet historique n'est pas envoyé au backend et ne se synchronise pas entre
navigateurs ou appareils. Il n'existe actuellement ni collection MongoDB dédiée
à l'historique, ni API d'historique, ni page séparée avec « Clear history ».

## Écart avec la maquette Figma

La maquette « Search history » présente une page distincte avec une requête,
des filtres résumés, un nombre de résultats, une heure de recherche, un bouton
« Run again » et une action « Clear history ». Cette expérience constitue une
évolution à réaliser; elle n'est pas encore présente dans le code.

Pour la rendre persistante par utilisateur, le backend devra stocker les
critères de recherche et les métadonnées (par exemple `userId`, filtres,
`resultCount`, `searchedAt`) dans MongoDB. Il faudra conserver les critères
complets, y compris les dates exactes ou la définition d'une plage relative,
afin de pouvoir relancer fidèlement la recherche. Les documents de logs eux-mêmes
restent dans Elasticsearch et ne doivent pas être recopiés dans l'historique.
