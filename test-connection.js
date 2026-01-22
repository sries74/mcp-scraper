const { Client } = require('pg');
const config = require('./src/config');

async function testConnection() {
    const client = new Client({
        host: config.db.host,
        user: config.db.user,
        password: config.db.password,
        database: 'postgres',
        port: config.db.port
    });

    try {
        console.log('Attempting connection...');
        console.log('Host:', config.db.host);
        console.log('User:', config.db.user);
        console.log('Port:', config.db.port);

        await client.connect();
        console.log('\n✓ Connection successful!');

        const result = await client.query('SELECT version();');
        console.log('\nPostgreSQL version:');
        console.log(result.rows[0].version);

        await client.end();
    } catch (error) {
        console.error('\n✗ Connection failed:');
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('\nFull error:', error);
    }
}

testConnection();
