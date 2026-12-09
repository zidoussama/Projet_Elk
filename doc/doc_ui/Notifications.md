# Centre de notifications

Le centre de notifications est intégré à l'AppBar et disponible sur les écrans
qui affichent cette barre. Il présente les notifications du compte actuellement
connecté; les données ne sont pas partagées entre comptes.

## Comportement de l'interface

- La cloche affiche le nombre de notifications non lues; l'étiquette visuelle
  est plafonnée à `99+`.
- À l'ouverture, le panneau charge les dix notifications les plus récentes et
  le nombre non lu.
- Une notification peut être marquée comme lue ou supprimée. « Mark all read »
  traite toutes les notifications non lues du compte.
- Les notifications ayant un lien interne sûr sont cliquables; les liens
  externes ne sont pas rendus comme des liens de navigation.
- Les erreurs de chargement et d'action sont affichées dans le panneau, avec
  une action Retry lorsque le chargement échoue.
- Le panneau se ferme au clic extérieur ou avec la touche Escape.

## Temps réel

Le frontend ouvre une connexion Socket.IO avec les cookies de session. Le
backend valide la session Better Auth et diffuse les nouveaux éléments,
changements de lecture, lectures globales et suppressions à la salle privée de
l'utilisateur. Les événements HTTP et socket sont décrits dans
[NotificationRoutes.md](../doc_api/NotificationRoutes.md).

Les préférences dans les paramètres du compte contrôlent les alertes poussées
en temps réel par catégorie. Les notifications restent enregistrées et
consultables dans l'historique même si leur catégorie est désactivée; elles ne
sont pas rejouées sur Socket.IO lorsque l'option est réactivée.

En développement, Vite proxifie `/socket.io` vers le backend et prend en charge
les upgrades WebSocket. Le serveur Nginx frontend ne fournit pas ce proxy en
production; l'infrastructure de déploiement doit router ce chemin vers le
backend.

## Événements actuellement produits

Le backend crée des notifications pour un changement de mot de passe réussi et
les transitions réussies d'activation/désactivation de la 2FA. Le modèle accepte
aussi des types d'événements d'import, de logs critiques et d'état système,
mais leurs producteurs ne sont pas encore reliés aux flux correspondants.
L'envoi par e-mail de notifications n'est pas implémenté.
