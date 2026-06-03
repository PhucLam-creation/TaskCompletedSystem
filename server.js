const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// SQLite Database Setup
const dbPath = path.join(__dirname, 'tasks.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Database error:', err);
    } else {
        console.log('Connected to SQLite database');
        initializeDatabase();
    }
});

// Initialize Database
function initializeDatabase() {
    db.run(`
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            dueDate DATE NOT NULL,
            priority TEXT DEFAULT 'Medium',
            progress INTEGER DEFAULT 0,
            assignee TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `, (err) => {
        if (err) {
            console.error('Error creating table:', err);
        } else {
            console.log('Tasks table ready');
        }
    });
}

// Routes

// GET all tasks
app.get('/api/tasks', (req, res) => {
    db.all('SELECT * FROM tasks ORDER BY createdAt DESC', (err, rows) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to fetch tasks' });
        } else {
            res.json(rows || []);
        }
    });
});

// GET task by ID
app.get('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to fetch task' });
        } else if (!row) {
            res.status(404).json({ error: 'Task not found' });
        } else {
            res.json(row);
        }
    });
});

// POST new task
app.post('/api/tasks', (req, res) => {
    const { title, description, dueDate, priority, progress, assignee, status } = req.body;

    // Validation
    if (!title || !dueDate || !assignee) {
        return res.status(400).json({ error: 'Title, Due Date, and Assignee are required' });
    }

    if (progress < 0 || progress > 100) {
        return res.status(400).json({ error: 'Progress must be between 0 and 100' });
    }

    const query = `
        INSERT INTO tasks (title, description, dueDate, priority, progress, assignee, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    db.run(query, [title, description || '', dueDate, priority || 'Medium', progress || 0, assignee, status || 'pending'], function(err) {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to create task' });
        } else {
            res.status(201).json({ id: this.lastID, title, description, dueDate, priority, progress, assignee, status });
        }
    });
});

// PUT update task
app.put('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const { title, description, dueDate, priority, progress, assignee, status } = req.body;

    if (progress !== undefined && (progress < 0 || progress > 100)) {
        return res.status(400).json({ error: 'Progress must be between 0 and 100' });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];

    if (title !== undefined) { updates.push('title = ?'); values.push(title); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (dueDate !== undefined) { updates.push('dueDate = ?'); values.push(dueDate); }
    if (priority !== undefined) { updates.push('priority = ?'); values.push(priority); }
    if (progress !== undefined) { updates.push('progress = ?'); values.push(progress); }
    if (assignee !== undefined) { updates.push('assignee = ?'); values.push(assignee); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }

    if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
    }

    updates.push('updatedAt = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`;

    db.run(query, values, function(err) {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to update task' });
        } else if (this.changes === 0) {
            res.status(404).json({ error: 'Task not found' });
        } else {
            res.json({ message: 'Task updated successfully' });
        }
    });
});

// DELETE task
app.delete('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    db.run('DELETE FROM tasks WHERE id = ?', [id], function(err) {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to delete task' });
        } else if (this.changes === 0) {
            res.status(404).json({ error: 'Task not found' });
        } else {
            res.json({ message: 'Task deleted successfully' });
        }
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`✓ Server running at http://localhost:${PORT}`);
    console.log(`✓ Database location: ${dbPath}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error(err);
        } else {
            console.log('Database closed');
        }
        process.exit(0);
    });
});