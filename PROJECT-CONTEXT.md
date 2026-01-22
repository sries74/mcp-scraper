# MCP Scraper - Project Context

**Created:** 2026-01-21  
**Status:** Ready for VPS deployment  
**Next Step:** Database setup and first test run

---

## Project Overview

An automated web scraper that collects MCP (Model Context Protocol) server data from https://mcp.so and stores it in a PostgreSQL database with full relational structure.

### Key Features
- Scrapes latest MCP servers sorted by date (for easy weekly updates)
- Extracts: name, author, created date, categories, tags, tools, config, documentation sections
- Stores in PostgreSQL with proper relationships (servers, tools, categories, tags)
- Smart upsert logic - updates existing, inserts new
- Retry logic with exponential backoff (3 attempts)
- Concurrent batching (5 servers at a time)
- Comprehensive error logging

---

## Current Project State

### ✅ Completed

1. **Architecture & Design**
   - Full design document: `../Skills/Skill-Docs/2026-01-21-mcp-scraper-design.md`
   - Web scraping skill (global): `../Skills/.agent/skills/web-scraping/SKILL.md`

2. **Database Schema** (`migrations/001_init_schema.sql`)
   - 6 tables: servers, tools, categories, tags, server_categories, server_tags
   - Proper indexes for performance
   - M:N relationships via junction tables

3. **Core Modules**
   - ✅ `src/config.js` - Configuration management
   - ✅ `src/database.js` - PostgreSQL operations with upserts
   - ✅ `src/parser.js` - Data extraction & transformation
   - ✅ `src/scraper.js` - Playwright browser automation
   - ✅ `src/index.js` - Main orchestrator with retry logic

4. **Supporting Files**
   - ✅ `package.json` - Dependencies and scripts
   - ✅ `.env.example` - Environment variable template
   - ✅ `.gitignore` - Proper exclusions
   - ✅ `README.md` - Complete documentation

5. **Dependencies Installed**
   - ✅ playwright, pg, dotenv
   - ✅ Chromium browser

### ⏳ Not Yet Done

1. **Database Setup** - CRITICAL FIRST STEP
   - Create `mcp_scraper` database on VPS PostgreSQL
   - Run migration: `migrations/001_init_schema.sql`
   - Verify tables created

2. **First Test Run**
   - Test connection to database
   - Run scraper on small batch (5-10 servers)
   - Verify data in database

3. **Full Production Run**
   - Run complete scrape of all servers
   - Verify all relationships working
   - Check error logs for issues

---

## VPS Deployment Instructions

### Prerequisites

Your VPS setup:
- **Host:** 195.26.250.232
- **SSH Port:** 22122
- **SSH User:** scott
- **PostgreSQL:** Running in Docker container named `postgres`
- **PostgreSQL User:** `postgres`
- **PostgreSQL Port:** 5432

### Step 1: Transfer Project to VPS

```bash
# On your local machine
cd d:\dev-sb
scp -P 22122 -r mcp-scraper scott@195.26.250.232:~/

# SSH into VPS
ssh -p 22122 scott@195.26.250.232
cd ~/mcp-scraper
```

### Step 2: Install Dependencies on VPS

```bash
# Install Node.js if not already installed
# Check: node --version (should be 16+)

# Install project dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Install system dependencies for Playwright (if needed)
npx playwright install-deps chromium
```

### Step 3: Configure Environment

```bash
# Create .env file from template
cp .env.example .env

# Edit .env with your credentials
nano .env
```

**Required .env settings:**
```env
DB_HOST=localhost  # Since PostgreSQL is in Docker on same machine
DB_USER=postgres
DB_PASSWORD=your_actual_postgres_password
DB_NAME=mcp_scraper
DB_PORT=5432

BASE_URL=https://mcp.so
SCRAPE_DELAY=1000
MAX_RETRIES=3
HEADLESS=true
CONCURRENT_LIMIT=5
```

### Step 4: Create Database & Run Migration

```bash
# Create the database
docker exec -it postgres psql -U postgres -c "CREATE DATABASE mcp_scraper;"

# Verify it was created
docker exec -it postgres psql -U postgres -c "\l" | grep mcp_scraper

# Run the migration
docker exec -i postgres psql -U postgres -d mcp_scraper < migrations/001_init_schema.sql

# Verify tables were created
docker exec -it postgres psql -U postgres -d mcp_scraper -c "\dt"
```

**Expected output:**
```
             List of relations
 Schema |        Name        | Type  |  Owner   
--------+--------------------+-------+----------
 public | categories         | table | postgres
 public | server_categories  | table | postgres
 public | server_tags        | table | postgres
 public | servers            | table | postgres
 public | tags               | table | postgres
 public | tools              | table | postgres
```

### Step 5: Test Database Connection

```bash
# Test the connection
node test-connection.js
```

**Expected output:**
```
Attempting connection...
Host: localhost
User: postgres
Port: 5432

✓ Connection successful!

PostgreSQL version:
PostgreSQL 16.x ...
```

### Step 6: Run First Test Scrape

For initial testing, modify the scraper to only process a few servers:

```bash
# Edit src/scraper.js temporarily
# Change line ~35 from:
#   return uniqueLinks;
# To:
#   return uniqueLinks.slice(0, 5); // Test with only 5 servers

# Run the scraper
npm start
```

**Expected output:**
```
=== MCP Scraper Starting ===

✓ Database connected: 2026-01-21T...
✓ Browser initialized

--- Phase 1: Discovery ---
Navigating to: https://mcp.so/servers?tag=latest
✓ Found 187 servers

--- Phase 2: Detail Scraping ---

Batch 1/1 (5 servers):
  ✓ Playwright Mcp (12 tools)
  ✓ AlphaVantage (8 tools)
  ✓ Git MCP Server (6 tools)
  ✓ Filesystem MCP (15 tools)
  ✓ Brave Search (4 tools)

=== Scraping Summary ===
Total servers: 5
✓ Success: 5
✗ Failed: 0
Duration: 45.23s

=== Database Stats ===
Total servers: 5
Unique servers: 5
Total tools: 45
Categories: 3
Tags: 12
```

### Step 7: Verify Data in Database

```bash
# Check servers table
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT name, slug, author FROM servers LIMIT 5;"

# Check tools count
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT COUNT(*) FROM tools;"

# Check categories
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT name FROM categories;"

# Check tags
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT name FROM tags ORDER BY name;"
```

### Step 8: Run Full Scrape (When Ready)

```bash
# Remove the test limit from src/scraper.js (undo slice(0, 5))
# Then run:
npm start
```

---

## Configuration Details

### Database Connection

The scraper uses this priority for database credentials:
1. **System env vars** (PowerTools profile): `POSTGRESQL_SERVER`, `POSTGRESQL_USER`, `POSTGRESQL_SCOTT_PW`
2. **.env file** (fallback): `DB_HOST`, `DB_USER`, `DB_PASSWORD`

On the VPS, you'll use the `.env` file approach since PowerTools won't be active.

### Database Schema Quick Reference

```
servers (main table)
├── id, name, slug, author
├── created_month_year, created_raw
├── overview, usage, features, use_cases, faq
├── server_config (JSONB)
└── url, last_updated, created_at

tools (1:N with servers)
├── id, server_id (FK)
├── tool_name, tool_description
└── created_at

categories & tags (M:N with servers via junction tables)
├── server_categories (server_id, category_id)
└── server_tags (server_id, tag_id)
```

### Scraping Strategy

1. Navigate to `https://mcp.so/servers?tag=latest` (sorted by newest)
2. Extract all server URLs
3. Visit each server page and scrape:
   - Basic info (name, author, created date)
   - Categories and tags
   - Documentation sections (overview, usage, features, use cases, FAQ)
   - Server configuration JSON
   - Tools from Tools tab
4. Upsert to database (using `slug + author` as natural key)

---

## Troubleshooting

### Database Connection Issues

**Error:** `password authentication failed for user "postgres"`

**Solutions:**
1. Verify password in `.env` is correct
2. Check PostgreSQL is accepting connections:
   ```bash
   docker exec -it postgres psql -U postgres -c "SELECT 1;"
   ```
3. Verify `pg_hba.conf` allows connections (should be fine in Docker)

### Playwright Issues

**Error:** `Browser closed unexpectedly`

**Solutions:**
1. Install system dependencies:
   ```bash
   npx playwright install-deps chromium
   ```
2. Run in headful mode for debugging: Set `HEADLESS=false` in `.env`
3. Check available memory: `free -h`

### Scraping Errors

**High failure rate:**
1. Check `logs/scrape_errors.log` for patterns
2. Increase `SCRAPE_DELAY` to be more polite (e.g., 2000ms)
3. Decrease `CONCURRENT_LIMIT` to reduce load (e.g., 3)
4. Check if mcp.so is accessible: `curl https://mcp.so`

**Missing data in database:**
1. Website HTML structure may have changed
2. Update selectors in `src/scraper.js`
3. Run with `HEADLESS=false` and inspect manually

---

## Weekly Maintenance

Once set up, run weekly to get new servers:

```bash
# SSH into VPS
ssh -p 22122 scott@195.26.250.232
cd ~/mcp-scraper

# Run scraper
npm start

# Check what changed
docker exec -it postgres psql -U postgres -d mcp_scraper -c "
  SELECT name, created_at 
  FROM servers 
  WHERE created_at > NOW() - INTERVAL '7 days'
  ORDER BY created_at DESC;
"
```

---

## Files Overview

### Core Application
- `src/index.js` - Main orchestrator
- `src/scraper.js` - Playwright automation
- `src/parser.js` - Data transformation
- `src/database.js` - PostgreSQL operations
- `src/config.js` - Configuration loader

### Database
- `migrations/001_init_schema.sql` - Complete schema

### Configuration
- `.env` - Actual config (gitignored, not in repo)
- `.env.example` - Template
- `package.json` - Dependencies & scripts

### Documentation
- `README.md` - User guide
- `PROJECT-CONTEXT.md` - This file
- Design doc: `../Skills/Skill-Docs/2026-01-21-mcp-scraper-design.md`

### Testing Utilities
- `test-connection.js` - Database connection test
- `test-config.js` - Configuration verification
- `setup-database.js` - Automated DB setup (Windows only)

### Logs
- `logs/scrape_errors.log` - Error tracking (created at runtime)

---

## Known Issues & Solutions

### Issue 1: PowerTools Environment Variables Caching

**Problem:** On Windows, PowerTools env vars override .env file even when profile is "off"

**Solution:** Used fresh PowerShell session or moved to VPS where env vars don't exist

### Issue 2: PostgreSQL Running in Docker

**Problem:** Can't use standard `psql` commands directly

**Solution:** Prefix with `docker exec -it postgres psql -U postgres ...`

### Issue 3: SSH Permission Issues on Windows

**Problem:** Bad permissions on `.ssh/config` file

**Solution:** Fixed permissions or used password authentication

---

## Next Steps (Priority Order)

1. **Deploy to VPS** - Transfer files, install dependencies
2. **Create Database** - Run migration script
3. **Test Connection** - Verify database access works
4. **Test Scrape** - Run on 5 servers first
5. **Verify Data** - Check database has correct data structure
6. **Full Scrape** - Run complete scrape (~200 servers)
7. **Schedule Weekly** - Set up cron job or manual reminder
8. **Optional Enhancements:**
   - Add Firecrawl integration
   - Add IP rotation via Tailscale
   - Create REST API for querying data
   - Build web UI for browsing servers

---

## Useful Commands Reference

### Database Commands

```bash
# Create database
docker exec -it postgres psql -U postgres -c "CREATE DATABASE mcp_scraper;"

# Drop database (start fresh)
docker exec -it postgres psql -U postgres -c "DROP DATABASE mcp_scraper;"

# Run migration
docker exec -i postgres psql -U postgres -d mcp_scraper < migrations/001_init_schema.sql

# List databases
docker exec -it postgres psql -U postgres -c "\l"

# List tables
docker exec -it postgres psql -U postgres -d mcp_scraper -c "\dt"

# Count servers
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT COUNT(*) FROM servers;"

# Latest servers
docker exec -it postgres psql -U postgres -d mcp_scraper -c "SELECT name, created_at FROM servers ORDER BY created_at DESC LIMIT 10;"
```

### App Commands

```bash
# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Test database connection
node test-connection.js

# Test configuration
node test-config.js

# Run scraper
npm start
```

---

## Contact & Support

- Design Document: `../Skills/Skill-Docs/2026-01-21-mcp-scraper-design.md`
- Web Scraping Skill: `../Skills/.agent/skills/web-scraping/SKILL.md`
- MCP Website: https://mcp.so
- PostgreSQL Docs: https://www.postgresql.org/docs/
- Playwright Docs: https://playwright.dev/

---

**Last Updated:** 2026-01-21  
**Ready for VPS Deployment:** ✅
