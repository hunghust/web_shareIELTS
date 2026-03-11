const fs = require('fs');
const path = require('path');
const connection = require('../config/db');

const sqlFile = path.join(__dirname, '../database.sql');
const sql = fs.readFileSync(sqlFile, 'utf8');

// Need to drop tables first to change schema or use FORCE? 
// Simple way: Add DROP TABLE queries
const dropQuery = `
    DROP TABLE IF EXISTS review_parts;
    DROP TABLE IF EXISTS exam_reviews;
    DROP TABLE IF EXISTS users;
`;

connection.query(dropQuery, (err) => {
    if (err) {
        console.error('Error dropping tables:', err);
        // Continue anyway? No, might fail.
    }
    console.log('Tables dropped.');

    connection.query(sql, (err, results) => {
        if (err) {
            console.error('Error running SQL:', err);
            connection.end();
            return;
        }
        console.log('Database initialized successfully with NEW schema.');
        connection.end();
    });
});
