#!/bin/bash

# Load environment variables if .env exists
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

# Ensure critical variables are set
DB_USER=${DB_USER:-postgres}
DB_NAME=${DB_NAME:-mcp_scraper}
DB_PASSWORD=${DB_PASSWORD:-postgres}

echo "Starting database with Docker Compose..."
docker compose up -d

echo "Waiting for PostgreSQL to be ready..."
until docker compose exec -T postgres pg_isready -U "$DB_USER"; do
  echo "Waiting for database..."
  sleep 2
done

echo "Running migrations..."
# We use docker compose exec to run psql inside the container
# This avoids needing psql installed on the host
cat migrations/001_init_schema.sql | docker compose exec -T postgres psql -U "$DB_USER" -d "$DB_NAME"

echo "Database setup complete!"
