# Architecture et démarrage du frontend

## Rôle

Le frontend `app/Monitoring-frontend` est une application monopage React écrite
en TypeScript. Elle est construite avec Vite. `App.tsx` sélectionne les écrans
en fonction du hash courant et du marqueur de session UI.

## Initialisation de l’application

1. `index.html` fournit l’élément `#root` et charge `/src/main.tsx`.
2. `main.tsx` crée un `QueryClient`, monte React en mode `StrictMode` et enveloppe
   l’application dans `QueryClientProvider`.
3. `App.tsx` importe les styles globaux de `App.css`, écoute `hashchange` et
   sélectionne l’écran à rendre.
4. Les pages assemblent l’en-tête, leur contenu et le pied de page.

La navigation est basée sur les hashes; aucun routeur React Router n’est utilisé
par ces écrans.

## Routes

| Hash | Écran |
| --- | --- |
| vide, `#` ou `#dashboard` | Dashboard |
| `#login` | Connexion si le marqueur UI `sessionActive=true` est absent |
| `#upload` | Import de fichier |
| `#files` | Liste de fichiers |
| `#search` | Recherche et recherches récentes |
| `#history` | Historique persistant des recherches |
| `#kibana` | Dashboard Kibana intégré |
| `#settings` | Paramètres des informations personnelles |
| `#password-security` | Paramètres du mot de passe et de la 2FA |
| `#notification-settings` | Préférences des alertes en temps réel |
| `#sessions` | Gestion des sessions |
| `#change-password` | Changement obligatoire du mot de passe temporaire |
| `#admin-users` | Provisionnement des comptes pour les administrateurs |

Si le marqueur client `sessionActive` est absent, l’application rend l’écran de
connexion quel que soit le hash courant. Le backend vérifie séparément le cookie
Better Auth pour chaque API protégée; le marqueur client n’autorise pas les
requêtes serveur. Le hash `#metrics` est visible dans l’AppBar, mais n’est pas
pris en charge et aboutit à la page 404.

## Structure des sources

| Chemin | Responsabilité |
| --- | --- |
| `src/main.tsx` | Montage React et fournisseur TanStack Query |
| `src/App.tsx` | Composant racine; sélection des écrans par hash |
| `src/api/axios.ts` | Instance Axios commune et options HTTP |
| `src/api/api.ts` | Fonctions de lecture des statistiques, fichiers, recherche et historique |
| `src/api/notifications.ts` | Fonctions HTTP du centre et des préférences de notifications |
| `src/api/notificationSocket.ts` | Connexion Socket.IO du navigateur |
| `src/pages/dashboard/dashboard.tsx` | Écran principal de supervision |
| `src/pages/SearchLogs/SearchLog.tsx` | Filtres, résultats et historique récent local |
| `src/pages/SearchHistory/SearchHistoryPage.tsx` | Historique persistant et relance de recherche |
| `src/pages/Kibana/KibanaDashboard.tsx` | Intégration de Kibana par iframe |
| `src/pages/fileupload/fileuploadpage.tsx` | Écran de téléversement |
| `src/pages/files/filespage.tsx` | Liste et actions sur les fichiers |
| `src/pages/components/appbar.tsx` | Marque et navigation |
| `src/pages/components/footer.tsx` | Pied de page |
| `src/pages/components/types.ts` | Types partagés des propriétés de l’AppBar et des éléments de navigation |
| `src/pages/auth/LoginPage.tsx` | Formulaire de connexion |
| `src/pages/auth/2FAPage.tsx` | Dialogue de vérification TOTP au login |
| `src/pages/auth/ForgetPassword.tsx` | Dialogue de réinitialisation, appelé par LoginPage |
| `src/pages/components/notification.tsx` | Badge, popup et actions de notification |
| `src/pages/Settings/Notifications/NotificationSettingsPage.tsx` | Préférences des alertes temps réel |
| `src/pages/Settings/` | Informations personnelles, sécurité, notifications et sessions |
| `src/pages/dashboard/types.ts` | Types des métriques et réponses du dashboard |
| `src/pages/SearchLogs/types.ts` | Types de la requête, des résultats et de la réponse de recherche |
| `src/pages/files/types.ts` | Types partagés par la liste des fichiers et l’entité fichier téléversé |
| `src/pages/fileupload/types.ts` | Types propres aux réponses de prévisualisation et téléversement |
| `src/index.css`, `src/App.css`, styles des pages | Styles globaux et styles d’écran |

Les types spécifiques sont placés avec leur fonctionnalité. Les contrats du
client API importent ces types; le modèle `UploadedFile` reste partagé entre la
liste des fichiers et le téléversement, tandis que les réponses propres à
l’import sont définies dans `fileupload/types.ts`.

Les icônes visibles viennent principalement de `lucide-react`.

## Données du dashboard

Le hook `useDashboardData` lance deux requêtes indépendantes avec TanStack Query:

- `['dashboard', 'stats']` pour les statistiques;
- `['dashboard', 'latest-logs']` pour les événements récents.

Les deux requêtes se répètent toutes les 30 secondes. Le bouton Refresh relance
les deux. La gestion des erreurs et des états de chargement est décrite dans
[Dashboard](Dashboard.md).

## Développement et commandes

Depuis `app/Monitoring-frontend`:

```sh
npm install
npm run dev
npm run build
npm run lint
npm run preview
```

Le script `build` exécute la compilation TypeScript (`tsc -b`) puis la génération
de l’application par Vite. `lint` lance ESLint. Le serveur Vite proxifie `/api`
et `/socket.io` vers le backend, avec la prise en charge WebSocket.

## Dépendances d’interface notables

- React et React DOM pour l’interface.
- TanStack Query pour les requêtes et leur actualisation.
- Axios pour les appels HTTP.
- Recharts pour les graphiques du dashboard.
- Lucide React pour les icônes.
- Tailwind CSS est intégré au pipeline Vite et importé par les feuilles CSS;
  la mise en page documentée repose aussi sur des règles CSS écrites dans le
  projet.
