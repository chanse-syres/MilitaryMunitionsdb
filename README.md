# Military Munitions Database

Full-stack CRUD web application for tracking military munitions inventory, bases, branches, personnel, and related transactions.

This project was originally built for a CS database course and has been updated to run locally (without the old university-hosted database).

---

## Overview

The app lets users manage:

- **Military Branches**
- **Bases**
- **Munitions**
- **Personnel**
- **Munitions Orders**
- **Munition Transactions**
- **Base Munitions** (junction table)
- **Personnel Munitions** (junction table)

It uses a relational schema with primary keys, foreign keys, and many-to-many relationships.

---

## Technology Stack

- **Backend:** [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
- **Database:** [MySQL 8](https://dev.mysql.com/downloads/mysql/)
- **Database Driver:** [mysql2](https://www.npmjs.com/package/mysql2)
- **Templating:** [express-handlebars](https://www.npmjs.com/package/express-handlebars)
- **Config Management:** [dotenv](https://www.npmjs.com/package/dotenv)
- **Background Process (optional):** [PM2](https://www.npmjs.com/package/pm2)
- **Frontend:** Server-rendered Handlebars + vanilla JavaScript (AJAX for updates/deletes)

---

## Dependencies

Runtime dependencies (from `package.json`):

- [express](https://www.npmjs.com/package/express)
- [express-handlebars](https://www.npmjs.com/package/express-handlebars)
- [mysql2](https://www.npmjs.com/package/mysql2)
- [dotenv](https://www.npmjs.com/package/dotenv)
- [PM2](https://www.npmjs.com/package/pm2)

Install all dependencies:

```bash
npm install
```

---

## Skills Demonstrated

This project demonstrates practical skills in:

- **Relational data modeling** (PK/FK relationships, junction tables, normalization)
- **SQL DDL + seed data design** for reproducible local setup
- **Full-stack CRUD development** with Express routes + server-rendered UI
- **Environment-based configuration** for local/dev portability (`.env`)
- **Error handling and diagnostics** for DB connection/auth/port issues
- **Client-side AJAX interactions** for update/delete without full-page reloads
- **Local process management** (`npm start`, PM2) for persistent runtime

---

## Local Setup

### 1) Prerequisites

Install:

1. [Node.js](https://nodejs.org/en/download) 22.23.5 or newer
2. [MySQL Server 8.x](https://dev.mysql.com/downloads/mysql/)

---

### 2) Clone and install packages

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
```

---

### 3) Configure environment variables

Create `.env` from template:

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Then edit `.env`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=military_munitions
PORT=31693
```

If your local MySQL is configured on a non-default port (for example `31693`), set `DB_PORT` to that value.
Keep `PORT` (Express app port) different from `DB_PORT`.

---

### 4) Create database and import schema/seed

#### macOS/Linux (bash/zsh)

```bash
mysql -h 127.0.0.1 -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS military_munitions;"
mysql -h 127.0.0.1 -P 3306 -u root -p military_munitions < database/ddl.sql
```

#### Windows PowerShell

```powershell
$mysql = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
& $mysql -h 127.0.0.1 -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS military_munitions;"
Get-Content .\database\ddl.sql | & $mysql -h 127.0.0.1 -P 3306 -u root -p military_munitions
```

If your MySQL server runs on a different port, replace `3306` with your configured DB port.

---

### 5) Start the app

```bash
npm start
```

Open:

- `http://localhost:31693` (or your configured `PORT`)

Run `npm test` for local query and form regression checks.

The existing background launch commands use PM2. Stop any previous forever-managed instance before switching process managers.

```bash
npm run start:forever
npm run stop:forever
```

---

## Project Structure

```text
.
app.js                  # Express app + routes
database/
    db-connector.js     # mysql2 pool + dotenv config
    ddl.sql             # Schema + seed data
public/                 # Client-side JS/CSS
views/                  # Handlebars templates
.env.example            # Environment variable template
package.json            # Scripts + dependencies
```

---

## Common Troubleshooting

### `Cannot find module 'dotenv'`

```bash
npm install dotenv mysql2
npm install
```

### `Access denied for user ... (using password: NO)`

Your DB password was not provided. Confirm `.env` has a real value for `DB_PASSWORD`.

### `ERROR 2003 (HY000): Can't connect to MySQL server`

- Confirm MySQL service is running
- Verify host/port (`DB_HOST`, `DB_PORT`)
- Test connection directly with mysql CLI using same host/port/user

### `EADDRINUSE: address already in use`

Your app port is already taken. Set a different app port in `.env`, for example:

```env
PORT=31694
```

---

## Notes

- The schema uses `personnelRank` (instead of `rank`) for MySQL 8 compatibility.
- The app performs a startup DB connection check and will exit with an explanatory error if DB auth/config is invalid.

---

## License

ISC (see `package.json`).
