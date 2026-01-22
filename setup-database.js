const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const config = require('./src/config');

async function setupDatabase() {
    console.log('=== Database Setup ===\n');

    // First, connect to postgres database to create mcp_scraper
    const adminClient = new Client({
        host: config.db.host,
        user: config.db.user,
        password: config.db.password,
        database: 'postgres', // Connect to default database first
        port: config.db.port
    });

    try {
        console.log('Connecting to PostgreSQL server...');
        await adminClient.connect();
        console.log('✓ Connected to PostgreSQL');

        // Create database
        console.log('\nCreating database mcp_scraper...');
        try {
            await adminClient.query('CREATE DATABASE mcp_scraper;');
            console.log('✓ Database created successfully');
        } catch (error) {
            if (error.code === '42P04') {
                console.log('⚠ Database already exists, continuing...');
            } else {
                throw error;
            }
        }

        await adminClient.end();

        // Now connect to mcp_scraper and run migration
        const migrationClient = new Client({
            host: config.db.host,
            user: config.db.user,
            password: config.db.password,
            database: config.db.database,
            port: config.db.port
        });

        await migrationClient.connect();
        console.log('\nConnected to mcp_scraper database');

        // Read and execute migration
        console.log('Running migration...');
        const migrationPath = path.join(__dirname, 'migrations', '001_init_schema.sql');
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

        await migrationClient.query(migrationSQL);
        console.log('✓ Migration completed successfully');

        // Verify tables
        const result = await migrationClient.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

        console.log('\n✓ Tables created:');
        result.rows.forEach(row => console.log(`  - ${row.table_name}`));

        await migrationClient.end();
        console.log('\n✓ Database setup complete!');

    } catch (error) {
        console.error('\n✗ Setup failed:', error.message);
        process.exit(1);
    }
}

setupDatabase();
