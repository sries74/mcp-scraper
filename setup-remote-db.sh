#!/bin/bash

# Upload migration to VPS and execute
echo "Uploading migration file to VPS..."
scp -P 22122 migrations/001_init_schema.sql scott@195.26.250.232:/tmp/

echo "Creating database and running migration..."
ssh -p 22122 scott@195.26.250.232 << 'EOF'
  # Create database
  sudo -u postgres psql -c "CREATE DATABASE mcp_scraper;"
  
  # Run migration
  sudo -u postgres psql -d mcp_scraper -f /tmp/001_init_schema.sql
  
  # Clean up
  rm /tmp/001_init_schema.sql
  
  # Verify tables
  sudo -u postgres psql -d mcp_scraper -c "\dt"
EOF

echo "Database setup complete!"
