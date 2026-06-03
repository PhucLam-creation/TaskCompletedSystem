// API Configuration
const API_URL = 'http://localhost:3001/api';

// DOM Elements
const taskForm = document.getElementById('taskForm');
const tasksList = document.getElementById('tasksList');
const successMessage = document.getElementById('successMessage');
const errorMessage = document.getElementById('errorMessage');
const messageText = document.getElementById('messageText');
const errorText = document.getElementById('errorText');
const searchInput = document.getElementById('searchInput');
const filterBtns = document.querySelectorAll('.filter-btn');

let allTasks = [];
let currentFilter = 'all';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    taskForm.addEventListener('submit', handleAddTask);
    searchInput.addEventListener('input', handleSearch);
    filterBtns.forEach(btn => {
        btn.addEventListener('click', handleFilter);
    });
}

// Add Task
async function handleAddTask(e) {
    e.preventDefault();

    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const dueDate = document.getElementById('taskDueDate').value;
    const priority = document.getElementById('taskPriority').value;
    const progress = parseInt(document.getElementById('taskProgress').value) || 0;
    const assignee = document.getElementById('taskAssignee').value.trim();

    if (!title || !dueDate || !assignee) {
        showError('Please fill in all required fields');
        return;
    }

    if (progress < 0 || progress > 100) {
        showError('Progress must be between 0 and 100');
        return;
    }

    const newTask = {
        title,
        description,
        dueDate,
        priority,
        progress,
        assignee,
        status: 'pending',
        createdAt: new Date().toISOString()
    };

    try {
        const response = await fetch(`${API_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newTask)
        });

        if (!response.ok) throw new Error('Failed to add task');

        const result = await response.json();
        showSuccess('Task added successfully! ✓');
        taskForm.reset();
        loadTasks();
    } catch (error) {
        showError('Error adding task: ' + error.message);
    }
}

// Load Tasks
async function loadTasks() {
    try {
        const response = await fetch(`${API_URL}/tasks`);
        if (!response.ok) throw new Error('Failed to load tasks');

        allTasks = await response.json();
        renderTasks(allTasks);
        updateStats();
    } catch (error) {
        console.error('Error loading tasks:', error);
        showError('Error loading tasks: ' + error.message);
    }
}

// Render Tasks
function renderTasks(tasks) {
    if (tasks.length === 0) {
        tasksList.innerHTML = '<div class="no-tasks">No tasks yet. Add one to get started! 🚀</div>';
        return;
    }

    tasksList.innerHTML = tasks.map(task => `
        <div class="task-card priority-${task.priority} ${task.status === 'completed' ? 'completed' : ''}">
            <div class="task-content">
                <div class="task-header">
                    <h3 class="task-title">${escapeHtml(task.title)}</h3>
                    <span class="task-badge badge-${task.priority}">${task.priority}</span>
                </div>
                
                ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
                
                <div class="task-meta">
                    <div class="meta-item">
                        <span class="meta-label">📅 Due:</span>
                        <span>${formatDate(task.dueDate)}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">👤 Assigned:</span>
                        <span>${escapeHtml(task.assignee)}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">⏱️ Progress:</span>
                        <span>${task.progress}%</span>
                    </div>
                </div>
                
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${task.progress}%"></div>
                </div>
            </div>
            
            <div class="task-actions">
                ${task.status !== 'completed' ? 
                    `<button class="btn-small btn-complete" onclick="completeTask(${task.id})">✓ Complete</button>` 
                    : 
                    `<span style="color: #10b981; font-weight: 600;">✓ Completed</span>`
                }
                <button class="btn-small btn-delete" onclick="deleteTask(${task.id})">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
}

// Complete Task
async function completeTask(taskId) {
    try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'completed' })
        });

        if (!response.ok) throw new Error('Failed to complete task');

        showSuccess('Task completed! ✓');
        loadTasks();
    } catch (error) {
        showError('Error completing task: ' + error.message);
    }
}

// Delete Task
async function deleteTask(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete task');

        showSuccess('Task deleted! ✓');
        loadTasks();
    } catch (error) {
        showError('Error deleting task: ' + error.message);
    }
}

// Filter Tasks
function handleFilter(e) {
    filterBtns.forEach(btn => btn.classList.remove('active'));
    e.target.classList.add('active');
    
    const filter = e.target.getAttribute('data-filter');
    currentFilter = filter;

    let filtered = allTasks;

    if (filter === 'completed') {
        filtered = allTasks.filter(task => task.status === 'completed');
    } else if (filter !== 'all') {
        filtered = allTasks.filter(task => task.priority === filter);
    }

    renderTasks(filtered);
}

// Search Tasks
function handleSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    
    let filtered = allTasks.filter(task => 
        task.title.toLowerCase().includes(searchTerm) ||
        task.description.toLowerCase().includes(searchTerm) ||
        task.assignee.toLowerCase().includes(searchTerm)
    );

    if (currentFilter !== 'all' && currentFilter !== 'completed') {
        filtered = filtered.filter(task => task.priority === currentFilter);
    } else if (currentFilter === 'completed') {
        filtered = filtered.filter(task => task.status === 'completed');
    }

    renderTasks(filtered);
}

// Update Stats
function updateStats() {
    const total = allTasks.length;
    const completed = allTasks.filter(t => t.status === 'completed').length;
    const inProgress = allTasks.filter(t => t.status !== 'completed' && t.progress > 0).length;
    const overdue = allTasks.filter(t => {
        const dueDate = new Date(t.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return t.status !== 'completed' && dueDate < today;
    }).length;

    document.getElementById('totalTasks').textContent = total;
    document.getElementById('completedTasks').textContent = completed;
    document.getElementById('inProgressTasks').textContent = inProgress;
    document.getElementById('overdueTasks').textContent = overdue;
}

// Show Messages
function showSuccess(message) {
    messageText.textContent = message;
    successMessage.classList.add('show');
    setTimeout(() => successMessage.classList.remove('show'), 3000);
}

function showError(message) {
    errorText.textContent = message;
    errorMessage.classList.add('show');
    setTimeout(() => errorMessage.classList.remove('show'), 3000);
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}