// Global State
let tasks = [];
let currentTab = 'all';
let editingTaskId = null;
let currentUser = null;
let bossData = {
    maxHP: 1000,
    currentHP: 1000,
    totalDamage: 0
};
let alarms = [];
let editingAlarmId = null;
let alarmCheckInterval = null;
let activeAlarmAudio = null;
let pendingVerificationEmail = null;

// Simple Local Storage Authentication (for testing without Supabase)
// Authentication Functions
function checkAuth() {
    const savedUser = localStorage.getItem('studybuddy_current_user');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        document.getElementById('authScreen').style.display = 'none';
        document.getElementById('mainApp').style.display = 'block';
        document.getElementById('userName').textContent = currentUser.name.split(' ')[0];
        
        loadUserData();
        applyTheme();
        updateUI();
    }
}

function showLogin() {
    hideAllAuthForms();
    document.getElementById('loginForm').classList.add('active');
}

function showSignup() {
    hideAllAuthForms();
    document.getElementById('signupForm').classList.add('active');
}

function showVerification(email) {
    hideAllAuthForms();
    document.getElementById('verificationEmail').textContent = email;
    document.getElementById('verificationForm').classList.add('active');
    // Focus on first OTP input
    setTimeout(() => {
        document.querySelector('.otp-input[data-index="0"]').focus();
    }, 100);
}

function showForgotPassword() {
    hideAllAuthForms();
    document.getElementById('forgotPasswordForm').classList.add('active');
}

function hideAllAuthForms() {
    document.querySelectorAll('.auth-form').forEach(form => {
        form.classList.remove('active');
    });
}

function signup(event) {
    event.preventDefault();
    
    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating Account...';
    
    // Check if user already exists
    const existingUser = localStorage.getItem(`studybuddy_user_${email}`);
    if (existingUser) {
        showToast('Account with this email already exists!', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Sign Up';
        return;
    }
    
    // Create user account
    const userData = {
        name: name,
        email: email,
        password: password, // In production, this should be hashed!
        id: Date.now().toString()
    };
    
    localStorage.setItem(`studybuddy_user_${email}`, JSON.stringify(userData));
    
    // Auto-login the user
    currentUser = {
        id: userData.id,
        name: name,
        email: email
    };
    
    localStorage.setItem('studybuddy_current_user', JSON.stringify(currentUser));
    
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'block';
    document.getElementById('userName').textContent = name.split(' ')[0];
    
    loadUserData();
    applyTheme();
    updateUI();
    
    showToast(`Welcome to StudyBuddy, ${name.split(' ')[0]}!`, 'success');
    
    btn.disabled = false;
    btn.innerHTML = 'Sign Up';
}

function login(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging In...';
    
    // Get user from localStorage
    const savedUser = localStorage.getItem(`studybuddy_user_${email}`);
    
    if (!savedUser) {
        showToast('No account found with this email', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Log In';
        return;
    }
    
    const userData = JSON.parse(savedUser);
    
    if (userData.password !== password) {
        showToast('Incorrect password', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Log In';
        return;
    }
    
    // Login successful
    currentUser = {
        id: userData.id,
        name: userData.name,
        email: email
    };
    
    localStorage.setItem('studybuddy_current_user', JSON.stringify(currentUser));
    
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'block';
    document.getElementById('userName').textContent = userData.name.split(' ')[0];
    
    loadUserData();
    applyTheme();
    updateUI();
    
    showToast(`Welcome back, ${userData.name.split(' ')[0]}!`, 'success');
    
    btn.disabled = false;
    btn.innerHTML = 'Log In';
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        currentUser = null;
        tasks = [];
        alarms = [];
        localStorage.removeItem('studybuddy_current_user');
        
        document.getElementById('mainApp').style.display = 'none';
        document.getElementById('authScreen').style.display = 'flex';
        showLogin();
        showToast('Logged out successfully!', 'success');
    }
}

// OTP Input Handlers - Not needed for simple local auth, but keeping for compatibility
function handleOTPInput(event) {
    const input = event.target;
    const index = parseInt(input.dataset.index);
    const value = input.value;
    
    // Only allow digits
    if (!/^\d*$/.test(value)) {
        input.value = '';
        return;
    }
    
    // Move to next input if value is entered
    if (value && index < 5) {
        const nextInput = document.querySelector(`.otp-input[data-index="${index + 1}"]`);
        if (nextInput) nextInput.focus();
    }
    
    // Remove error state
    document.querySelectorAll('.otp-input').forEach(inp => {
        inp.classList.remove('error');
    });
}

function handleOTPKeydown(event) {
    const input = event.target;
    const index = parseInt(input.dataset.index);
    
    // Handle backspace
    if (event.key === 'Backspace' && !input.value && index > 0) {
        const prevInput = document.querySelector(`.otp-input[data-index="${index - 1}"]`);
        if (prevInput) {
            prevInput.focus();
            prevInput.value = '';
        }
    }
}

// Simplified verification for local storage (not really needed but keeping for UI compatibility)
function verifyEmail(event) {
    event.preventDefault();
    showToast('Email verification is not needed for local storage mode', 'info');
    showLogin();
}

function resendVerificationCode() {
    showToast('Email verification is not needed for local storage mode', 'info');
    showLogin();
}

// Password Reset for Local Storage
function sendPasswordReset(event) {
    event.preventDefault();
    
    const email = document.getElementById('resetEmail').value;
    const btn = event.target.querySelector('button[type="submit"]');
    
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';
    
    // Check if user exists
    const savedUser = localStorage.getItem(`studybuddy_user_${email}`);
    
    if (!savedUser) {
        showToast('No account found with this email', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Send Reset Link';
        return;
    }
    
    const userData = JSON.parse(savedUser);
    
    // For local storage mode, we'll show the password directly (in production, you'd send an email)
    showToast(`Your password is: ${userData.password}`, 'success');
    
    // Alternative: Show a prompt to enter new password
    setTimeout(() => {
        const newPassword = prompt('Enter your new password (minimum 6 characters):');
        
        if (newPassword && newPassword.length >= 6) {
            userData.password = newPassword;
            localStorage.setItem(`studybuddy_user_${email}`, JSON.stringify(userData));
            showToast('Password updated successfully!', 'success');
            document.getElementById('resetEmail').value = '';
            
            setTimeout(() => {
                showLogin();
            }, 1000);
        } else if (newPassword !== null) {
            showToast('Password must be at least 6 characters', 'error');
        }
    }, 2000);
    
    btn.disabled = false;
    btn.innerHTML = 'Send Reset Link';
}

function toggleUserMenu() {
    document.getElementById('userDropdown').classList.toggle('active');
}

// Dark Mode Functions
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const icon = document.getElementById('themeIcon');
    const isDark = document.body.classList.contains('dark-mode');
    icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    
    if (currentUser) {
        localStorage.setItem(`studybuddy_theme_${currentUser.email}`, isDark ? 'dark' : 'light');
    }
}

function applyTheme() {
    if (currentUser) {
        const savedTheme = localStorage.getItem(`studybuddy_theme_${currentUser.email}`);
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-mode');
            document.getElementById('themeIcon').className = 'fas fa-sun';
        }
    }
}

// Boss Fight Functions
let playerPower = 0;

function toggleBossFight() {
    document.getElementById('bossFightModal').classList.toggle('active');
    updateBossDisplay();
}

function updateBossDisplay() {
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    playerPower = completedTasks * 50; // 50 damage per completed task
    
    document.getElementById('playerPower').textContent = playerPower;
    document.getElementById('tasksCompletedStat').textContent = completedTasks;
    document.getElementById('totalDamage').textContent = bossData.totalDamage;
    document.getElementById('powerBadge').textContent = playerPower;
    
    const hpPercentage = (bossData.currentHP / bossData.maxHP) * 100;
    document.getElementById('bossHPBar').style.width = hpPercentage + '%';
    document.getElementById('bossHPText').textContent = `${bossData.currentHP}/${bossData.maxHP}`;
    
    const attackBtn = document.getElementById('attackBtn');
    if (playerPower === 0) {
        attackBtn.disabled = true;
    } else {
        attackBtn.disabled = false;
    }
}

function attackBoss() {
    if (playerPower === 0) {
        showBattleMessage('Complete tasks to gain attack power!', 'error');
        return;
    }
    
    const damage = playerPower;
    bossData.currentHP = Math.max(0, bossData.currentHP - damage);
    bossData.totalDamage += damage;
    playerPower = 0; // Use all power in one attack
    
    if (currentUser) {
        saveBossData();
    }
    
    if (bossData.currentHP === 0) {
        showBattleMessage(`🎉 VICTORY! You defeated the boss with ${damage} damage!`, 'success');
        setTimeout(() => {
            if (confirm('Congratulations! You defeated the boss! Start a new battle?')) {
                resetBoss();
            }
        }, 2000);
    } else {
        showBattleMessage(`💥 You dealt ${damage} damage to the boss!`, 'success');
    }
    
    updateBossDisplay();
}

function showBattleMessage(message, type) {
    const msgEl = document.getElementById('battleMessage');
    msgEl.textContent = message;
    msgEl.className = `battle-message ${type}`;
}

function resetBoss() {
    bossData.currentHP = bossData.maxHP;
    bossData.totalDamage = 0;
    if (currentUser) {
        saveBossData();
    }
    updateBossDisplay();
    showBattleMessage('A new challenger approaches!', 'success');
}

function saveBossData() {
    localStorage.setItem(`studybuddy_boss_${currentUser.email}`, JSON.stringify(bossData));
}

function loadBossData() {
    const saved = localStorage.getItem(`studybuddy_boss_${currentUser.email}`);
    if (saved) {
        bossData = JSON.parse(saved);
    }
}

// Data Management
function loadUserData() {
    if (!currentUser) return;
    
    const stored = localStorage.getItem(`studybuddy_tasks_${currentUser.email}`);
    if (stored) {
        tasks = JSON.parse(stored);
    }
    
    loadBossData();
    loadAlarms();
}

function saveTasksToStorage() {
    if (currentUser) {
        localStorage.setItem(`studybuddy_tasks_${currentUser.email}`, JSON.stringify(tasks));
    }
}

function setDefaultDate() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('taskDueDate').value = today;
}

// Task CRUD Operations
function openTaskDialog(taskId = null) {
    const modal = document.getElementById('taskDialog');
    const dialogTitle = document.getElementById('dialogTitle');
    const submitBtn = document.getElementById('submitBtnText');
    const form = document.getElementById('taskForm');
    
    form.reset();
    setDefaultDate();
    
    if (taskId) {
        editingTaskId = taskId;
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            dialogTitle.textContent = 'Edit Task';
            submitBtn.textContent = 'Update Task';
            
            document.getElementById('taskTitle').value = task.title;
            document.getElementById('taskDescription').value = task.description || '';
            document.getElementById('taskCategory').value = task.category;
            document.getElementById('taskPriority').value = task.priority;
            document.getElementById('taskDueDate').value = task.dueDate;
            document.getElementById('taskDueTime').value = task.dueTime || '';
            document.getElementById('reminderEnabled').checked = task.reminderEnabled || false;
            document.getElementById('reminderTime').value = task.reminderTime || '30';
            
            if (task.reminderEnabled) {
                document.getElementById('reminderTimeGroup').style.display = 'block';
            }
        }
    } else {
        editingTaskId = null;
        dialogTitle.textContent = 'Create New Task';
        submitBtn.textContent = 'Create Task';
    }
    
    modal.classList.add('active');
}

function closeTaskDialog() {
    document.getElementById('taskDialog').classList.remove('active');
    document.getElementById('taskForm').reset();
    editingTaskId = null;
    setDefaultDate();
}

function toggleReminderTime() {
    const enabled = document.getElementById('reminderEnabled').checked;
    const reminderTimeGroup = document.getElementById('reminderTimeGroup');
    reminderTimeGroup.style.display = enabled ? 'block' : 'none';
}

function saveTask(event) {
    event.preventDefault();
    
    const taskData = {
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        category: document.getElementById('taskCategory').value,
        priority: document.getElementById('taskPriority').value,
        dueDate: document.getElementById('taskDueDate').value,
        dueTime: document.getElementById('taskDueTime').value,
        reminderEnabled: document.getElementById('reminderEnabled').checked,
        reminderTime: parseInt(document.getElementById('reminderTime').value),
    };
    
    if (editingTaskId) {
        const taskIndex = tasks.findIndex(t => t.id === editingTaskId);
        if (taskIndex !== -1) {
            tasks[taskIndex] = { ...tasks[taskIndex], ...taskData };
            showToast('Task updated successfully!', 'success');
        }
    } else {
        const newTask = {
            id: Date.now().toString(),
            ...taskData,
            status: 'pending',
            createdAt: new Date().toISOString(),
        };
        tasks.push(newTask);
        showToast('Task created successfully!', 'success');
    }
    
    saveTasksToStorage();
    closeTaskDialog();
    updateUI();
}

function deleteTask(taskId) {
    if (confirm('Are you sure you want to delete this task?')) {
        tasks = tasks.filter(t => t.id !== taskId);
        saveTasksToStorage();
        updateUI();
        showToast('Task deleted successfully!', 'success');
    }
}

function toggleTaskComplete(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        task.status = task.status === 'completed' ? 'pending' : 'completed';
        task.completedAt = task.status === 'completed' ? new Date().toISOString() : undefined;
        saveTasksToStorage();
        updateUI();
        updateBossDisplay();
        showToast(
            task.status === 'completed' ? 'Task completed! 🎉 Power increased!' : 'Task marked as pending',
            'success'
        );
    }
}

// UI Updates
function updateUI() {
    updateStats();
    updateTabCounts();
    renderTasks();
    updateNotifications();
    updateBossDisplay();
    updateAlarmBadge();
}

function updateAlarmBadge() {
    const activeAlarms = alarms.length;
    const badge = document.getElementById('alarmBadge');
    if (badge) {
        badge.textContent = activeAlarms;
    }
}

function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const pending = tasks.filter(t => t.status !== 'completed').length;
    const overdue = getOverdueTasks().length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    document.getElementById('completedCount').textContent = completed;
    document.getElementById('pendingCount').textContent = pending;
    document.getElementById('overdueCount').textContent = overdue;
    document.getElementById('completionRate').textContent = completionRate + '%';
}

function updateTabCounts() {
    const all = tasks.length;
    const pending = tasks.filter(t => t.status !== 'completed').length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const overdue = getOverdueTasks().length;
    
    document.getElementById('allTabCount').textContent = all;
    document.getElementById('pendingTabCount').textContent = pending;
    document.getElementById('completedTabCount').textContent = completed;
    document.getElementById('overdueTabCount').textContent = overdue;
}

function getOverdueTasks() {
    const now = new Date();
    return tasks.filter(task => {
        if (task.status === 'completed') return false;
        const dueDateTime = new Date(`${task.dueDate}${task.dueTime ? 'T' + task.dueTime : ''}`);
        return dueDateTime < now;
    });
}

function getUpcomingTasks() {
    const now = new Date();
    const next72Hours = new Date(now.getTime() + 72 * 60 * 60 * 1000);
    
    return tasks.filter(task => {
        if (task.status === 'completed') return false;
        const dueDateTime = new Date(`${task.dueDate}${task.dueTime ? 'T' + task.dueTime : ''}`);
        return dueDateTime >= now && dueDateTime <= next72Hours;
    }).sort((a, b) => {
        const dateA = new Date(`${a.dueDate}${a.dueTime ? 'T' + a.dueTime : ''}`);
        const dateB = new Date(`${b.dueDate}${b.dueTime ? 'T' + b.dueTime : ''}`);
        return dateA - dateB;
    });
}

function switchTab(tab) {
    currentTab = tab;
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tab) {
            btn.classList.add('active');
        }
    });
    
    renderTasks();
}

function filterTasks() {
    renderTasks();
}

function renderTasks() {
    const tasksList = document.getElementById('tasksList');
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;
    const sortBy = document.getElementById('sortBy').value;
    
    let filtered = tasks.filter(task => {
        if (currentTab === 'pending' && task.status === 'completed') return false;
        if (currentTab === 'completed' && task.status !== 'completed') return false;
        if (currentTab === 'overdue') {
            if (task.status === 'completed') return false;
            const dueDateTime = new Date(`${task.dueDate}${task.dueTime ? 'T' + task.dueTime : ''}`);
            if (dueDateTime >= new Date()) return false;
        }
        
        if (searchQuery && !task.title.toLowerCase().includes(searchQuery) && 
            !(task.description && task.description.toLowerCase().includes(searchQuery))) {
            return false;
        }
        
        if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
        
        return true;
    });
    
    filtered.sort((a, b) => {
        if (sortBy === 'dueDate') {
            return new Date(a.dueDate) - new Date(b.dueDate);
        } else if (sortBy === 'priority') {
            const priorityOrder = { high: 0, medium: 1, low: 2 };
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        } else {
            return new Date(b.createdAt) - new Date(a.createdAt);
        }
    });
    
    if (filtered.length === 0) {
        tasksList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tasks"></i>
                <h3>No tasks found</h3>
                <p>Create a new task to get started!</p>
            </div>
        `;
        return;
    }
    
    tasksList.innerHTML = filtered.map(task => createTaskCard(task)).join('');
}

function createTaskCard(task) {
    const isOverdue = task.status !== 'completed' && 
        new Date(`${task.dueDate}${task.dueTime ? 'T' + task.dueTime : ''}`) < new Date();
    
    const categoryIcons = {
        assignment: 'fa-file-alt',
        study: 'fa-book',
        personal: 'fa-user',
        exam: 'fa-exclamation-triangle',
        project: 'fa-folder',
    };
    
    const formattedDate = formatDate(task.dueDate);
    
    return `
        <div class="task-card ${task.status === 'completed' ? 'completed' : ''} ${isOverdue ? 'overdue' : ''}">
            <div class="task-content">
                <div class="task-checkbox">
                    <input type="checkbox" 
                           ${task.status === 'completed' ? 'checked' : ''} 
                           onchange="toggleTaskComplete('${task.id}')">
                </div>
                <div class="task-details">
                    <div class="task-header">
                        <h3 class="task-title">${escapeHtml(task.title)}</h3>
                        <div class="task-actions">
                            <button class="task-action-btn" onclick="openTaskDialog('${task.id}')">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="task-action-btn delete" onclick="deleteTask('${task.id}')">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    
                    ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
                    
                    <div class="task-badges">
                        <span class="badge badge-${task.category}">
                            <i class="fas ${categoryIcons[task.category]}"></i>
                            ${task.category.charAt(0).toUpperCase() + task.category.slice(1)}
                        </span>
                        <span class="badge badge-${task.priority}">
                            ${task.priority.toUpperCase()}
                        </span>
                        ${isOverdue ? '<span class="badge badge-overdue"><i class="fas fa-exclamation-triangle"></i> Overdue</span>' : ''}
                    </div>
                    
                    <div class="task-meta">
                        <div class="task-meta-item">
                            <i class="fas fa-calendar"></i>
                            <span>${formattedDate}</span>
                        </div>
                        ${task.dueTime ? `
                            <div class="task-meta-item">
                                <i class="fas fa-clock"></i>
                                <span>${task.dueTime}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Notifications
function updateNotifications() {
    const upcomingTasks = getUpcomingTasks();
    const overdueTasks = getOverdueTasks();
    const totalNotifications = upcomingTasks.length + overdueTasks.length;
    
    const badge = document.getElementById('notificationBadge');
    badge.textContent = totalNotifications;
    
    renderNotifications(upcomingTasks, overdueTasks);
}

function renderNotifications(upcomingTasks, overdueTasks) {
    const container = document.getElementById('notificationsContent');
    
    if (upcomingTasks.length === 0 && overdueTasks.length === 0) {
        container.innerHTML = `
            <div class="notifications-empty">
                <i class="fas fa-bell"></i>
                <p>No upcoming reminders</p>
                <p style="font-size: 0.875rem; margin-top: 0.5rem;">You're all caught up!</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    
    if (overdueTasks.length > 0) {
        html += `
            <div class="notification-section">
                <h4><i class="fas fa-exclamation-triangle" style="color: var(--danger-color);"></i> Overdue Tasks (${overdueTasks.length})</h4>
                ${overdueTasks.map(task => `
                    <div class="notification-card overdue">
                        <h5>${escapeHtml(task.title)}</h5>
                        <p class="notification-time">Overdue</p>
                        <div class="notification-meta">
                            <span><i class="fas fa-calendar"></i> ${formatDate(task.dueDate)}</span>
                            ${task.dueTime ? `<span><i class="fas fa-clock"></i> ${task.dueTime}</span>` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    if (upcomingTasks.length > 0) {
        html += `
            <div class="notification-section">
                <h4><i class="fas fa-clock" style="color: var(--primary-color);"></i> Upcoming Tasks (${upcomingTasks.length})</h4>
                ${upcomingTasks.map(task => {
                    const urgency = getUrgencyInfo(task);
                    return `
                        <div class="notification-card">
                            <h5>${escapeHtml(task.title)}</h5>
                            <p class="notification-time">${urgency.text}</p>
                            <div class="notification-meta">
                                <span><i class="fas fa-calendar"></i> ${formatDate(task.dueDate)}</span>
                                ${task.dueTime ? `<span><i class="fas fa-clock"></i> ${task.dueTime}</span>` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }
    
    container.innerHTML = html;
}

function getUrgencyInfo(task) {
    const now = new Date();
    const dueDateTime = new Date(`${task.dueDate}${task.dueTime ? 'T' + task.dueTime : ''}`);
    const hoursUntilDue = (dueDateTime - now) / (1000 * 60 * 60);
    const daysUntilDue = Math.floor(hoursUntilDue / 24);
    
    if (hoursUntilDue < 1) {
        return { text: 'Due in less than 1 hour', class: 'urgent' };
    } else if (hoursUntilDue < 24) {
        return { text: `Due in ${Math.floor(hoursUntilDue)} hour${Math.floor(hoursUntilDue) > 1 ? 's' : ''}`, class: 'today' };
    } else {
        return { text: `Due in ${daysUntilDue} day${daysUntilDue > 1 ? 's' : ''}`, class: 'upcoming' };
    }
}

function toggleNotifications() {
    const panel = document.getElementById('notificationsPanel');
    panel.classList.toggle('active');
}

// Toast Notifications
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} active`;
    
    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}

// Alarm Functions
function toggleAlarms() {
    const panel = document.getElementById('alarmsPanel');
    panel.classList.toggle('active');
    if (panel.classList.contains('active')) {
        renderAlarms();
    }
}

function openAlarmDialog(alarmId = null) {
    const modal = document.getElementById('alarmDialog');
    const dialogTitle = document.getElementById('alarmDialogTitle');
    const submitBtn = document.getElementById('alarmSubmitBtnText');
    const form = document.getElementById('alarmForm');
    
    form.reset();
    document.getElementById('customDaysGroup').style.display = 'none';
    
    if (alarmId) {
        editingAlarmId = alarmId;
        const alarm = alarms.find(a => a.id === alarmId);
        if (alarm) {
            dialogTitle.textContent = 'Edit Alarm';
            submitBtn.textContent = 'Update Alarm';
            
            document.getElementById('alarmLabel').value = alarm.label;
            document.getElementById('alarmDescription').value = alarm.description || '';
            document.getElementById('alarmTime').value = alarm.time;
            document.getElementById('alarmRepeat').value = alarm.repeat;
            document.getElementById('alarmSound').value = alarm.sound;
            document.getElementById('alarmVibrate').checked = alarm.vibrate || false;
            
            if (alarm.repeat === 'custom' && alarm.customDays) {
                document.getElementById('customDaysGroup').style.display = 'block';
                alarm.customDays.forEach(day => {
                    const checkbox = document.querySelector(`input[name="alarmDays"][value="${day}"]`);
                    if (checkbox) checkbox.checked = true;
                });
            }
        }
    } else {
        editingAlarmId = null;
        dialogTitle.textContent = 'Create New Alarm';
        submitBtn.textContent = 'Create Alarm';
    }
    
    modal.classList.add('active');
}

function closeAlarmDialog() {
    document.getElementById('alarmDialog').classList.remove('active');
    document.getElementById('alarmForm').reset();
    editingAlarmId = null;
}

function saveAlarm(event) {
    event.preventDefault();
    
    const alarmData = {
        label: document.getElementById('alarmLabel').value,
        description: document.getElementById('alarmDescription').value,
        time: document.getElementById('alarmTime').value,
        repeat: document.getElementById('alarmRepeat').value,
        sound: document.getElementById('alarmSound').value,
        vibrate: document.getElementById('alarmVibrate').checked,
    };
    
    if (document.getElementById('alarmRepeat').value === 'custom') {
        const customDays = [];
        document.querySelectorAll('input[name="alarmDays"]:checked').forEach(checkbox => {
            customDays.push(checkbox.value);
        });
        alarmData.customDays = customDays;
    }
    
    if (editingAlarmId) {
        const alarmIndex = alarms.findIndex(a => a.id === editingAlarmId);
        if (alarmIndex !== -1) {
            alarms[alarmIndex] = { ...alarms[alarmIndex], ...alarmData };
            showToast('Alarm updated successfully!', 'success');
        }
    } else {
        const newAlarm = {
            id: Date.now().toString(),
            ...alarmData,
            createdAt: new Date().toISOString(),
        };
        alarms.push(newAlarm);
        showToast('Alarm created successfully!', 'success');
    }
    
    saveAlarmsToStorage();
    closeAlarmDialog();
    updateUI();
}

function deleteAlarm(alarmId) {
    if (confirm('Are you sure you want to delete this alarm?')) {
        alarms = alarms.filter(a => a.id !== alarmId);
        saveAlarmsToStorage();
        updateUI();
        showToast('Alarm deleted successfully!', 'success');
    }
}

function saveAlarmsToStorage() {
    if (currentUser) {
        localStorage.setItem(`studybuddy_alarms_${currentUser.email}`, JSON.stringify(alarms));
    }
}

function loadAlarms() {
    const saved = localStorage.getItem(`studybuddy_alarms_${currentUser.email}`);
    if (saved) {
        alarms = JSON.parse(saved);
    }
}

function checkAlarms() {
    if (!currentUser || alarms.length === 0) return;
    
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    alarms.forEach(alarm => {
        // Parse time string (format: "14:30")
        const [hours, minutes] = alarm.time.split(':').map(Number);
        
        if (hours === currentHour && minutes === currentMinute) {
            playAlarmSound(alarm.sound);
            showToast(`⏰ Alarm: ${alarm.label}`, 'info');
        }
    });
}

function playAlarmSound(sound) {
    try {
        // Since we don't have actual sound files, we'll use Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        // Different sounds for different alarm types
        if (sound === 'bell') {
            oscillator.frequency.value = 800;
        } else if (sound === 'chime') {
            oscillator.frequency.value = 523.25;
        } else if (sound === 'buzz') {
            oscillator.frequency.value = 200;
        } else {
            oscillator.frequency.value = 440;
        }
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 1);
    } catch (error) {
        console.log('Audio not supported:', error);
    }
}

function playAlarm(sound) {
    playAlarmSound(sound);
}

function stopAlarm() {
    if (activeAlarmAudio) {
        activeAlarmAudio.pause();
        activeAlarmAudio = null;
    }
}

function renderAlarms() {
    const container = document.getElementById('alarmsContent');
    
    if (alarms.length === 0) {
        container.innerHTML = `
            <div class="alarms-empty">
                <i class="fas fa-bell"></i>
                <p>No alarms set</p>
                <p style="font-size: 0.875rem; margin-top: 0.5rem;">Create a new alarm to get started!</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    
    alarms.forEach(alarm => {
        // Format time properly
        const [hours, minutes] = alarm.time.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 || 12;
        const formattedTime = `${displayHour}:${minutes} ${ampm}`;
        
        const repeatText = alarm.repeat === 'custom' ? 'Custom' : alarm.repeat.charAt(0).toUpperCase() + alarm.repeat.slice(1);
        
        html += `
            <div class="alarm-card">
                <div class="alarm-header">
                    <h5>${escapeHtml(alarm.label)}</h5>
                    <div class="alarm-actions">
                        <button class="alarm-action-btn" onclick="openAlarmDialog('${alarm.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="alarm-action-btn delete" onclick="deleteAlarm('${alarm.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                ${alarm.description ? `<p class="alarm-description">${escapeHtml(alarm.description)}</p>` : ''}
                
                <div class="alarm-meta">
                    <div class="alarm-meta-item">
                        <i class="fas fa-clock"></i>
                        <span>${formattedTime}</span>
                    </div>
                    <div class="alarm-meta-item">
                        <i class="fas fa-repeat"></i>
                        <span>${repeatText}</span>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setDefaultDate();
    
    // Start alarm check interval
    alarmCheckInterval = setInterval(checkAlarms, 60000); // Check every minute
    
    // Alarm repeat change listener
    const alarmRepeatSelect = document.getElementById('alarmRepeat');
    if (alarmRepeatSelect) {
        alarmRepeatSelect.addEventListener('change', function() {
            const customDaysGroup = document.getElementById('customDaysGroup');
            customDaysGroup.style.display = this.value === 'custom' ? 'block' : 'none';
        });
    }
});

document.getElementById('taskDialog').addEventListener('click', (e) => {
    if (e.target.id === 'taskDialog') {
        closeTaskDialog();
    }
});

document.getElementById('bossFightModal').addEventListener('click', (e) => {
    if (e.target.id === 'bossFightModal') {
        toggleBossFight();
    }
});

// Add alarm dialog event listener
document.getElementById('alarmDialog').addEventListener('click', (e) => {
    if (e.target.id === 'alarmDialog') {
        closeAlarmDialog();
    }
});

document.addEventListener('click', (e) => {
    const panel = document.getElementById('notificationsPanel');
    const alarmsPanel = document.getElementById('alarmsPanel');
    const notifBtn = document.querySelector('.icon-btn');
    const userDropdown = document.getElementById('userDropdown');
    const userBtn = document.querySelector('.user-btn');
    
    if (panel && panel.classList.contains('active') && 
        !panel.contains(e.target) && 
        !e.target.closest('.icon-btn')) {
        panel.classList.remove('active');
    }
    
    if (alarmsPanel && alarmsPanel.classList.contains('active') &&
        !alarmsPanel.contains(e.target) &&
        !e.target.closest('.icon-btn')) {
        alarmsPanel.classList.remove('active');
    }
    
    if (userDropdown && userDropdown.classList.contains('active') && 
        !userDropdown.contains(e.target) && 
        !userBtn.contains(e.target)) {
        userDropdown.classList.remove('active');
    }
});