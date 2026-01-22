require('dotenv').config();

/**
 * Configuration for MCP Scraper
 * Prioritizes system environment variables from PowerTools profile
 */
const config = {
    db: {
        host: process.env.POSTGRESQL_SERVER || process.env.DB_HOST || 'localhost',
        user: process.env.POSTGRESQL_USER || process.env.DB_USER,
        password: process.env.POSTGRESQL_SCOTT_PW || process.env.DB_PASSWORD,
        database: process.env.DB_NAME || 'mcp_scraper',
        port: parseInt(process.env.DB_PORT) || 5432,
        max: 10, // Connection pool size
        idleTimeoutMillis: 30000
    },

    scraping: {
        baseUrl: process.env.BASE_URL || 'https://mcp.so',
        delay: parseInt(process.env.SCRAPE_DELAY) || 1000,
        maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
        headless: process.env.HEADLESS !== 'false',
        concurrentLimit: parseInt(process.env.CONCURRENT_LIMIT) || 5,
        userAgent: process.env.USER_AGENT || 'MCPScraperBot/1.0'
    }
};

module.exports = config;
