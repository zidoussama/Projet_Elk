# LogSight documentation

This folder contains the current documentation for the LogSight application and
its ELK data pipeline.

## Application overview

- [Current implementation](doc_api/CurrentImplementation.md) — application
  components, data flow, implemented features, and known gaps.
- [Backend routes](doc_api/RouteDocumentation.md) — custom API route catalog and
  authentication requirements.
- [Backend authentication](doc_api/Authentication.md) — Better Auth setup,
  session cookies, API middleware, and local API usage.
- [UI documentation index](doc_ui/README.md) — frontend architecture, screens,
  and data flow.
- [Log search and recent searches](doc_ui/Recherche-et-historique.md) — search
  controls, query behavior, and the current browser-only recent-search history.
- [Kibana dashboard integration](doc_ui/KibanaDashboard.md) — embedded dashboard
  route, required local services, and saved-object portability.

## ELK pipeline

- [Pipeline implementation report](doc_api/PiplineDoc.md) — Docker Compose,
  Logstash pipelines, index template, and test procedure.
- [Log search API](doc_api/LogSearchRoute.md) — Elasticsearch search filters,
  pagination, response shape, and authentication.
- [Dashboard statistics API](doc_api/DashboardStatsRoute.md) — dashboard
  aggregation endpoint.
- [API documentation index](doc_api/RouteDocumentation.md) — all custom route
  references.

## Current implementation caveats

- The Kibana dashboard is stored as a Kibana saved object in the local Kibana
  instance; it is not currently exported into this repository.
- Recent searches on the Search page are stored in the browser's local storage,
  not in a backend history collection. A persistent per-user history page is not
  implemented yet.
- The frontend navigation includes `History` and `metrics` links, but the
  application router does not currently implement those destinations.
- `/api/logs/stream` currently has no session-authentication middleware, unlike
  the other listed custom API routes.
- The local ELK Compose setup disables Elasticsearch security and is for local
  development only.
