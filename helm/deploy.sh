#!/bin/bash
# Copied from /Volumes/Work/Lebara/lebara-charts/deploy_customer_channels.sh
# This script is prepared only. Do not run it until credentials, cost approval,
# image registry, and cluster access exist.
#
# Usage: ./helm/deploy.sh <env>
#   <env>  staging | production
# Production must stay undeployed in this phase.

set -euo pipefail

ENV="${1:?usage: $0 <env>}"
if [ "$ENV" = "production" ]; then
  echo "Production is prepared only. Refusing to deploy."
  exit 1
fi
if [ "$ENV" != "staging" ]; then
  echo "Unknown env: $ENV"
  exit 1
fi

NAMESPACE="${ENV}-dawood"
ROOT="$(cd "$(dirname "$0")" && pwd)"

for SERVICE in dawood-api dawood-web; do
  VALUES="$ROOT/$SERVICE/values-$ENV.yaml"
  if [ ! -f "$VALUES" ]; then
    echo "Skipping $SERVICE — $VALUES does not exist."
    continue
  fi
  echo "Would deploy $SERVICE to $NAMESPACE with $VALUES"
  echo "Refusing to run helm upgrade. This prepare-only script does not deploy."
done
