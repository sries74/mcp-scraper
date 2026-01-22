-- MCP Scraper Database Schema
-- Created: 2026-01-21

-- Drop existing tables if they exist (for clean re-runs)
DROP TABLE IF EXISTS server_tags CASCADE;
DROP TABLE IF EXISTS server_categories CASCADE;
DROP TABLE IF EXISTS tools CASCADE;
DROP TABLE IF EXISTS tags CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS servers CASCADE;

-- Main servers table
CREATE TABLE servers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  author VARCHAR(255) NOT NULL,
  created_month_year VARCHAR(50),
  created_raw VARCHAR(100),
  overview TEXT,
  usage TEXT,
  features TEXT,
  use_cases TEXT,
  faq TEXT,
  server_config JSONB,
  url VARCHAR(512),
  last_updated TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(slug, author)
);

-- Tools provided by each server
CREATE TABLE tools (
  id SERIAL PRIMARY KEY,
  server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  tool_name VARCHAR(255) NOT NULL,
  tool_description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Categories lookup table
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Tags lookup table
CREATE TABLE tags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Junction table for server-category relationships
CREATE TABLE server_categories (
  server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (server_id, category_id)
);

-- Junction table for server-tag relationships
CREATE TABLE server_tags (
  server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE,
  tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (server_id, tag_id)
);

-- Indexes for performance
CREATE INDEX idx_servers_slug ON servers(slug);
CREATE INDEX idx_servers_author ON servers(author);
CREATE INDEX idx_servers_last_updated ON servers(last_updated);
CREATE INDEX idx_tools_server_id ON tools(server_id);
CREATE INDEX idx_server_categories_server_id ON server_categories(server_id);
CREATE INDEX idx_server_categories_category_id ON server_categories(category_id);
CREATE INDEX idx_server_tags_server_id ON server_tags(server_id);
CREATE INDEX idx_server_tags_tag_id ON server_tags(tag_id);

-- Comments for documentation
COMMENT ON TABLE servers IS 'MCP servers scraped from mcp.so';
COMMENT ON TABLE tools IS 'Tools/functions provided by each MCP server';
COMMENT ON TABLE categories IS 'Server categories (e.g., Browser Automation, Data Processing)';
COMMENT ON TABLE tags IS 'Server tags (hashtags from mcp.so)';
COMMENT ON COLUMN servers.server_config IS 'JSON configuration for running the server';
COMMENT ON COLUMN servers.last_updated IS 'Timestamp of last scrape/update';
