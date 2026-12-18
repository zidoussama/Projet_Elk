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
20 résultats par page côté backend.

Les réponses complètes, filtres et règles de recherche sont documentés dans
[LogSearchRoute.md](../doc_api/LogSearchRoute.md). Les recherches récentes
affichées sur cette page sont stockées côté navigateur dans `localStorage`; il
n’existe pas de synchronisation de cette liste locale.

## Historique persistant

La page `#history` utilise `GET /api/logs/search-history?page=...` pour afficher
les critères sauvegardés du compte courant. Après une recherche réussie,
`POST /api/logs/search-history` enregistre ou met à jour ses critères et le
nombre de résultats. L’API expose aussi
`POST /api/logs/search-history/:id/run` et
`DELETE /api/logs/search-history`; le contrôle de suppression n’est pas présent
dans l’interface actuelle.

La page Search garde en parallèle jusqu’à cinq recherches récentes dans
`localStorage` sous la clé `logsight.recent-searches`. Cette liste locale est
distincte de l’historique persistant. Voir
[Recherche et historique](Recherche-et-historique.md) et
[l’API d’historique](../doc_api/SearchHistoryRoute.md).

## Notifications

Le centre dans l’AppBar appelle les endpoints `GET /api/notifications`,
`GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`,
`GET /api/notifications/settings`, `PATCH /api/notifications/settings`,
`PATCH /api/notifications/read-all` et `DELETE /api/notifications/:id`.
L’application ouvre également une connexion Socket.IO authentifiée par la
session Better Auth pour recevoir les nouveaux événements et changements d’état.
Les notifications et préférences sont associées à l’utilisateur connecté. Les
préférences filtrent les événements temps réel; elles ne suppriment pas les
notifications enregistrées dans l’historique.

Les appels HTTP et événements socket sont détaillés dans
[NotificationRoutes.md](../doc_api/NotificationRoutes.md) et
[Notifications](Notifications.md).

## Endpoints consommés par l’authentification

| Méthode et chemin | Données envoyées | Appelé par |
| --- | --- | --- |
| `POST /api/auth/sign-in/email` | `email`, `password`, `rememberMe` | Connexion |
| `POST /api/auth/request-password-reset` | `email`, `redirectTo` | Demande de réinitialisation |
| `POST /api/auth/reset-password` | `token`, `newPassword` | Enregistrement du nouveau mot de passe |

Après le premier mot de passe temporaire, `TemporaryPasswordChangePage`
utilise:

| Méthode et chemin | Données envoyées | Appelé par |
| --- | --- | --- |
| `POST /api/auth/change-password` | `currentPassword`, `newPassword`, `revokeOtherSessions` | Changement temporaire ou volontaire |
| `POST /api/auth/sign-out` | aucun corps | Boutons de déconnexion |
| `GET /api/auth/list-sessions` | aucun corps | Gestion des sessions actives |
| `POST /api/auth/revoke-session` | `token` | Révocation d’une session |
| `POST /api/auth/revoke-other-sessions` | aucun corps | Révocation des autres sessions |

## Administration des comptes

La page `#admin-users` utilise les routes:

| Méthode et chemin | Données | Usage |
| --- | --- | --- |
| `GET /api/admin/users/roles` | aucun corps | Rôles assignables et droit de réémission |
| `POST /api/admin/users` | `email`, `role` | Provisionner un Analyst ou, pour un Super Admin, un Admin |
| `POST /api/admin/users/temporary-password` | `email` | Réémission réservée au Super Admin |

Le frontend masque les opérations non autorisées selon la réponse
`/roles`, mais le backend reste la source d’autorisation effective. Les mots
de passe temporaires ne sont jamais renvoyés au navigateur; ils sont envoyés
par SMTP au destinataire configuré.

## Cache et actualisation

TanStack Query utilise les clés `['dashboard', 'stats']` et
`['dashboard', 'latest-logs']`. Chaque requête est relancée toutes les 30
secondes. Le bouton Refresh appelle `refetch()` sur les deux requêtes en
parallèle. L’état d’erreur est conservé séparément pour les statistiques et les
logs afin que l’échec d’une requête puisse être affiché dans sa section.

La page de l’historique persistant utilise une clé de requête par numéro de
page. Le socket de notification met à jour la cloche et la liste affichée sans
attendre un rafraîchissement périodique.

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
