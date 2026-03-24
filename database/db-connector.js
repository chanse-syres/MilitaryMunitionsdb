// Get an instance of mysql we can use in the app
require('dotenv').config()
var mysql = require('mysql2')

// Create a 'connection pool' using environment variables for local/dev use.
// Set these in your shell before starting the app:
// DB_HOST
// DB_USER
// DB_PASSWORD
// DB_NAME
// DB_PORT

// Creates a 'connection pool' using the provided credentials
var pool = mysql.createPool({
    connectionLimit : 10,
    host            : process.env.DB_HOST || '127.0.0.1',
    user            : process.env.DB_USER || 'root',
    password        : process.env.DB_PASSWORD || '<Your-own-password-here>',
    database        : process.env.DB_NAME || 'military_munitions',
    port            : parseInt(process.env.DB_PORT || '3306')
})

// Exports it for use in our application
module.exports.pool = pool;