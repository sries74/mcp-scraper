const { Pool } = require('pg');
require('dotenv').config();

const config = {
    db: {
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: parseInt(process.env.DB_PORT) || 5432,
    }
};

const pool = new Pool(config.db);

class Database {
    async connect() {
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
     * Upsert a server from Registry API data
     * Mapping rules:
     * - name -> name (e.g. "ai.test/foo")
     * - slug -> namespace part ("ai.test") or full name? 
     *     Existing logic used "slug" from URL. The schema enforces UNIQUE(slug, author).
     *     Let's map: 
     *       author = namespace (before /) 
     *       slug = name (after /) or full name if we want unique.
     *       Example: "ai.aliengiraffe/spotdb" -> author="ai.aliengiraffe", slug="spotdb"
     */
    async upsertServer(server) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const fullName = server.name;
            const [namespace, shortName] = fullName.split('/');

            // Map API fields to our Schema
            const serverData = {
                name: fullName,
                slug: shortName || fullName,
                author: namespace || 'unknown',
                createdRaw: server._meta?.['io.modelcontextprotocol.registry/official']?.publishedAt,
                overview: server.description,
                serverConfig: {
                    packages: server.packages,
                    remotes: server.remotes,
                    version: server.version,
                    repository: server.repository
                },
                url: server.repository?.url || '',
                raw_json: server
            };

            // Use 'iso' date from API as created_month_year for now or parse it
            serverData.createdMonthYear = serverData.createdRaw ?
                new Date(serverData.createdRaw).toLocaleString('default', { month: 'long', year: 'numeric' }) : null;

            const serverQuery = `
                INSERT INTO servers (
                    name, slug, author, created_month_year, created_raw,
                    overview, server_config, url, last_updated
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
                ON CONFLICT (slug, author)
                DO UPDATE SET
                    name = EXCLUDED.name,
                    created_month_year = EXCLUDED.created_month_year,
                    created_raw = EXCLUDED.created_raw,
                    overview = EXCLUDED.overview,
                    server_config = EXCLUDED.server_config,
                    url = EXCLUDED.url,
                    last_updated = NOW()
                RETURNING id;
            `;

            const values = [
                serverData.name,
                serverData.slug,
                serverData.author,
                serverData.createdMonthYear,
                serverData.createdRaw,
                serverData.overview,
                JSON.stringify(serverData.serverConfig),
                serverData.url
            ];

            const result = await client.query(serverQuery, values);
            const serverId = result.rows[0].id;

            // Handle Tools (mapped from environment variables or just cleared?)
            // The API doesn't clearly list "tools" in the same way mcp.so UI does.
            // But it does list environmentVariables inside packages.
            // We can store these as pseudo-tools or just skip tools for now if they aren't explicit.
            // Given the schema expects tools, we'll leave it empty or populate if we find relevant data later.
            // For now, let's CLEAR tools to ensure we don't have stale data if we are overwriting.
            // But wait, if we overwrite an mcp.so scraped entry with an API entry, we lose the tools list
            // which was rich in mcp.so.
            // The API is authoritative for *config* but maybe less so for "marketing" lists of tools unless we parse the source.
            // Decision: Don't delete tools if we aren't providing new one.
            // Since we are migrating, let's assume API is the source of truth for deployment, not necessarily for tool docs.

            // Actually, we can check if packages exist and extract params as "tools" metadata if we wanted, 
            // but let's keep it simple: Just core server data.

            await client.query('COMMIT');
            return serverId;

        } catch (error) {
            await client.query('ROLLBACK');
            console.error('Error upserting server:', server.name, error.message);
            throw error;
        } finally {
            client.release();
        }
    }

    async close() {
        await pool.end();
    }
}

module.exports = new Database();
