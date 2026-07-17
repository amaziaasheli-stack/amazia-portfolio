// ============================================
// CBE-DODOMA APPLICATION PORTAL - FIXED VERSION
// ============================================

// ==================== API CONFIGURATION ====================
// Auto-detect base URL - FIXED
const API_BASE_URL = (() => {
    // Get current path
    let path = window.location.pathname;
    let basePath = path.substring(0, path.lastIndexOf('/'));
    
    // If we're in root, use root
    if (basePath === '' || basePath === '/') {
        return '/cbe-dodoma-application/backend/';
    }
    
    // Remove /js or /css from path if present
    basePath = basePath.replace(/\/js$/, '').replace(/\/css$/, '');
    return basePath + '/backend/';
})();

// Debug: Log the API URL
console.log('API Base URL:', API_BASE_URL);

// Helper function for API calls - WITH BETTER ERROR HANDLING
async function apiCall(endpoint, method = 'GET', data = null) {
    const url = API_BASE_URL + endpoint;
    console.log(`Calling API: ${method} ${url}`, data);
    
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        credentials: 'include' // Important for session cookies
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        
        // Check if response is OK
        if (!response.ok) {
            console.error(`HTTP Error: ${response.status} ${response.statusText}`);
            return { 
                success: false, 
                message: `Server error (${response.status}). Please check if backend files exist.` 
            };
        }
        
        const result = await response.json();
        console.log('API Response:', result);
        return result;
        
    } catch (error) {
        console.error('API Error Details:', error);
        return { 
            success: false, 
            message: `Network error: ${error.message}. Make sure XAMPP/WAMP is running and backend files exist.` 
        };
    }
}

// ==================== AUTHENTICATION FUNCTIONS ====================

async function registerUser(userData) {
    // Validate input
    if (!userData.fullname || !userData.email || !userData.password) {
        showNotification('Tafadhali jaza sehemu zote muhimu', 'error');
        return { success: false };
    }
    
    if (userData.password !== userData.confirmPassword) {
        showNotification('Nenosiri hazifanani', 'error');
        return { success: false };
    }
    
    const result = await apiCall('register.php', 'POST', {
        fullname: userData.fullname,
        email: userData.email,
        phone: userData.phone || '',
        password: userData.password,
        confirm_password: userData.confirmPassword
    });
    
    if (result && result.success) {
        localStorage.setItem('user_session', JSON.stringify(result.data));
        showNotification(result.message, 'success');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);
    } else {
        const errorMsg = result && result.message ? result.message : 'Registration failed. Check backend connection.';
        showNotification(errorMsg, 'error');
    }
    return result;
}

async function loginUser(email, password) {
    if (!email || !password) {
        showNotification('Tafadhali jaza barua pepe na nenosiri', 'error');
        return { success: false };
    }
    
    const result = await apiCall('login.php', 'POST', {
        email: email,
        password: password
    });
    
    if (result && result.success) {
        localStorage.setItem('user_session', JSON.stringify(result.data));
        showNotification(result.message, 'success');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
    } else {
        const errorMsg = result && result.message ? result.message : 'Login failed. Check backend connection.';
        showNotification(errorMsg, 'error');
    }
    return result;
}

async function logoutUser() {
    const result = await apiCall('logout.php', 'POST');
    localStorage.removeItem('user_session');
    showNotification('Logged out successfully', 'success');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 500);
    return result;
}

function getCurrentUser() {
    const session = localStorage.getItem('user_session');
    if (!session) return null;
    try {
        return JSON.parse(session);
    } catch(e) {
        return null;
    }
}

function isLoggedIn() {
    return getCurrentUser() !== null;
}

function isAdmin() {
    const user = getCurrentUser();
    return user && user.role === 'admin';
}

// ==================== APPLICATION FUNCTIONS ====================

async function submitApplication(formData) {
    const user = getCurrentUser();
    if (!user) {
        showNotification('Tafadhali ingia kwenye akaunti yako kwanza', 'error');
        window.location.href = 'login.html';
        return { success: false };
    }
    
    // Validate required fields
    if (!formData.fullname || !formData.program) {
        showNotification('Tafadhali jaza jina kamili na programu', 'error');
        return { success: false };
    }
    
    console.log('Submitting application:', formData);
    
    const result = await apiCall('apply.php', 'POST', {
        fullname: formData.fullname,
        program: formData.program,
        program_type: formData.programType || 'undergraduate',
        phone: formData.phone || '',
        address: formData.address || '',
        dob: formData.dob || '',
        education_level: formData.education_level || '',
        institution: formData.institution || '',
        grades: formData.grades || '',
        motivation: formData.motivation || ''
    });
    
    if (result && result.success) {
        showNotification(result.message, 'success');
        if (document.getElementById('applicationForm')) {
            document.getElementById('applicationForm').reset();
        }
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);
    } else {
        const errorMsg = result && result.message ? result.message : 'Application submission failed. Check backend.';
        showNotification(errorMsg, 'error');
    }
    return result;
}

async function loadDashboard() {
    const result = await apiCall('dashboard.php', 'GET');
    
    if (result && result.success) {
        return result.data;
    } else {
        if (result && result.message === 'Authentication required') {
            window.location.href = 'login.html';
        }
        if (result && result.message) {
            showNotification(result.message, 'error');
        }
        return null;
    }
}

async function getApplications(filters = {}) {
    let url = 'get_applications.php?';
    if (filters.status) url += `status=${filters.status}&`;
    if (filters.program) url += `program=${filters.program}&`;
    if (filters.search) url += `search=${encodeURIComponent(filters.search)}&`;
    if (filters.limit) url += `limit=${filters.limit}&`;
    if (filters.offset) url += `offset=${filters.offset}&`;
    
    const result = await apiCall(url, 'GET');
    return result;
}

async function updateApplicationStatus(applicationId, status, comments = '') {
    const result = await apiCall('update_status.php', 'POST', {
        application_id: applicationId,
        status: status,
        comments: comments
    });
    
    if (result && result.success) {
        showNotification(result.message, 'success');
    } else {
        const errorMsg = result && result.message ? result.message : 'Update failed';
        showNotification(errorMsg, 'error');
    }
    return result;
}

async function loadAdminDashboard() {
    const result = await apiCall('admin/admin_dashboard.php', 'GET');
    
    if (result && result.success) {
        return result.data;
    } else {
        if (result && result.message === 'Unauthorized access') {
            window.location.href = 'login.html';
        }
        if (result && result.message) {
            showNotification(result.message, 'error');
        }
        return null;
    }
}

// ==================== UI HELPER FUNCTIONS ====================

function showNotification(message, type = 'success') {
    const existing = document.querySelector('.notification-toast');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = 'notification-toast';
    notification.innerHTML = `
        <div style="
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 25px;
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            color: white;
            border-radius: 8px;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            animation: slideIn 0.3s ease;
            font-weight: 500;
        ">
            ${message}
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 4000);
}

// Add animation style if not exists
if (!document.querySelector('#notification-style')) {
    const style = document.createElement('style');
    style.id = 'notification-style';
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(style);
}

function updateNavigation() {
    const user = getCurrentUser();
    const navLinks = document.querySelector('.nav-links');
    
    if (!navLinks) return;
    
    let links = `
        <a href="index.html">Home</a>
        <a href="about.html">About</a>
        <a href="programs.html">Programs</a>
        <a href="apply.html">Apply</a>
    `;
    
    if (user) {
        links += `<a href="dashboard.html">Dashboard</a>`;
        links += `<a href="#" onclick="handleLogoutClick(event)">Logout (${user.fullname.split(' ')[0]})</a>`;
        if (user.role === 'admin') {
            links += `<a href="admin.html">Admin Panel</a>`;
        }
    } else {
        links += `<a href="login.html">Login</a>`;
        links += `<a href="register.html">Register</a>`;
    }
    
    navLinks.innerHTML = links;
}

async function handleLogoutClick(event) {
    event.preventDefault();
    await logoutUser();
}

// ==================== PAGE-SPECIFIC RENDERING ====================

async function renderDashboard() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    
    const dashboardContainer = document.getElementById('dashboardContent');
    if (!dashboardContainer) return;
    
    dashboardContainer.innerHTML = '<div class="loading">Loading dashboard...</div>';
    
    const data = await loadDashboard();
    if (!data) {
        dashboardContainer.innerHTML = '<div class="error-state">Failed to load dashboard. Check database connection.</div>';
        return;
    }
    
    const applications = data.applications || [];
    const stats = data.stats || {};
    const notifications = data.notifications || [];
    
    dashboardContainer.innerHTML = `
        <div class="dashboard-welcome">
            <h2>Karibu, ${user.fullname}!</h2>
            <p>Namba ya Usajili: ${user.reg_no || 'N/A'}</p>
            <p>Barua Pepe: ${user.email}</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">${stats.total_applications || 0}</div>
                <div class="stat-label">Jumla ya Maombi</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.admitted || 0}</div>
                <div class="stat-label">Yaliyokubaliwa</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.pending || 0}</div>
                <div class="stat-label">Yanayosubiri</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.under_review || 0}</div>
                <div class="stat-label">Yanayochunguzwa</div>
            </div>
        </div>
        
        <div class="applications-section">
            <h3>Maombi Yako ya Kujiunga</h3>
            ${applications.length === 0 ? `
                <div class="empty-state">
                    <p>Hujatuma maombi yoyote bado.</p>
                    <a href="apply.html" class="btn-primary">Omba Sasa</a>
                </div>
            ` : `
                <div class="applications-table">
                    <table class="data-table">
                        <thead>
                            <tr><th>Namba</th><th>Programu</th><th>Tarehe</th><th>Hali</th><th>Kitendo</th></tr>
                        </thead>
                        <tbody>
                            ${applications.map(app => `
                                <tr>
                                    <td>${app.application_no || app.id}</td>
                                    <td>${app.program}</td>
                                    <td>${app.submitted_date}</td>
                                    <td><span class="status-badge status-${(app.status || 'pending').replace('_', '-')}">${(app.status || 'pending').replace('_', ' ')}</span></td>
                                    <td><button onclick="viewApplicationDetails('${app.id}')" class="btn-small">Angalia</button></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `}
        </div>
        
        <div class="notifications-section">
            <h3>Arifa Zako</h3>
            ${notifications.length === 0 ? '<p>Hakuna arifa mpya</p>' : `
                <div class="notifications-list">
                    ${notifications.map(notif => `
                        <div class="notification-item ${notif.is_read ? 'read' : 'unread'}">
                            <strong>${notif.title}</strong>
                            <p>${notif.message}</p>
                            <small>${notif.created_at}</small>
                        </div>
                    `).join('')}
                </div>
            `}
        </div>
    `;
}

async function renderAdminDashboard() {
    const user = getCurrentUser();
    if (!user || user.role !== 'admin') {
        window.location.href = 'dashboard.html';
        return;
    }
    
    const adminContainer = document.getElementById('adminContent');
    if (!adminContainer) return;
    
    adminContainer.innerHTML = '<div class="loading">Loading admin dashboard...</div>';
    
    const data = await loadAdminDashboard();
    if (!data) {
        adminContainer.innerHTML = '<div class="error-state">Failed to load admin dashboard. Check database connection.</div>';
        return;
    }
    
    const stats = data.stats || {};
    const recentApplications = data.recent_applications || [];
    const users = data.users || [];
    const programs = data.programs || [];
    
    adminContainer.innerHTML = `
        <div class="admin-header">
            <h2>Admin Panel - CBE Application Portal</h2>
            <p>Karibu Msimamizi, ${user.fullname}</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card"><div class="stat-number">${stats.total_applicants || 0}</div><div class="stat-label">Wanafunzi</div></div>
            <div class="stat-card"><div class="stat-number">${stats.total_applications || 0}</div><div class="stat-label">Jumla ya Maombi</div></div>
            <div class="stat-card"><div class="stat-number">${stats.pending || 0}</div><div class="stat-label">Yanayosubiri</div></div>
            <div class="stat-card"><div class="stat-number">${stats.admitted || 0}</div><div class="stat-label">Waliokubaliwa</div></div>
        </div>
        
        <div class="applications-management">
            <h3>Usimamizi wa Maombi</h3>
            <div class="search-filter">
                <input type="text" id="searchApps" placeholder="Tafuta kwa jina au programu..." onkeyup="filterApplicationsList()">
                <select id="statusFilter" onchange="filterApplicationsList()">
                    <option value="all">Zote</option>
                    <option value="pending">Zinazosubiri</option>
                    <option value="under_review">Zinazochunguzwa</option>
                    <option value="admitted">Zilizokubaliwa</option>
                    <option value="rejected">Zilizokataliwa</option>
                </select>
            </div>
            <div class="applications-table">
                <table class="data-table">
                    <thead><tr><th>ID</th><th>Mwasilishi</th><th>Programu</th><th>Tarehe</th><th>Hali</th><th>Kitendo</th></tr></thead>
                    <tbody id="applicationsTableBody">
                        ${renderApplicationRowsForAdmin(recentApplications)}
                    </tbody>
                </table>
            </div>
        </div>
        
        <div class="users-management">
            <h3>Watumiaji Wote (${users.length})</h3>
            <div class="users-table">
                <table class="data-table">
                    <thead><tr><th>ID</th><th>Jina</th><th>Barua Pepe</th><th>Simu</th><th>Aina</th></tr></thead>
                    <tbody>
                        ${users.map(u => `<tr><td>${u.id}</td><td>${u.fullname}</td><td>${u.email}</td><td>${u.phone || '-'}</td><td><span class="role-badge">${u.role}</span></td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderApplicationRowsForAdmin(applications) {
    if (!applications || applications.length === 0) {
        return '<tr><td colspan="6" style="text-align:center;">Hakuna maombi</td></tr>';
    }
    
    return applications.map(app => `
        <tr data-status="${app.status}">
            <td>${app.application_no || app.id}</td>
            <td>${app.applicant_name || app.fullname}</td>
            <td>${app.program}</td>
            <td>${app.submitted_date}</td>
            <td>
                <select id="status-${app.id}" class="status-select" onchange="updateAppStatus('${app.id}', this.value)">
                    <option value="pending" ${app.status === 'pending' ? 'selected' : ''}>Pending</option>
                    <option value="under_review" ${app.status === 'under_review' ? 'selected' : ''}>Under Review</option>
                    <option value="admitted" ${app.status === 'admitted' ? 'selected' : ''}>Admitted</option>
                    <option value="rejected" ${app.status === 'rejected' ? 'selected' : ''}>Rejected</option>
                </select>
            </td>
            <td><button onclick="viewAppDetails('${app.id}')" class="btn-small">View</button></td>
        </tr>
    `).join('');
}

async function viewAppDetails(appId) {
    const result = await getApplications();
    if (result && result.success) {
        const app = result.data.applications.find(a => a.id == appId);
        if (app) {
            alert(`
📋 MAELEZO YA MAOMBI
━━━━━━━━━━━━━━━━━━━━━
ID: ${app.application_no || app.id}
Jina: ${app.fullname}
Barua Pepe: ${app.email}
Simu: ${app.phone || '-'}
Programu: ${app.program}
Hali: ${app.status}
Tarehe: ${app.submitted_date}

📌 MAELEZO YA ZIADA:
Elimu: ${app.education_level || '-'}
Shule: ${app.institution || '-'}
Daraja: ${app.grades || '-'}

✏️ MAONI: ${app.comments || 'Hakuna maoni'}
            `);
        }
    }
}

async function updateAppStatus(appId, newStatus) {
    const comments = prompt("Weka maoni (hiari):", "");
    const result = await updateApplicationStatus(appId, newStatus, comments || "");
    if (result && result.success) {
        await filterApplicationsList();
    }
}

async function filterApplicationsList() {
    const searchTerm = document.getElementById('searchApps')?.value || '';
    const statusFilter = document.getElementById('statusFilter')?.value || 'all';
    
    const result = await getApplications({
        search: searchTerm,
        status: statusFilter === 'all' ? null : statusFilter,
        limit: 100
    });
    
    if (result && result.success) {
        const tbody = document.getElementById('applicationsTableBody');
        if (tbody) {
            tbody.innerHTML = renderApplicationRowsForAdmin(result.data.applications);
        }
    }
}

function viewApplicationDetails(appId) {
    alert("View details for application: " + appId);
}

// ==================== FORM HANDLERS ====================

function handleLoginSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('email')?.value;
    const password = document.getElementById('password')?.value;
    loginUser(email, password);
}

function handleRegisterSubmit(event) {
    event.preventDefault();
    const userData = {
        fullname: document.getElementById('fullname')?.value,
        email: document.getElementById('email')?.value,
        phone: document.getElementById('phone')?.value,
        password: document.getElementById('password')?.value,
        confirmPassword: document.getElementById('confirmPassword')?.value
    };
    registerUser(userData);
}

function handleApplicationSubmit(event) {
    event.preventDefault();
    
    const user = getCurrentUser();
    if (!user) {
        showNotification('Tafadhali ingia kwenye akaunti yako kwanza', 'error');
        window.location.href = 'login.html';
        return;
    }
    
    const formData = {
        fullname: document.getElementById('fullname')?.value,
        program: document.getElementById('program')?.value,
        programType: document.getElementById('programType')?.value,
        phone: document.getElementById('phone')?.value,
        address: document.getElementById('address')?.value,
        dob: document.getElementById('dob')?.value,
        education_level: document.getElementById('education_level')?.value,
        institution: document.getElementById('institution')?.value,
        grades: document.getElementById('grades')?.value,
        motivation: document.getElementById('motivation')?.value
    };
    
    submitApplication(formData);
}

// ==================== TEST CONNECTION FUNCTION ====================
async function testBackendConnection() {
    console.log('Testing backend connection...');
    const result = await apiCall('test.php', 'GET');
    console.log('Test result:', result);
    if (result && result.success) {
        showNotification('Backend connection successful!', 'success');
    } else {
        showNotification('Backend connection failed! Check if XAMPP is running.', 'error');
    }
    return result;
}

// ==================== PAGE INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM Loaded - Initializing...');
    
    updateNavigation();
    
    const currentPage = window.location.pathname.split('/').pop();
    console.log('Current page:', currentPage);
    
    if (currentPage === 'dashboard.html') {
        renderDashboard();
    } 
    else if (currentPage === 'admin.html') {
        renderAdminDashboard();
    }
    else if (currentPage === 'login.html') {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', handleLoginSubmit);
        }
        // Optional: Test connection on login page
        // testBackendConnection();
    }
    else if (currentPage === 'register.html') {
        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', handleRegisterSubmit);
        }
    }
    else if (currentPage === 'apply.html') {
        const applyForm = document.getElementById('applicationForm');
        if (applyForm) {
            applyForm.addEventListener('submit', handleApplicationSubmit);
            
            const user = getCurrentUser();
            if (user) {
                const fullnameField = document.getElementById('fullname');
                const emailField = document.getElementById('email');
                if (fullnameField) fullnameField.value = user.fullname;
                if (emailField) emailField.value = user.email;
            }
        }
    }
});

// Make functions global
window.handleLogoutClick = handleLogoutClick;
window.viewAppDetails = viewAppDetails;
window.updateAppStatus = updateAppStatus;
window.filterApplicationsList = filterApplicationsList;
window.viewApplicationDetails = viewApplicationDetails;
window.testBackendConnection = testBackendConnection;