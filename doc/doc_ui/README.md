# Documentation de l’interface LogSight

Cette documentation décrit le frontend présent dans
`app/Monitoring-frontend`. L’application utilise des hashes (`#...`) pour
sélectionner ses écrans dans `App.tsx`; elle n’utilise pas React Router.

## Parcours de lecture

| Document | Contenu |
| --- | --- |
| [Architecture et démarrage](Architecture.md) | Montage React, routes par hash, structure et commandes |
| [Dashboard](Dashboard.md) | Statistiques, graphiques et actions de l’écran principal |
| [Authentification](Authentification.md) | Connexion, vérification 2FA, session et réinitialisation |
| [API et données](API-et-donnees.md) | Client HTTP, recherche persistante, notifications et session |
| [Recherche et historique](Recherche-et-historique.md) | Recherche Elasticsearch, historique local et historique persistant |
| [Centre de notifications](Notifications.md) | Badge, popup, actions et mises à jour temps réel |
| [Dashboard Kibana](KibanaDashboard.md) | Page iframe, adresse locale et export/import du dashboard |
| [Styles et livraison](Styles-et-livraison.md) | CSS, responsive, Vite et déploiement |
| [API et données](API-et-donnees.md) | API du dashboard, fichiers, recherche, notifications et comptes |

## Routes actuellement rendues

| Hash | Écran |
| --- | --- |
| vide, `#` ou `#dashboard` | Dashboard |
| `#login` | Connexion si le marqueur UI de session est absent |
| `#upload` | Import de fichier |
| `#files` | Liste des fichiers |
| `#search` | Recherche des logs |
| `#history` | Historique persistant des recherches de l’utilisateur |
| `#kibana` | Dashboard Kibana intégré |
| `#settings` | Informations personnelles |
| `#password-security` | Mot de passe et sécurité 2FA |
| `#notification-settings` | Préférences des alertes en temps réel |
| `#sessions` | Sessions actives |
| `#change-password` | Changement du mot de passe temporaire |
| `#admin-users` | Provisionnement des comptes, réservé aux administrateurs |

Les routes applicatives ne sont affichées que si le navigateur a le cookie
`sessionActive=true`. Ce cookie est un marqueur de navigation côté client; il ne
remplace pas la session Better Auth vérifiée par le backend pour les API.
L’historique conserve les recherches côté serveur par utilisateur; le panneau
« Recent searches » de la page Search conserve aussi une liste locale distincte.
Le hash `#metrics` est visible dans la navigation, mais n’est pas routé et
aboutit à la page 404.

## Sources principales

- [Application React](../../app/Monitoring-frontend/src/App.tsx)
- [Initialisation React](../../app/Monitoring-frontend/src/main.tsx)
- [Sources du frontend](../../app/Monitoring-frontend/src)
- [Documentation générale du projet](../README.md)
