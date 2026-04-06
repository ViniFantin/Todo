const express = require('express');
const path    = require('path');
const crypto  = require('crypto');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- In-memory store ----
let todos = [
  {
    id: 'demo-1',
    title: 'Review design system documentation',
    description: 'Go through the UUX component library and identify reusable tokens.',
    priority: 'high',
    completed: false,
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    title: 'Set up project repository',
    description: 'Initialize Git repo, configure CI pipeline, and set branch protection rules.',
    priority: 'medium',
    completed: true,
    dueDate: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-3',
    title: 'Schedule team kick-off meeting',
    description: null,
    priority: 'low',
    completed: false,
    dueDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
  },
];

// ---- REST API ----

// GET /api/todos
app.get('/api/todos', (_req, res) => {
  res.json(todos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// POST /api/todos
app.post('/api/todos', (req, res) => {
  const { title, description, priority, dueDate } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  const todo = {
    id:          crypto.randomUUID(),
    title:       title.trim(),
    description: description?.trim() || null,
    priority:    ['high','medium','low'].includes(priority) ? priority : 'medium',
    completed:   false,
    dueDate:     dueDate || null,
    createdAt:   new Date().toISOString(),
  };

  todos.unshift(todo);
  res.status(201).json(todo);
});

// PATCH /api/todos/:id
app.patch('/api/todos/:id', (req, res) => {
  const idx = todos.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const { title, description, priority, dueDate, completed } = req.body;
  const todo = todos[idx];

  if (title       !== undefined) todo.title       = title.trim();
  if (description !== undefined) todo.description = description?.trim() || null;
  if (priority    !== undefined) todo.priority    = priority;
  if (dueDate     !== undefined) todo.dueDate     = dueDate || null;
  if (completed   !== undefined) todo.completed   = Boolean(completed);

  todos[idx] = todo;
  res.json(todo);
});

// DELETE /api/todos/:id
app.delete('/api/todos/:id', (req, res) => {
  const prev = todos.length;
  todos = todos.filter(t => t.id !== req.params.id);
  if (todos.length === prev) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

// ---- Start ----
app.listen(PORT, () => {
  console.log(`\n  TaskFlow is running!`);
  console.log(`  Local: http://localhost:${PORT}\n`);
});
