const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool(config.db);

/**
 * Database operations for MCP scraper
 */
class Database {
    /**
     * Test database connection
     */
    async testConnection() {
        try {
            const client = await pool.connect();
            const result = await client.query('SELECT NOW()');
            client.release();
            console.log('✓ Database connected:', result.rows[0].now);
            return true;
        } catch (error) {
            console.error('✗ Database connection failed:', error.message);
            throw error;
        }
    }

    /**
     * Upsert a server and return its ID
     */
    async upsertServer(serverData) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Insert or update server
            const serverQuery = `
        INSERT INTO servers (
          name, slug, author, created_month_year, created_raw,
          overview, usage, features, use_cases, faq, server_config, url, last_updated
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
        ON CONFLICT (slug, author)
        DO UPDATE SET
          name = EXCLUDED.name,
          created_month_year = EXCLUDED.created_month_year,
          created_raw = EXCLUDED.created_raw,
          overview = EXCLUDED.overview,
          usage = EXCLUDED.usage,
          features = EXCLUDED.features,
          use_cases = EXCLUDED.use_cases,
          faq = EXCLUDED.faq,
          server_config = EXCLUDED.server_config,
          url = EXCLUDED.url,
          last_updated = NOW()
        RETURNING id;
      `;

            const serverValues = [
                serverData.name,
                serverData.slug,
                serverData.author,
                serverData.createdMonthYear,
                serverData.createdRaw,
                serverData.overview,
                serverData.usage,
                serverData.features,
                serverData.useCases,
                serverData.faq,
                serverData.serverConfig ? JSON.stringify(serverData.serverConfig) : null,
                serverData.url
            ];

            const result = await client.query(serverQuery, serverValues);
            const serverId = result.rows[0].id;

            // Handle categories
            if (serverData.categories && serverData.categories.length > 0) {
                await this._updateCategories(client, serverId, serverData.categories);
            }

            // Handle tags
            if (serverData.tags && serverData.tags.length > 0) {
                await this._updateTags(client, serverId, serverData.tags);
            }

            // Handle tools (delete old, insert new)
            await client.query('DELETE FROM tools WHERE server_id = $1', [serverId]);
            if (serverData.tools && serverData.tools.length > 0) {
                for (const tool of serverData.tools) {
                    await client.query(
                        'INSERT INTO tools (server_id, tool_name, tool_description) VALUES ($1, $2, $3)',
                        [serverId, tool.name, tool.description]
                    );
                }
            }

            await client.query('COMMIT');
            return serverId;
        } catch (error) {
            await client.query('ROLLBACK');
            console.error('Transaction failed for server:', serverData.name, error.message);
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Update categories for a server
     */
    async _updateCategories(client, serverId, categories) {
        const categoryIds = [];

        for (const categoryName of categories) {
            const result = await client.query(
                'INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id',
                [categoryName]
            );
            categoryIds.push(result.rows[0].id);
        }

        // Clear old associations
        await client.query('DELETE FROM server_categories WHERE server_id = $1', [serverId]);

        // Insert new associations
        for (const categoryId of categoryIds) {
            await client.query(
                'INSERT INTO server_categories (server_id, category_id) VALUES ($1, $2)',
                [serverId, categoryId]
            );
        }
    }

    /**
     * Update tags for a server
     */
    async _updateTags(client, serverId, tags) {
        const tagIds = [];

        for (const tagName of tags) {
            const result = await client.query(
                'INSERT INTO tags (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id',
                [tagName]
            );
            tagIds.push(result.rows[0].id);
        }

        // Clear old associations
        await client.query('DELETE FROM server_tags WHERE server_id = $1', [serverId]);

        // Insert new associations
        for (const tagId of tagIds) {
            await client.query(
                'INSERT INTO server_tags (server_id, tag_id) VALUES ($1, $2)',
                [serverId, tagId]
            );
        }
    }

    /**
     * Get scrape statistics
     */
    async getStats() {
        const result = await pool.query(`
      SELECT 
        COUNT(*) as total_servers,
        COUNT(DISTINCT slug) as unique_servers,
        (SELECT COUNT(*) FROM tools) as total_tools,
        (SELECT COUNT(*) FROM categories) as total_categories,
        (SELECT COUNT(*) FROM tags) as total_tags
      FROM servers
    `);
        return result.rows[0];
    }

    /**
     * Close database pool
     */
    async close() {
        await pool.end();
        console.log('✓ Database pool closed');
    }
}

module.exports = new Database();
