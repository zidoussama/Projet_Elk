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
dialogue demande le code à six chiffres de l’application d’authentification.
Le code est envoyé par
`POST /api/auth/two-factor/verify-totp`. Le marqueur de navigation
`sessionActive=true` et la redirection vers le dashboard ne sont appliqués
qu’après la vérification réussie. Le dialogue de connexion ne propose pas de
code de récupération.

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
- La déconnexion du menu de compte appelle Better Auth, retire le marqueur
  `sessionActive` et vide le cache TanStack Query.
- Le menu de compte obtient le nom, l’adresse e-mail, l’image et le rôle du
  compte via l’API de session; ces valeurs ne sont pas uniquement des exemples
  statiques.
- L’envoi réel d’e-mails de réinitialisation dépend de la configuration du
  backend; voir [Authentication.md](../doc_api/Authentication.md).
- Après un changement de mot de passe réussi, le backend crée une notification
  dans l’application. Il n’envoie pas de courriel de confirmation de
  changement.

## Changement du mot de passe temporaire

Lorsque `get-session` retourne `mustChangePassword=true`, `App.tsx` remplace
la route courante par `#change-password` et rend
`TemporaryPasswordChangePage`. Cette page utilise
`POST /api/auth/change-password`, exige un nouveau mot de passe conforme à la
politique et peut révoquer les autres sessions. Après succès, le frontend
retourne au dashboard.
