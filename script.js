// ===== STATE MANAGEMENT =====
// All data stored in memory (no localStorage for simplicity)
// Future: Replace with Firebase/Supabase for cloud sync and persistence

let entries = []; // Array of time entries: { id, task, startTime, endTime, duration }
let currentDate = null;
let nextEntryId = 1;

// Task definitions (5 manual + 1 auto-calculated)
const MANUAL_TASKS = ['Learning', 'Sleeping', 'Playing', 'Office', 'DA'];
const SYSTEM_TASK = 'System';
const TOTAL_SECONDS_IN_DAY = 24 * 60 * 60; // 24 hours in seconds

// ===== DOM ELEMENTS =====
const currentDateDisplay = document.getElementById('currentDate');
const summaryGrid = document.getElementById('summaryGrid');
const taskSelect = document.getElementById('taskSelect');
const startTimeInput = document.getElementById('startTime');
const endTimeInput = document.getElementById('endTime');
const addEntryBtn = document.getElementById('addEntryBtn');
const logTableBody = document.getElementById('logTableBody');

// ===== UTILITY FUNCTIONS =====

/**
 * Get current date in YYYY-MM-DD format
 */
function getCurrentDate() {
    const now = new Date();
    return now.toISOString().split('T')[0];
}

/**
 * Format date for display (e.g., "Wednesday, October 29, 2025")
 */
function formatDateDisplay(dateStr) {
    const date = new Date(dateStr + 'T12:00:00');
    return date.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
}

/**
 * Convert time string (HH:MM) to seconds since midnight
 */
function timeToSeconds(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 3600 + minutes * 60;
}

/**
 * Format time string for display (e.g., "10:00 AM")
 */
function formatTimeDisplay(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    return `${displayHours}:${String(minutes).padStart(2, '0')} ${period}`;
}

/**
 * Format seconds into hours and minutes (e.g., "2h 30m")
 */
function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0 && minutes > 0) {
        return `${hours}h ${minutes}m`;
    } else if (hours > 0) {
        return `${hours}h 0m`;
    } else if (minutes > 0) {
        return `0h ${minutes}m`;
    } else {
        return '0h 0m';
    }
}

/**
 * Calculate percentage of 24 hours
 */
function calculatePercentage(seconds) {
    return ((seconds / TOTAL_SECONDS_IN_DAY) * 100).toFixed(1);
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== DATE MANAGEMENT =====

/**
 * Check if it's a new day and reset if needed
 */
function checkDateReset() {
    const today = getCurrentDate();
    
    if (currentDate !== today) {
        // New day - reset all entries
        currentDate = today;
        entries = [];
        nextEntryId = 1;
        
        console.log('New day detected - all entries reset');
        
        // Update displays
        updateDateDisplay();
        renderSummary();
        renderLogTable();
    }
}

// ===== CORE FUNCTIONS =====

/**
 * Calculate total seconds for each task
 */
function calculateTaskTotals() {
    const totals = {};
    
    // Initialize all manual tasks
    MANUAL_TASKS.forEach(task => {
        totals[task] = 0;
    });
    
    // Sum up durations from entries
    entries.forEach(entry => {
        if (totals.hasOwnProperty(entry.task)) {
            totals[entry.task] += entry.duration;
        }
    });
    
    // Calculate System time (remainder of 24 hours)
    const manualTotal = Object.values(totals).reduce((sum, val) => sum + val, 0);
    totals[SYSTEM_TASK] = Math.max(0, TOTAL_SECONDS_IN_DAY - manualTotal);
    
    return totals;
}

/**
 * Add a new time entry
 */
function addEntry() {
    const task = taskSelect.value;
    const startTime = startTimeInput.value;
    const endTime = endTimeInput.value;
    
    // Validation
    if (!task) {
        alert('Please select a task');
        return;
    }
    
    if (!startTime || !endTime) {
        alert('Please enter both start and end times');
        return;
    }
    
    // Convert times to seconds
    const startSeconds = timeToSeconds(startTime);
    const endSeconds = timeToSeconds(endTime);
    
    // Validate end time is after start time
    if (endSeconds <= startSeconds) {
        alert('End time must be after start time');
        return;
    }
    
    // Calculate duration
    const duration = endSeconds - startSeconds;
    
    // Check if adding this entry would exceed 24 hours for manual tasks
    const currentTotals = calculateTaskTotals();
    const newTotal = currentTotals[task] + duration;
    const manualTotal = MANUAL_TASKS.reduce((sum, t) => {
        return sum + (t === task ? newTotal : currentTotals[t]);
    }, 0);
    
    if (manualTotal > TOTAL_SECONDS_IN_DAY) {
        alert('Adding this entry would exceed 24 hours total. Please adjust the times.');
        return;
    }
    
    // Add entry
    entries.push({
        id: nextEntryId++,
        task: task,
        startTime: startTime,
        endTime: endTime,
        duration: duration
    });
    
    // Clear form
    taskSelect.value = '';
    startTimeInput.value = '';
    endTimeInput.value = '';
    
    // Update displays
    renderSummary();
    renderLogTable();
    
    console.log('Entry added:', entries[entries.length - 1]);
    
    // Future: Send to backend/database here
}

/**
 * Delete an entry
 */
function deleteEntry(entryId) {
    if (!confirm('Are you sure you want to delete this entry?')) {
        return;
    }
    
    entries = entries.filter(entry => entry.id !== entryId);
    
    // Update displays
    renderSummary();
    renderLogTable();
    
    console.log('Entry deleted:', entryId);
}

// ===== RENDER FUNCTIONS =====

/**
 * Render summary cards at top
 */
function renderSummary() {
    const totals = calculateTaskTotals();
    
    // Render manual tasks first
    const manualCards = MANUAL_TASKS.map(task => {
        const seconds = totals[task];
        const percentage = calculatePercentage(seconds);
        
        return `
            <div class="summary-card">
                <span class="summary-card-name">${escapeHtml(task)}</span>
                <span class="summary-card-time">${formatDuration(seconds)}</span>
                <span class="summary-card-percentage">${percentage}% of day</span>
            </div>
        `;
    }).join('');
    
    // Render System card last with special styling
    const systemSeconds = totals[SYSTEM_TASK];
    const systemPercentage = calculatePercentage(systemSeconds);
    const systemCard = `
        <div class="summary-card system-card">
            <span class="summary-card-name">${SYSTEM_TASK}</span>
            <span class="summary-card-time">${formatDuration(systemSeconds)}</span>
            <span class="summary-card-percentage">${systemPercentage}% of day</span>
        </div>
    `;
    
    summaryGrid.innerHTML = manualCards + systemCard;
}

/**
 * Render log table
 */
function renderLogTable() {
    if (entries.length === 0) {
        logTableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="6">No entries yet. Add your first time entry above!</td>
            </tr>
        `;
        return;
    }
    
    logTableBody.innerHTML = entries.map((entry, index) => `
        <tr>
            <td>${index + 1}</td>
            <td class="task-name-cell">${escapeHtml(entry.task)}</td>
            <td class="time-cell">${formatTimeDisplay(entry.startTime)}</td>
            <td class="time-cell">${formatTimeDisplay(entry.endTime)}</td>
            <td class="duration-cell">${formatDuration(entry.duration)}</td>
            <td>
                <button class="btn btn-danger" onclick="deleteEntry(${entry.id})">Delete</button>
            </td>
        </tr>
    `).join('');
}

/**
 * Update date display
 */
function updateDateDisplay() {
    currentDateDisplay.textContent = formatDateDisplay(currentDate);
}

// ===== EVENT LISTENERS =====

addEntryBtn.addEventListener('click', addEntry);

// Allow Enter key in time inputs to add entry
startTimeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        endTimeInput.focus();
    }
});

endTimeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addEntry();
    }
});

// Check for date change every minute
setInterval(checkDateReset, 60000);

// ===== INITIALIZATION =====

// Initialize date
currentDate = getCurrentDate();

// Initial render
updateDateDisplay();
renderSummary();
renderLogTable();

console.log('Daily Time Tracker initialized');
console.log('Current date:', currentDate);
console.log('Future: Add Firebase/Supabase for data persistence');
console.log('Future: Add authentication for multi-user support');
console.log('Future: Add weekly/monthly reporting and analytics');