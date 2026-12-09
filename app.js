/*
    SETUP
*/

// Express
const express = require('express');
const app = express();
app.use(express.json())
app.use(express.urlencoded({extended: false}))

// The forms and JSON endpoints accept only scalar column values.
const idField = /^(?:id|(?:input-)?(?:baseId|branchId|munitionId|personnelId)|branch-filter)$/;
app.use((req, res, next) => {
    for (const fields of [req.query, req.body]) {
        if (fields == null) continue;
        if (typeof fields !== 'object' || Array.isArray(fields)) return res.sendStatus(400);
        for (const [key, value] of Object.entries(fields)) {
            if (typeof value !== 'string' && typeof value !== 'number') return res.sendStatus(400);
            if (idField.test(key)) {
                const optional = ['branch-filter', 'input-branchId', 'input-baseId'].includes(key);
                if (optional && value === '') continue;
                if (!/^[0-9]+$/.test(value) || Number(value) < 1 || Number(value) > 2147483647) {
                    return res.sendStatus(400);
                }
            }
        }
    }
    next();
});

const PORT = parseInt(process.env.PORT || '31693', 10); // Commented in on 03/24/2026
// PORT = 31693; Commented out on 03/24/2026.

// Database
const db = require('./database/db-connector');

// mysql2's text-query API treats undefined as SQL NULL. Keep that behavior when
// moving the remaining scalar writes to server-side prepared statements.
function executeStatement(sql, values, callback) {
    db.pool.execute(sql, values.map(value => value === undefined || Number.isNaN(value) ? null : value), callback);
}

// Handlebars
const { engine } = require('express-handlebars');
var exphbs = require('express-handlebars');     // Import express-handlebars
app.engine('.hbs', engine({extname: ".hbs"}));  // Create an instance of the handlebars engine to process templates
app.set('view engine', '.hbs');                 // Tell express to use the handlebars engine whenever it encounters a *.hbs file.

// Static Files
app.use(express.static('public'));

/*
    ROUTES
*/
app.get('/', function(req, res)
{  
    //let query1 = "SELECT * FROM bsg_people;";               // Define our query ##################### #Commented out on 03/24/2024; not needed for our project, but feel free to use it for testing purpose START

    //db.pool.query(query1, function(error, rows, fields){    // Execute the query

        //res.render('index', {data: rows});                  // Render the index.hbs file, and also send the renderer
    //})                                                      // an object where 'data' is equal to the 'rows' we

    res.render('index');  // Added on 03/24/2026              // Render landing page without requiring a table that may not exist in local DBs.
});                                                           // received back from the query END

app.get('/MilitaryBranches', function(req, res)
{  
    let query1 = "SELECT * FROM MilitaryBranches;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('MilitaryBranches', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

// Inside your app.js file
app.post('/add-branch-form', (req, res) => {
    const newBranchName = req.body['input-new-branch'];
  
    // Input validation
    if (!newBranchName) {
      return res.sendStatus(400); // Bad request
    }
  
    const sqlQuery = 'INSERT INTO MilitaryBranches (name) VALUES (?)';
    executeStatement(sqlQuery, [newBranchName], (error, results, fields) => {
      if (error) {
        console.error("Error adding branch:", error);
        res.sendStatus(500); // Internal server error
      } else {
        res.redirect('/MilitaryBranches'); // Redirect back to MilitaryBranches page
      }
    });
});

// New route for navigating to Bases.hbs
app.get('/Bases', function(req, res)
{  
    let query1 = 'SELECT * FROM Bases';
    const values = [];
    const branch = req.query['branch-filter'];
    if (branch !== undefined && branch !== '') {
        query1 += ' WHERE branchId = ?';
        values.push(Number(branch));
    } else if (req.query.location !== undefined) {
        query1 += ' WHERE location LIKE ?';
        values.push(req.query.location + '%');
    }
    const query2 = 'SELECT * FROM MilitaryBranches';

    db.pool.execute(query1, values, function(error, rows, fields) {
        if (error) {
            console.log(error);
            return res.status(500).send('Database error loading bases.');
        }
        let data = rows;

        db.pool.query(query2, (error, rows, fields) => {
            if (error) {
                console.log(error);
                return res.status(500).send('Database error loading military branches.');
            }
            let MilitaryBranches = rows;

            // Create the branch map
            let branchmap = {}
            MilitaryBranches.map(branch => {
                let id = parseInt(branch.branchId, 10);
                branchmap[id] = branch.name;
            })

            // Update the branch information in the 'data' object
            data = data.map(base => {
                return Object.assign(base, {branchId: branchmap[base.branchId]})
            })

            return res.render('Bases', {data: data, MilitaryBranches: MilitaryBranches});
        })    
    })                                                      // an object where 'data' is equal to the 'rows' we
});

app.post('/add-base-form', function(req, res) {
    const data = req.body;
    if (typeof data['input-name'] !== 'string' || typeof data['input-location'] !== 'string') {
        return res.sendStatus(400);
    }
    const branchId = data['input-branchId'] ? Number(data['input-branchId']) : null;
    const query = 'INSERT INTO Bases (name, location, branchId) VALUES (?, ?, ?)';
    db.pool.execute(query, [data['input-name'], data['input-location'], branchId], function(error) {
        if (error) {
            console.log(error)
            res.sendStatus(400);
        }
        else
        {
            res.redirect('/Bases');
        }
    })
});


app.post('/add-personnel-form', function(req, res){
    const data = req.body;
    const values = ['input-name', 'input-rank', 'input-role'].map(key => data[key]);
    if (!values.every(value => typeof value === 'string') || !data['input-baseId']) {
        return res.sendStatus(400);
    }
    values.push(Number(data['input-baseId']));
    const query = 'INSERT INTO Personnel (name, rank, role, baseId) VALUES (?, ?, ?, ?)';
    db.pool.execute(query, values, function(error) {
        if (error) {
            console.log(error);
            res.sendStatus(400);
        } else {
            res.redirect('/Personnel');
        }
    });
});

app.delete('/delete-personnel-ajax', function(req, res){
    let data = req.body;
    let personnelId = parseInt(data.id);
    let deleteQuery = `DELETE FROM Personnel WHERE personnelId = ?`;

    executeStatement(deleteQuery, [personnelId], function(error, results, fields){
        if (error) {
            console.log(error);
            res.sendStatus(400);
        } else {
            res.sendStatus(204);
        }
    });
});


app.delete('/delete-base-ajax', function(req, res, next) {
    let data = req.body;
    let baseId = parseInt(data.id);
    let deleteBase = `DELETE FROM Bases WHERE baseId = ?`;
  
    executeStatement(deleteBase, [baseId], function(error, rows, fields) {
      if (error) {
        console.log(error);
        res.sendStatus(400);
      } else {
        res.sendStatus(204);
      }
    });
});

app.delete('/delete-branch-ajax', function(req, res, next) {
    let data = req.body;
    let branchId = parseInt(data.id);
    let deleteBranchQuery = `DELETE FROM MilitaryBranches WHERE branchId = ?`;
  
    executeStatement(deleteBranchQuery, [branchId], function(error, rows, fields) {
      if (error) {
        console.log(error);
        res.sendStatus(400); // Bad Request
      } else {
        res.sendStatus(204); // No Content (Success)
      }
    });
});
  

app.put('/update-base-ajax', function(req, res, next) {
    let data = req.body;
    let baseId = parseInt(data.baseId);
    let newLocation = data.location;
  
    let updateLocation = `UPDATE Bases SET location = ? WHERE baseId = ?`;
  
    executeStatement(updateLocation, [newLocation, baseId], function(error, rows, fields) {
      if (error) {
        console.log(error);
        res.sendStatus(400);
      } else {
        res.sendStatus(200);
      }
    });
});

app.put('/update-personnel-ajax', function(req, res, next) {
    let data = req.body;
    let personnelId = parseInt(data.personnelId);
    let name = data.name;
    let rank = data.rank;
    let role = data.role;
    let baseId = parseInt(data.baseId);
  
    let updatePersonnel = `UPDATE Personnel SET name = ?, rank = ?, role = ?, baseId = ? WHERE personnelId = ?`;
  
    executeStatement(updatePersonnel, [name, rank, role, baseId, personnelId], function(error) {
      if (error) {
        console.log(error);
        res.sendStatus(400);
      } else {
        res.sendStatus(200);
      }
    });
});

app.put('/update-munitions-ajax', function(req, res, next) {
    let data = req.body;
    let munitionId = parseInt(data.munitionId);
    let newType = data.type;
    let newSpecs = data.specs;
    let newQuantity = parseInt(data.quantity);

    let updateMunitions = `UPDATE Munitions SET type = ?, specs = ?, quantity = ? WHERE munitionId = ?`;

    executeStatement(updateMunitions, [newType, newSpecs, newQuantity, munitionId], function(error) {
      if (error) {
        console.log(error);
        res.sendStatus(400);
      } else {
        res.sendStatus(200);
      }
    });
});

app.put('/update-military-branch-ajax', function(req, res, next) {
    let data = req.body;
    let branchId = parseInt(data.branchId);
    let newName = data.name;
  
    let updateBranchQuery = `UPDATE MilitaryBranches SET name = ? WHERE branchId = ?`;
  
    executeStatement(updateBranchQuery, [newName, branchId], function(error) {
      if (error) {
        console.log(error);
        res.sendStatus(400);
      } else {
        res.sendStatus(200);
      }
    });
});

// New route for navigating to Munitions.hbs
app.get('/Munitions', function(req, res) {
    let query1 = 'SELECT * FROM Munitions';
    const values = [];
    if (req.query['type-filter'] !== undefined && req.query['type-filter'] !== '') {
        query1 += ' WHERE type = ?';
        values.push(req.query['type-filter']);
    }
    db.pool.execute(query1, values, function(error, rows, fields) {
          if (error) {
            console.log(error);
            return res.status(500).send('Database error loading munitions.');
          }
          let munitions = rows;
  
          // Additional query to get unique munition types for the dropdown

          let query2 = "SELECT DISTINCT type from Munitions"; 

          if (error) {
            console.log(error);
            return res.status(500).send('Database error loading munition types.');
          }          
          
          db.pool.query(query2, (error, types, fields) => {
              let MunitionTypes = types.map(typeObj => typeObj.type); // Extract types
  
              res.render('Munitions', { data: munitions, MunitionTypes: MunitionTypes }); 
          })
    })
});

// Inside your app.js
app.delete('/delete-munition-ajax', function(req, res, next) {
    let data = req.body;
    let munitionId = parseInt(data.id);
    let deleteMunitionQuery = `DELETE FROM Munitions WHERE munitionId = ?`;

    // Run the query 
    executeStatement(deleteMunitionQuery, [munitionId], function(error, rows, fields) {
        if (error) {
            console.log(error);
            res.sendStatus(400); // Bad Request
        } else {
            res.sendStatus(204);  // No Content (Success)
        }
    });
});


app.post('/add-munition-ajax', function(req, res) 
{
    // Capture the incoming data and parse it back to a JS object
    let data = req.body;
  
    // Capture NULL values (if your software allows it)
    let specs = data.specs || 'NULL'; // Assuming it's OK for specs to be 'NULL'
    let quantity = parseInt(data.quantity) || 'NULL'; // Assuming database allows string 'NULL'
  
    // Create the query and run it on the database
    let query1 = `INSERT INTO Munitions (type, specs, quantity) VALUES (?, ?, ?)`;
  
    executeStatement(query1, [data.type, specs, quantity], function(error, results, fields) {
      if (error) {
        console.error("Error adding munition:", error);
        res.sendStatus(400);
      } else {
        query2 = `SELECT * FROM Munitions;`;
        db.pool.query(query2, function(error, rows, fields) {
          if (error) { 
            console.error("Error in Query 2:", error);
            res.sendStatus(400);
          } else {
            res.send(rows);
          }
        }) 
      }
    })
});  

// New route for navigating to Personnel.hbs
app.get('/Personnel', function(req, res)
{  
    let query1 = "SELECT * FROM Personnel;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('Personnel', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

// New route for navigating to MunitionsOrders.hbs
app.get('/MunitionsOrders', function(req, res)
{  
    let query1 = "SELECT * FROM MunitionsOrders;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('MunitionsOrders', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

// New route for navigating to MunitionTransactions.hbs
app.get('/MunitionTransactions', function(req, res)
{  
    let query1 = "SELECT * FROM MunitionTransactions;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('MunitionTransactions', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

// New route for navigating to BaseMunitions.hbs
app.get('/BaseMunitions', function(req, res)
{  
    let query1 = "SELECT * FROM BaseMunitions;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('BaseMunitions', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

// Route to add data to the BaseMunitions table
app.post('/basemunitions', (req, res) => {
  const { baseId, munitionId, quantity } = req.body;

  executeStatement(
      'INSERT INTO BaseMunitions (baseId, munitionId, quantity) VALUES (?, ?, ?)',
      [baseId, munitionId, quantity],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error adding base munition to database');
              return;
          }
          res.json({ success: true, message: 'Base munition added successfully' });
      }
  );
});

// Route to update data in the BaseMunitions table
app.put('/updatebasemunition', (req, res) => {
  const { baseId, munitionId, quantity } = req.body;

  executeStatement(
      'UPDATE BaseMunitions SET quantity = ? WHERE baseId = ? AND munitionId = ?',
      [quantity, baseId, munitionId],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error updating base munition in database');
              return;
          }
          res.json({ success: true, message: 'Base munition updated successfully' });
      }
  );
});

// Route to remove data from the BaseMunitions table
app.delete('/deletebasemunition', (req, res) => {
  const { baseId, munitionId } = req.body;

  executeStatement(
      'DELETE FROM BaseMunitions WHERE baseId = ? AND munitionId = ?',
      [baseId, munitionId],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error removing base munition from database');
              return;
          }
          res.json({ success: true, message: 'Base munition removed successfully' });
      }
  );
});

// New route for navigating to PersonnelMunitions.hbs
app.get('/PersonnelMunitions', function(req, res)
{  
    let query1 = "SELECT * FROM PersonnelMunitions;";               // Define our query

    db.pool.query(query1, function(error, rows, fields){    // Execute the query

        res.render('PersonnelMunitions', {data: rows});                  // Render the index.hbs file, and also send the renderer
    })                                                      // an object where 'data' is equal to the 'rows' we
});

app.post('/PersonnelMunitions', (req, res) => {
  const { personnelId, munitionId, responsibilityType } = req.body;

  executeStatement(
    'INSERT INTO PersonnelMunitions (personnelId, munitionId, responsibilityType) VALUES (?, ?, ?)',
    [personnelId, munitionId, responsibilityType],
    (err, result) => {
      if (err) {
        console.error('Error executing query', err);
        res.status(500).send('Error adding personnel munition to database');
        return;
      }
      res.json({ success: true, message: 'Personnel munition added successfully' });
    }
  );
});

// Route to update data in the PersonnelMunitions table
app.put('/PersonnelMunitions', (req, res) => {
  const { personnelId, munitionId, responsibilityType } = req.body;

  executeStatement(
    'UPDATE PersonnelMunitions SET responsibilityType = ? WHERE personnelId = ? AND munitionId = ?',
    [responsibilityType, personnelId, munitionId],
    (err, result) => {
      if (err) {
        console.error('Error executing query', err);
        res.status(500).send('Error updating personnel munition in database');
        return;
      }
      res.json({ success: true, message: 'Personnel munition updated successfully' });
    }
  );
});


// Route to remove data from the PersonnelMunitions table
app.delete('/PersonnelMunitions', (req, res) => {
  const { personnelId, munitionId } = req.body;

  executeStatement(
    'DELETE FROM PersonnelMunitions WHERE personnelId = ? AND munitionId = ?',
    [personnelId, munitionId],
    (err, result) => {
      if (err) {
        console.error('Error executing query', err);
        res.status(500).send('Error removing personnel munition from database');
        return;
      }
      res.json({ success: true, message: 'Personnel munition removed successfully' });
    }
  );
});

// Route to add data to the BaseMunitions table
app.post('/BaseMunitions', (req, res) => {
  const { baseId, munitionId, quantity } = req.body;

  executeStatement(
      'INSERT INTO BaseMunitions (baseId, munitionId, quantity) VALUES (?, ?, ?)',
      [baseId, munitionId, quantity],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error adding base munition to database');
              return;
          }
          res.json({ success: true, message: 'Base munition added successfully' });
      }
  );
});

// Route to update data in the BaseMunitions table
app.put('/updatebasemunition', (req, res) => {
  const { baseId, munitionId, quantity } = req.body;

  executeStatement(
      'UPDATE BaseMunitions SET quantity = ? WHERE baseId = ? AND munitionId = ?',
      [quantity, baseId, munitionId],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error updating base munition in database');
              return;
          }
          res.json({ success: true, message: 'Base munition updated successfully' });
      }
  );
});

// Route to remove data from the BaseMunitions table
app.delete('/deletebasemunition', (req, res) => {
  const { baseId, munitionId } = req.body;

  executeStatement(
      'DELETE FROM BaseMunitions WHERE baseId = ? AND munitionId = ?',
      [baseId, munitionId],
      (err, result) => {
          if (err) {
              console.error('Error executing query', err);
              res.status(500).send('Error removing base munition from database');
              return;
          }
          res.json({ success: true, message: 'Base munition removed successfully' });
      }
  );
});

/*
    LISTENER
*/
if (require.main === module) {
    db.pool.query('SELECT 1', function (error) {
        if (error) {
            console.error('Database connection failed at startup.');

            if (error.code === 'ER_ACCESS_DENIED_ERROR') {
                console.error('Set DB_USER and DB_PASSWORD to valid credentials (or create/update a .env file).');
            } else if (error.code === 'ER_BAD_DB_ERROR') {
                console.error('Database not found. Create it and run database/ddl.sql.');
            }

            console.error(error.message);
            process.exit(1);
        }
    });

    const server = app.listen(PORT, function(){
        console.log('Express started on http://localhost:' + PORT + '; press Ctrl-C to terminate.')
    });

    server.on('error', function (error) {
        if (error.code === 'EADDRINUSE') {
            console.error(`Port ${PORT} is already in use. Stop the existing process or set a different PORT.`);
            return;
        }
        console.error('Server failed to start:', error);
    });
}

module.exports = app;
