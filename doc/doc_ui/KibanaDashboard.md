# Dashboard Kibana intégré

## Page frontend

Le hash `#kibana` rend
[KibanaDashboard.tsx](../../app/Monitoring-frontend/src/pages/Kibana/KibanaDashboard.tsx).
La page utilise la barre de navigation et le pied de page LogSight, puis affiche
un iframe vers le dashboard Kibana avec l'identifiant :

```text
logsight-operations-overview
```

L'URL locale configurée dans le composant est :

```text
http://localhost:5601/app/dashboards#/view/logsight-operations-overview?embed=true&_g=%28%29&hide-filter-bar=true
```

Kibana doit donc être démarré et accessible depuis le navigateur sur le port
5601. Si l'application est consultée depuis une autre machine, `localhost`
désigne cette machine cliente; l'URL de l'iframe doit alors être changée pour
utiliser un nom d'hôte ou une adresse IP accessible.

## Contenu du dashboard

Le saved object Kibana comprend des cartes de synthèse et des visualisations
opérations/commerce, notamment :

- volume de logs et évolution temporelle;
- répartition des logs par niveau, statut et environnement;
- activité par service, type d'événement, pays et produit;
- montant moyen par devise;
- erreurs par pays et échecs de paiement dans le temps.

La mise en page a été réorganisée pour remplir la grille sans rangées
incomplètes. Les visualisations utilisent des légendes, des couleurs par série
et des étiquettes adaptées (notamment valeurs et pourcentages sur les diagrammes
circulaires).

## Données et déploiement

Les panneaux lisent les données depuis le data view correspondant au motif
`logs-ecom-*`. L'iframe n'envoie pas de requête Elasticsearch depuis React : le
contenu et ses visualisations sont servis par Kibana.

Le dashboard et ses visualisations sont enregistrés dans l'instance Kibana; les
saved objects ne sont pas actuellement exportés dans le dépôt. Pour reproduire
le dashboard sur une autre instance, exporter puis importer les saved objects
Kibana et vérifier que le data view, les mappings et les index existent sur la
cible. Le lien dans le composant est actuellement spécifique au développement
local.

La configuration ELK actuelle est destinée au développement local. Avant de
rendre le dashboard accessible hors de cet environnement, configurer
l'authentification, les autorisations et une URL de déploiement appropriée.
