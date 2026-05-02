const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',           
    password: 'Pra@123',  
    database: 'library_db',    
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()
    .then(connection => {
        console.log('✅ Successfully connected to the MySQL database!');
        connection.release(); // Release the test connection back to the pool
    })
    .catch(err => console.error('Database connection error:', err.message));

module.exports = pool;