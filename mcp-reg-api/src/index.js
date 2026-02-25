const axios = require('axios');
const db = require('./db');
require('dotenv').config();

const API_URL = process.env.REGISTRY_URL || 'https://registry.modelcontextprotocol.io/v0.1/servers';
const LIMIT = parseInt(process.env.BATCH_LIMIT) || 50;

async function fetchServers(cursor = null) {
    try {
        const params = { limit: LIMIT };
        if (cursor) params.cursor = cursor;

        console.log(`Fetching from API (cursor: ${cursor || 'start'})...`);
        const response = await axios.get(API_URL, { params });
        return response.data;
    } catch (error) {
        console.error('API Request Failed:', error.message);
        throw error;
    }
}

async function run() {
    console.log('=== MCP Registry API Importer ===');

    try {
        await db.connect();

        let cursor = null;
        let hasMore = true;
        let totalProcessed = 0;

        while (hasMore) {
            const data = await fetchServers(cursor);

            if (!data.servers || data.servers.length === 0) {
                console.log('No servers found in response.');
                break;
            }

            console.log(`Processing batch of ${data.servers.length} servers...`);

            for (const item of data.servers) {
                // The API returns { server: { ... }, _meta: { ... } }
                const serverRecord = { ...item.server, _meta: item._meta };
                await db.upsertServer(serverRecord);
                process.stdout.write('.');
            }
            console.log('\nBatch complete.');

            totalProcessed += data.servers.length;

            // Pagination
            if (data.metadata && data.metadata.nextCursor) {
                cursor = data.metadata.nextCursor;
            } else {
                hasMore = false;
            }
        }

        console.log(`\n=== Import Complete ===`);
        console.log(`Total servers processed: ${totalProcessed}`);

    } catch (error) {
        console.error('Fatal Error:', error);
        process.exit(1);
    } finally {
        await db.close();
    }
}

if (require.main === module) {
    run();
}
