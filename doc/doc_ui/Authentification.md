# Écrans d’authentification

## État de l’intégration

`App.tsx` affiche l’écran de connexion lorsque le navigateur ne possède pas le
cookie UI `sessionActive=true`. Les écrans du dashboard ne sont rendus qu’avec
ce marqueur. L’API n’accorde toutefois pas l’accès sur la base de ce cookie UI :
le backend valide le cookie de session Better Auth via son middleware.

Après une connexion réussie, `LoginPage` pose le marqueur `sessionActive=true`
et la navigation peut afficher les écrans. Ce marqueur ne contient pas le
jeton/session Better Auth. La session réelle reste gérée par Better Auth et est
envoyée avec les requêtes Axios grâce à `withCredentials: true`.

## Connexion (`LoginPage`)

L’écran de connexion comprend une zone de présentation de LogSight et un
formulaire avec:

- adresse e-mail (validation HTML `email`);
- mot de passe et bouton afficher/masquer;
- option « Remember me », activée par défaut;
- bouton « Forgot password? » ouvrant le dialogue de réinitialisation;
- états de chargement, erreur et succès.

À la soumission, le composant envoie `email`, `password` et `rememberMe` à
`POST /api/auth/sign-in/email`. Si la réponse expose `twoFactorRedirect`, un
message indique qu’une authentification à deux facteurs est requise. Aucun
écran de saisie du second facteur n’est implémenté dans ce composant.

Les erreurs Axios utilisent, dans l’ordre, `response.data.message`,
`response.data.error`, puis un message générique. Une erreur JavaScript standard
affiche son message, sinon le message générique est utilisé.

## Réinitialisation (`ForgetPassword`)

Le dialogue comporte trois étapes:

1. **Adresse e-mail** — préremplie avec l’adresse du formulaire de connexion.
   La demande envoie `email` et `redirectTo: window.location.origin` à
   `POST /api/auth/request-password-reset`.
2. **Code** — après une réponse réussie à la demande, le composant affiche un
   message neutre (« If an account exists… »), puis demande le jeton reçu par
   e-mail. Le bouton Continue change d’étape sans vérifier le jeton auprès du
   serveur.
3. **Nouveau mot de passe** — le composant exige au moins huit caractères et
   vérifie l’égalité des deux saisies côté client. Il transmet `token` (nettoyé
   avec `trim()`) et `newPassword` à `POST /api/auth/reset-password`.

Le jeton est validé lors de la soumission finale par l’API. En cas de succès, le
dialogue se ferme et l’écran de connexion affiche un message de confirmation.
Des contrôles permettent de revenir à l’étape précédente ou d’utiliser une
autre adresse.

Le dialogue expose les attributs ARIA `role="dialog"`, `aria-modal`,
`aria-labelledby` et `aria-describedby`. Un clic sur le fond le ferme si une
requête n’est pas en cours; le bouton de fermeture est également désactivé
pendant les requêtes.

## Limites

- Le marqueur `sessionActive` n’est pas une preuve d’authentification côté
  serveur. Les opérations API restent protégées par validation de session
  Better Auth.
- Le bouton `Sign out` du pied de page n’est pas relié à un parcours de
  déconnexion dans les écrans décrits.
- L’envoi réel d’e-mails de réinitialisation dépend de la configuration du
  backend; voir [Authentication.md](../doc_api/Authentication.md).
