# CI/CD

This file describes the CI/CD files prepared for Dawood.
Nothing here was pushed to GitHub. No workflow was run on GitHub.

## What was prepared

| File | Job |
|------|-----|
| `.github/workflows/ci.yml` | lint, typecheck, tests, build, image build, Helm template check |
| `.github/workflows/deploy.yml` | staging and production deploy jobs. Both jobs use `if: false` and do not run |
| `apps/api/Dockerfile` | API image |
| `apps/web/Dockerfile` | web image |

## Defaults copied

| Source | What was copied |
|--------|-----------------|
| `/Volumes/Work/Business/fixit/.github/workflows/ci.yml` | pnpm 10.15.0, Node 22, Postgres 16 service, `pnpm install --frozen-lockfile`, lint / typecheck / test / build order |
| `/Volumes/Work/Business/fixit/apps/api/Dockerfile` | Node 22 Alpine, pnpm workspace build, non-root runtime user, health check |
| `/Volumes/Work/Lebara/lebara_website_frontend/Dockerfile` | nginx runtime for the web app |

Lebara app repos use Jenkins (`Jenkinsfile` + `lebara-shared`), not GitHub Actions.
Mismar uses a private reusable workflow (`MisMarApp/custom-actions`) that is not on this Mac.
Those two pipelines were not copied.

## Jobs in `ci.yml`

1. **Lint** — TEMPORARY. Dawood has no `lint` script and no ESLint config. The job prints that gap and continues.
2. **Typecheck** — `tsc --noEmit` for shared-kernel, contracts, API, and web.
3. **Tests** — `pnpm test:api`.
4. **Build** — `pnpm build`.
5. **Image build** — `docker build` for API and web. Images are not pushed.
6. **Helm template** — renders staging and production charts. Does not talk to a cluster.

## Deploy jobs

`deploy.yml` is manual (`workflow_dispatch`) and every job has `if: false`.
A deploy cannot start until that guard is removed and credentials exist.

## Secrets needed later

These values are not in git. The user must add them in GitHub and in the cluster.

| Name | Where | Purpose |
|------|--------|---------|
| GitHub login / repo remote | GitHub | Push this repo. Local git has no remote |
| `GITHUB_TOKEN` | GitHub Actions | Default token after the repo is connected |
| Image registry login | GitHub + cluster | Push images. Registry URL is still `replace-me/...` |
| `docker-secret` | Kubernetes | Image pull secret. Name copied from lebara-charts |
| `staging-dawood-api-secrets` | Kubernetes | Must contain `DATABASE_URL` and `JWT_SECRET` |
| GCP auth for `sarjy-511314` | GitHub / user machine | Needed only after cost approval |

Do not paste secret values into chat or into git.

## What is still missing

- No lint tool in the Dawood app
- No GitHub remote on the local repo
- No confirmed container registry
- No confirmed GKE cluster, region, or DNS names
- Staging cloud work still needs a cost estimate and explicit approval
- Production stays undeployed
