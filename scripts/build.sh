#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STATIC_DIR="$ROOT/backend/documind-ai/src/main/resources/static"

echo "==> Building React frontend"
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  npm ci
fi
npm run build

echo "==> Copying frontend build into backend static resources"
rm -rf "$STATIC_DIR"
mkdir -p "$STATIC_DIR"
cp -R "$ROOT/frontend/dist/." "$STATIC_DIR/"

echo "==> Building Spring Boot jar"
cd "$ROOT/backend/documind-ai"
mvn clean package

echo "==> Done: java -jar $ROOT/backend/documind-ai/target/documind-ai-1.0.0.jar"
