# API et modèle de données du frontend

## Client HTTP et authentification

`src/api/axios.ts` définit une instance Axios commune avec:

- `baseURL: '/api'`;
- `withCredentials: true` pour inclure les cookies de session;
- `Content-Type: application/json`;
- un délai maximal de 10 secondes.

En développement, Vite transmet `/api` à `http://localhost:3000`. Les appels
applicatifs nécessitent un cookie de session Better Auth valide. Le client ne
fabrique pas d’en-tête Bearer et ne traite pas le cookie UI `sessionActive`
comme un justificatif pour l’API.

## Statistiques et logs récents du dashboard

### `GET /api/dashboard/stats`

Appelé par `getDashboardStats()`. Le résultat attendu est
`DashboardStatsResponse`:

| Propriété | Type | Utilisation |
| --- | --- | --- |
| `totalLogs` | `number` | Total de logs indexés |
| `logsToday` | `number` | Logs du jour UTC |
| `errorLogs` | `number` | Nombre de logs de niveau ERROR |
| `criticalLogs` | `number` | Nombre de logs CRITICAL |
| `errorCriticalLogs` | `number` | Somme des erreurs et critiques |
| `importedFiles` | `number` | Nombre de fichiers enregistrés |
| `hourlyEvolution` | tableau de `{ hour: string \| null; count: number }` | Série temporelle |
| `levelDistribution` | tableau de `{ level: string; count: number }` | Diagramme par niveau |

### `GET /api/logs/search?page=1&sort=desc`

Appelé par `getLatestDashboardLogs()`. Le frontend attend une réponse avec
`page`, `size`, `total`, `results` et `services`. Chaque résultat peut fournir
`@timestamp` ou `timestamp`, ainsi que `level`, `service` et `message`. Le
dashboard affiche au plus six éléments de `results`.

## Recherche de logs

`searchLogs()` appelle `GET /api/logs/search` avec les filtres texte, niveau,
service, dates, page et ordre de tri. La page Search utilise aussi la propriété
`services` de la réponse pour remplir le filtre Service. La recherche retourne
au plus 50 résultats par page.

Les réponses complètes, filtres et règles de recherche sont documentés dans
[LogSearchRoute.md](../doc_api/LogSearchRoute.md). Les recherches récentes
affichées sur cette page sont stockées côté navigateur dans `localStorage`; il
n’existe pas actuellement d’API d’historique.

## Endpoints consommés par l’authentification

| Méthode et chemin | Données envoyées | Appelé par |
| --- | --- | --- |
| `POST /api/auth/sign-in/email` | `email`, `password`, `rememberMe` | Connexion |
| `POST /api/auth/request-password-reset` | `email`, `redirectTo` | Demande de réinitialisation |
| `POST /api/auth/reset-password` | `token`, `newPassword` | Enregistrement du nouveau mot de passe |

## Cache et actualisation

TanStack Query utilise les clés `['dashboard', 'stats']` et
`['dashboard', 'latest-logs']`. Chaque requête est relancée toutes les 30
secondes. Le bouton Refresh appelle `refetch()` sur les deux requêtes en
parallèle. L’état d’erreur est conservé séparément pour les statistiques et les
logs afin que l’échec d’une requête puisse être affiché dans sa section.

## Types

Les types sont organisés avec les fonctionnalités qui les utilisent:

- [Dashboard](../../app/Monitoring-frontend/src/pages/dashboard/types.ts):
  statistiques, métriques et évolution;
- [Recherche](../../app/Monitoring-frontend/src/pages/SearchLogs/types.ts):
  paramètres de requête et réponse Elasticsearch;
- [Fichiers](../../app/Monitoring-frontend/src/pages/files/types.ts):
  entité fichier et paramètres/réponse de la liste;
- [Téléversement](../../app/Monitoring-frontend/src/pages/fileupload/types.ts):
  prévisualisation et réponse du téléversement;
- [Navigation partagée](../../app/Monitoring-frontend/src/pages/components/types.ts):
  propriétés AppBar et éléments du menu.

Ils décrivent les formes attendues côté frontend; ils ne valident pas à eux seuls
le JSON reçu à l’exécution.
