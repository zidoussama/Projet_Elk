# Documentation de l’interface LogSight

Cette documentation décrit le frontend présent dans
`app/Monitoring-frontend`. L’application utilise des hashes (`#...`) pour
sélectionner ses écrans dans `App.tsx`; elle n’utilise pas React Router.

## Parcours de lecture

| Document | Contenu |
| --- | --- |
| [Architecture et démarrage](Architecture.md) | Montage React, routes par hash, structure et commandes |
| [Dashboard](Dashboard.md) | Statistiques, graphiques et actions de l’écran principal |
| [Authentification](Authentification.md) | Connexion, état UI et réinitialisation du mot de passe |
| [API et données](API-et-donnees.md) | Client HTTP, appels utilisés, réponses et session |
| [Recherche et historique](Recherche-et-historique.md) | Recherche Elasticsearch et historique récent local au navigateur |
| [Dashboard Kibana](KibanaDashboard.md) | Page iframe, adresse locale et export/import du dashboard |
| [Styles et livraison](Styles-et-livraison.md) | CSS, responsive, Vite et déploiement |

## Routes actuellement rendues

| Hash | Écran |
| --- | --- |
| vide, `#` ou `#dashboard` | Dashboard |
| `#login` | Connexion si le marqueur UI de session est absent |
| `#upload` | Import de fichier |
| `#files` | Liste des fichiers |
| `#search` | Recherche des logs |
| `#history` | Page temporaire indiquant que l’historique complet n’est pas encore développé |
| `#kibana` | Dashboard Kibana intégré |

Les routes applicatives ne sont affichées que si le navigateur a le cookie
`sessionActive=true`. Ce cookie est un marqueur de navigation côté client; il ne
remplace pas la session Better Auth vérifiée par le backend pour les API.
`#history` ouvre une page temporaire; l’historique complet n’est pas encore
implémenté. Le hash `#metrics` n’est pas routé et aboutit à la page 404.

## Sources principales

- [Application React](../../app/Monitoring-frontend/src/App.tsx)
- [Initialisation React](../../app/Monitoring-frontend/src/main.tsx)
- [Sources du frontend](../../app/Monitoring-frontend/src)
- [Documentation générale du projet](../README.md)
