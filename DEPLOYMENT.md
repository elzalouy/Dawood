# Deployment

This file describes the Kubernetes files prepared for Dawood.
No cluster command was run. No cloud resource was created. Production is not deployed.

## What was prepared

| Path | Role |
|------|------|
| `helm/dawood-api/` | Helm chart for the NestJS API |
| `helm/dawood-web/` | Helm chart for the React web app |
| `helm/dawood-api/values-staging.yaml` | Staging API values |
| `helm/dawood-web/values-staging.yaml` | Staging web values |
| `helm/dawood-api/values-production.yaml` | Production API values. Prepared only |
| `helm/dawood-web/values-production.yaml` | Production web values. Prepared only |
| `helm/deploy.sh` | Deploy helper. It refuses to run Helm |

## Defaults copied

Helm layout and values keys were copied from:

- `/Volumes/Work/Lebara/lebara-charts/customer-channels/proxy-api`
- `/Volumes/Work/Lebara/lebara-charts/customer-channels/billing-history-api`
- `/Volumes/Work/Lebara/lebara-charts/customer-channels/lebara-frontend`
- `/Volumes/Work/Lebara/lebara-charts/deploy_customer_channels.sh`

Copied defaults:

| Item | Value |
|------|--------|
| Chart files | `Chart.yaml`, `values.yaml`, `values-<env>.yaml`, `templates/`, `configs/env_vars/` |
| Workload | Deployment, 1 replica, history limit 3, pull policy Always |
| Service | ClusterIP |
| Ingress class | nginx. Ingress stays **disabled** until real DNS names exist |
| Image pull secret name | `docker-secret` (created in the cluster by hand) |
| API resources | requests 100m / 400Mi, limits 250m / 700Mi (from proxy-api staging) |
| Web resources | requests 100m / 112Mi, limits 250m / 250Mi (from lebara-frontend staging) |
| Staging names | `staging-dawood-api`, `staging-dawood-web` |
| Production names | `dawood-api`, `dawood-web` |
| API ports | container 3000, service 80 (from proxy-api) |
| Web ports | container 80, service 80 (from lebara-frontend) |

## Secrets stay out of git

Lebara charts store some passwords in `configs/env_vars/*.yml`.
That pattern was **not** copied.

Dawood API reads:

- non-secret values from `configs/env_vars/<env>.yml`
- `DATABASE_URL` and `JWT_SECRET` from a Kubernetes Secret

| Environment | Secret name |
|-------------|-------------|
| Staging | `staging-dawood-api-secrets` |
| Production | `dawood-api-secrets` |

Create the staging secret only after a cluster exists. Example (do not run until then):

```bash
kubectl -n staging-dawood create secret generic staging-dawood-api-secrets \
  --from-literal=DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/dawood?schema=public' \
  --from-literal=JWT_SECRET='replace-with-a-long-secret'
```

## Placeholders marked TEMPORARY

These values were not found on this Mac for Dawood. They are temporary.

| Item | Temporary value |
|------|-----------------|
| Image registry | `replace-me/dawood-api`, `replace-me/dawood-web` |
| Staging namespace | `staging-dawood` |
| Staging hosts | `dawood.staging.example.invalid` |
| Production hosts | `dawood.example.invalid` |
| GCP project for later staging | `sarjy-511314` (from project docs). Region, cluster, and Cloud SQL are not confirmed |

## Database and migrate

The web container resolves the API Service name at start. Create the API Service before the web Deployment, or the web pod will restart until that name exists.

The charts do not create PostgreSQL or Cloud SQL.
Apply Prisma migrate as a separate step after the database exists:

```bash
pnpm exec prisma migrate deploy --schema prisma/schema.prisma
```

Do not seed staging with the local demo password.

## What the user still must provide

1. Cost estimate and explicit approval before any staging resource on `sarjy-511314`
2. GitHub remote and login
3. Container registry and image names
4. Cluster access
5. Real DNS names and TLS secret, if Ingress is turned on
6. Database URL and JWT secret, stored outside git
7. A decision to leave production undeployed

## Checks that are safe now

These commands do not deploy:

```bash
helm template dawood-api helm/dawood-api --values helm/dawood-api/values-staging.yaml
helm template dawood-web helm/dawood-web --values helm/dawood-web/values-staging.yaml
docker build -f apps/api/Dockerfile -t dawood-api:local .
docker build -f apps/web/Dockerfile -t dawood-web:local .
```
