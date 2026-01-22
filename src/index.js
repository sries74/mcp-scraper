const fs = require('fs');
const path = require('path');
const Scraper = require('./scraper');
const database = require('./database');
const config = require('./config');

/**
 * Main orchestrator for MCP scraper
 */
class MCPScraper {
    constructor() {
        this.scraper = new Scraper();
        this.stats = {
            total: 0,
            success: 0,
            failed: 0,
            startTime: null,
            endTime: null
        };
    }

    /**
     * Main scraping workflow
     */
    async run() {
        console.log('=== MCP Scraper Starting ===\n');
        this.stats.startTime = Date.now();

        try {
            // Test database connection
            await database.testConnection();

            // Initialize browser
            await this.scraper.init();

            // Phase 1: Discovery
            console.log('\n--- Phase 1: Discovery ---');
            const serverUrls = await this.scraper.getServerUrls();
            this.stats.total = serverUrls.length;

            // Phase 2: Detail Scraping with batching
            console.log('\n--- Phase 2: Detail Scraping ---');
            await this.scrapeServers(serverUrls);

            // Phase 3: Summary
            this.stats.endTime = Date.now();
            await this.printSummary();

        } catch (error) {
            console.error('\n✗ Scraper failed:', error);
            this.logError('MAIN', error);
        } finally {
            await this.cleanup();
        }
    }

    /**
     * Scrape servers with retry logic and batching
     */
    async scrapeServers(urls) {
        const limit = config.scraping.concurrentLimit;

        for (let i = 0; i < urls.length; i += limit) {
            const batch = urls.slice(i, i + limit);
            const batchNum = Math.ceil((i + 1) / limit);
            const totalBatches = Math.ceil(urls.length / limit);

            console.log(`\nBatch ${batchNum}/${totalBatches} (${batch.length} servers):`);

            const results = await Promise.allSettled(
                batch.map(url => this.scrapeServerWithRetry(url))
            );

            // Count successes and failures
            results.forEach((result, idx) => {
                if (result.status === 'fulfilled' && result.value) {
                    this.stats.success++;
                } else {
                    this.stats.failed++;
                }
            });

            // Delay between batches to be polite
            if (i + limit < urls.length) {
                await this.scraper.delay(config.scraping.delay);
            }
        }
    }

    /**
     * Scrape a single server with retry logic
     */
    async scrapeServerWithRetry(url, attempt = 1) {
        const maxRetries = config.scraping.maxRetries;

        try {
            // Scrape the server page
            const serverData = await this.scraper.scrapeServer(url);

            // Save to database
            const serverId = await database.upsertServer(serverData);

            const toolCount = serverData.tools?.length || 0;
            console.log(`  ✓ ${serverData.name} (${toolCount} tools)`);

            return serverId;

        } catch (error) {
            if (attempt < maxRetries) {
                const delay = 2000 * attempt; // Exponential backoff
                console.log(`  ⚠ Retry ${attempt}/${maxRetries} for ${url} (waiting ${delay}ms)`);
                await this.scraper.delay(delay);
                return this.scrapeServerWithRetry(url, attempt + 1);
            } else {
                console.error(`  ✗ Failed after ${maxRetries} attempts: ${url}`);
                this.logError(url, error);
                return null;
            }
        }
    }

    /**
     * Log errors to file
     */
    logError(url, error) {
        const logsDir = path.join(__dirname, '..', 'logs');
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }

        const logFile = path.join(logsDir, 'scrape_errors.log');
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] ${url}\n  Error: ${error.message}\n  Stack: ${error.stack}\n\n`;

        fs.appendFileSync(logFile, logEntry);
    }

    /**
     * Print summary statistics
     */
    async printSummary() {
        console.log('\n=== Scraping Summary ===');
        console.log(`Total servers: ${this.stats.total}`);
        console.log(`✓ Success: ${this.stats.success}`);
        console.log(`✗ Failed: ${this.stats.failed}`);

        const duration = ((this.stats.endTime - this.stats.startTime) / 1000).toFixed(2);
        console.log(`Duration: ${duration}s`);

        if (this.stats.failed > 0) {
            console.log(`\nCheck logs/scrape_errors.log for details on failures`);
        }

        // Get database stats
        const dbStats = await database.getStats();
        console.log('\n=== Database Stats ===');
        console.log(`Total servers: ${dbStats.total_servers}`);
        console.log(`Unique servers: ${dbStats.unique_servers}`);
        console.log(`Total tools: ${dbStats.total_tools}`);
        console.log(`Categories: ${dbStats.total_categories}`);
        console.log(`Tags: ${dbStats.total_tags}`);
    }

    /**
     * Cleanup resources
     */
    async cleanup() {
        console.log('\n--- Cleanup ---');
        await this.scraper.close();
        await database.close();
        console.log('✓ All resources released');
    }
}

// Run the scraper
if (require.main === module) {
    const scraper = new MCPScraper();
    scraper.run().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = MCPScraper;
