const config = require('./src/config');

console.log('=== Configuration Test ===\n');
console.log('Database Configuration:');
console.log('  Host:', config.db.host || '[NOT SET]');
console.log('  User:', config.db.user || '[NOT SET]');
console.log('  Password:', config.db.password ? '[SET - ' + config.db.password.length + ' chars]' : '[NOT SET]');
console.log('  Database:', config.db.database);
console.log('  Port:', config.db.port);
console.log('\nScraping Configuration:');
console.log('  Base URL:', config.scraping.baseUrl);
console.log('  Concurrent Limit:', config.scraping.concurrentLimit);
