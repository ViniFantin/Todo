/* =============================================
   TaskFlow — Frontend App Logic
   ============================================= */

const API = '/api/todos';

// ---- State ----
let todos        = [];
let filterStatus = 'all';   // all | active | completed
let filterPriority = 'all'; // all | high | medium | low
let searchQuery  = '';
let editingId    = null;

// ---- DOM Refs ----
const taskList       = document.getElementById('task-list');
const emptyState     = document.getElementById('empty-state');
const progressFill   = document.getElementById('progress-fill');
const progressPct    = document.getElementById('progress-percent');
const headerSubtitle = document.getElementById('header-subtitle');
const searchInput    = document.getElementById('search-input');
const modalOverlay   = document.getElementById('modal-overlay');
const modalTitle     = document.getElementById('modal-title');
const taskTitleInput = document.getElementById('task-title');
const taskDescInput  = document.getElementById('task-description');
const taskPriInput   = document.getElementById('task-priority');
const taskDueInput   = document.getElementById('task-due');
const titleError     = document.getElementById('title-error');

// ---- API Helpers ----
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function loadTodos() {
  try {
    todos = await apiFetch(API);
    render();
  } catch (e) {
    console.error('Failed to load todos:', e);
  }
}

async function createTodo(data) {
  const todo = await apiFetch(API, { method: 'POST', body: JSON.stringify(data) });
  todos.unshift(todo);
  render();
}

async function updateTodo(id, data) {
  const updated = await apiFetch(`${API}/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  todos = todos.map(t => t.id === id ? updated : t);
  render();
}

async function deleteTodo(id) {
  await apiFetch(`${API}/${id}`, { method: 'DELETE' });
  todos = todos.filter(t => t.id !== id);
  render();
}

async function clearCompleted() {
  const completed = todos.filter(t => t.completed);
  await Promise.all(completed.map(t => apiFetch(`${API}/${t.id}`, { method: 'DELETE' })));
  todos = todos.filter(t => !t.completed);
  render();
}

// ---- Filtering ----
function getFiltered() {
  return todos.filter(t => {
    const matchStatus =
      filterStatus === 'all' ||
      (filterStatus === 'active' && !t.completed) ||
      (filterStatus === 'completed' && t.completed);

    const matchPriority = filterPriority === 'all' || t.priority === filterPriority;

    const q = searchQuery.toLowerCase();
    const matchSearch = !q ||
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q);

    return matchStatus && matchPriority && matchSearch;
  });
}

// ---- Render ----
function render() {
  const filtered = getFiltered();

  // Badges
  document.getElementById('badge-all').textContent       = todos.length;
  document.getElementById('badge-active').textContent    = todos.filter(t => !t.completed).length;
  document.getElementById('badge-completed').textContent = todos.filter(t => t.completed).length;

  // Progress
  const total = todos.length;
  const done  = todos.filter(t => t.completed).length;
  const pct   = total === 0 ? 0 : Math.round((done / total) * 100);
  progressFill.style.width = `${pct}%`;
  progressPct.textContent  = `${pct}%`;

  // Subtitle
  const active = total - done;
  headerSubtitle.textContent = total === 0
    ? 'No tasks yet — add one to get started'
    : `${active} task${active !== 1 ? 's' : ''} remaining · ${done} completed`;

  // Empty state
  if (filtered.length === 0) {
    taskList.innerHTML = '';
    emptyState.style.display = 'flex';
    emptyState.style.flexDirection = 'column';
    emptyState.style.alignItems = 'center';
    return;
  }
  emptyState.style.display = 'none';

  // Task cards
  taskList.innerHTML = filtered.map(t => renderCard(t)).join('');

  // Bind card events
  filtered.forEach(t => {
    document.querySelector(`[data-id="${t.id}"] .task-checkbox`)
      ?.addEventListener('click', () => updateTodo(t.id, { completed: !t.completed }));

    document.querySelector(`[data-id="${t.id}"] .btn-edit`)
      ?.addEventListener('click', () => openModal(t));

    document.querySelector(`[data-id="${t.id}"] .btn-delete`)
      ?.addEventListener('click', () => {
        if (confirm('Delete this task?')) deleteTodo(t.id);
      });
  });
}

function renderCard(t) {
  const due     = t.dueDate ? formatDate(t.dueDate) : null;
  const overdue = t.dueDate && !t.completed && new Date(t.dueDate) < new Date();

  return `
    <div class="task-card ${t.completed ? 'task-card--completed' : ''}"
         data-id="${t.id}" data-priority="${t.priority}">
      <div class="task-checkbox ${t.completed ? 'task-checkbox--checked' : ''}"
           role="checkbox" aria-checked="${t.completed}" tabindex="0">
        <svg class="task-checkbox__icon" width="12" height="12" viewBox="0 0 12 12"
             fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="2 6 5 9 10 3"/>
        </svg>
      </div>
      <div class="task-body">
        <p class="task-title">${escHtml(t.title)}</p>
        ${t.description ? `<p class="task-description">${escHtml(t.description)}</p>` : ''}
        <div class="task-meta">
          <span class="badge badge--${t.priority}">${capitalize(t.priority)}</span>
          ${due ? `<span class="task-due ${overdue ? 'task-due--overdue' : ''}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            ${overdue ? 'Overdue · ' : ''}${due}
          </span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="icon-btn btn-edit" title="Edit task" aria-label="Edit task">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="icon-btn icon-btn--danger btn-delete" title="Delete task" aria-label="Delete task">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6"/>
            <path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
          </svg>
        </button>
      </div>
    </div>
  `;
}

// ---- Modal ----
function openModal(todo = null) {
  editingId = todo?.id ?? null;
  modalTitle.textContent = todo ? 'Edit Task' : 'Add New Task';
  taskTitleInput.value   = todo?.title       ?? '';
  taskDescInput.value    = todo?.description ?? '';
  taskPriInput.value     = todo?.priority    ?? 'medium';
  taskDueInput.value     = todo?.dueDate     ?? '';
  titleError.textContent = '';
  taskTitleInput.classList.remove('form-input--error');
  modalOverlay.classList.add('modal-overlay--visible');
  requestAnimationFrame(() => taskTitleInput.focus());
}

function closeModal() {
  modalOverlay.classList.remove('modal-overlay--visible');
  editingId = null;
}

async function saveTask() {
  const title = taskTitleInput.value.trim();
  if (!title) {
    titleError.textContent = 'Task title is required.';
    taskTitleInput.classList.add('form-input--error');
    taskTitleInput.focus();
    return;
  }

  const payload = {
    title,
    description: taskDescInput.value.trim(),
    priority:    taskPriInput.value,
    dueDate:     taskDueInput.value || null,
  };

  try {
    if (editingId) {
      await updateTodo(editingId, payload);
    } else {
      await createTodo(payload);
    }
    closeModal();
  } catch (e) {
    console.error('Save failed:', e);
  }
}

// ---- Utilities ----
function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
            .replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

// ---- Event Listeners ----

// Nav filters
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('nav-item--active'));
    btn.classList.add('nav-item--active');
    filterStatus = btn.dataset.filter;
    render();
  });
});

// Priority filters
document.querySelectorAll('.priority-filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.priority-filter').forEach(b => b.classList.remove('priority-filter--active'));
    btn.classList.add('priority-filter--active');
    filterPriority = btn.dataset.priority;
    render();
  });
});

// Search
searchInput.addEventListener('input', e => {
  searchQuery = e.target.value;
  render();
});

// Modal
document.getElementById('open-modal-btn').addEventListener('click', () => openModal());
document.getElementById('close-modal-btn').addEventListener('click', closeModal);
document.getElementById('cancel-modal-btn').addEventListener('click', closeModal);
document.getElementById('save-task-btn').addEventListener('click', saveTask);
document.getElementById('clear-completed-btn').addEventListener('click', clearCompleted);

modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && modalOverlay.classList.contains('modal-overlay--visible')) {
    saveTask();
  }
});

// Keyboard checkbox
taskList.addEventListener('keydown', e => {
  if (e.key === ' ' || e.key === 'Enter') {
    const cb = e.target.closest('.task-checkbox');
    if (cb) { e.preventDefault(); cb.click(); }
  }
});

// ---- Init ----
loadTodos();
