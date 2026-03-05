// Admin Dashboard JavaScript (multi-pages backoffice)
let users = [];

// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    setupAdminAccess();
    setupAdminLogout();
});

function setupAdminLogout() {
    document.querySelectorAll('a[data-logout="true"]').forEach(function(link) {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            localStorage.removeItem('isAdmin');
            window.location.href = link.getAttribute('href') || '/';
        });
    });
}

function setupAdminAccess() {
    const overlay = document.getElementById('adminLoginOverlay');
    const form = document.getElementById('adminLoginForm');

    const isAdmin = localStorage.getItem('isAdmin') === 'true';

    if (isAdmin) {
        // Vérifier que la session admin est encore valide (cookie envoyé avec les requêtes)
        fetch('/api/admin/me/', { credentials: 'include' })
            .then(function (r) {
                if (r.ok) {
                    if (overlay) overlay.style.display = 'none';
                    initializeAdmin();
                } else {
                    localStorage.removeItem('isAdmin');
                    if (overlay) overlay.style.display = 'flex';
                    showNotification('Session expirée. Veuillez vous reconnecter.', 'info');
                }
            })
            .catch(function () {
                localStorage.removeItem('isAdmin');
                if (overlay) overlay.style.display = 'flex';
            });
        return;
    }

    if (overlay && form) {
        overlay.style.display = 'flex';
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            const username = document.getElementById('adminUsername').value.trim();
            const password = document.getElementById('adminPassword').value;
            const submitBtn = form.querySelector('button[type="submit"]');

            if (!username || !password) {
                showNotification('Veuillez remplir le pseudo et le mot de passe.', 'error');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connexion...';
            }

            fetch('/api/auth/admin-login/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ username: username, password: password }),
            })
                .then(function (response) {
                    return response.json().then(function (data) {
                        return { ok: response.ok, data: data };
                    });
                })
                .then(function (result) {
                    if (result.ok && result.data.is_admin) {
                        localStorage.setItem('isAdmin', 'true');
                        overlay.style.display = 'none';
                        initializeAdmin();
                        showNotification('Connexion admin réussie.', 'success');
                    } else {
                        var msg = (result.data && result.data.detail) || 'Identifiants invalides ou accès non autorisé.';
                        showNotification(msg, 'error');
                    }
                })
                .catch(function () {
                    showNotification('Erreur de connexion au serveur.', 'error');
                })
                .finally(function () {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = 'Se connecter';
                    }
                });
        });
    } else {
        // Si pas d’overlay, on initialise quand même pour éviter un écran vide
        initializeAdmin();
    }
}

function initializeAdmin() {
    setupNavigation();
    setupSidebar();
    if (document.getElementById('usersTable')) {
        setupTables();
        loadAdminUsers();
    }
    setupModals();
    setupRealTimeUpdates();
    loadDashboardData();
    if (document.getElementById('adminConnectionsTable')) {
        loadAdminConnections();
    }
    if (document.querySelector('.message-feed')) {
        loadAdminMessagesPage();
    }
}

// Navigation Setup (liens directs vers les pages backoffice, pas de switch d'onglets)
function setupNavigation() {
    // Dropdown functionality
    const dropdownToggles = document.querySelectorAll('.dropdown-toggle');
    dropdownToggles.forEach(toggle => {
        toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = toggle.closest('.dropdown');
            const menu = dropdown.querySelector('.dropdown-menu');
            
            // Close all other dropdowns
            document.querySelectorAll('.dropdown-menu').forEach(m => {
                if (m !== menu) {
                    m.style.display = 'none';
                }
            });
            
            // Toggle current dropdown
            menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
        });
    });

    // Close dropdowns when clicking outside
    document.addEventListener('click', () => {
        document.querySelectorAll('.dropdown-menu').forEach(menu => {
            menu.style.display = 'none';
        });
    });
}

// Sidebar Setup
function setupSidebar() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('adminSidebar');
    
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('active');
        });
        
        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 1024) {
                if (!sidebar.contains(e.target) && !sidebarToggle.contains(e.target)) {
                    sidebar.classList.remove('active');
                }
            }
        });
    }
}

// Dashboard Data
function adminFetch(url, options) {
    options = options || {};
    options.credentials = 'include';
    return fetch(url, options).then(function (r) {
        if (r.status === 403) {
            localStorage.removeItem('isAdmin');
            window.location.reload();
            return Promise.reject(new Error('Session admin expirée'));
        }
        return r;
    });
}

function loadDashboardData() {
    adminFetch('/api/admin/stats/')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (stats) {
            if (!stats) return;
            updateMetrics(stats);
            updateRecentActivity(stats);
            updateAdminConnectionsStats(stats);
            updateAdminMessagesStats(stats);
            updateAdminStatisticsPage(stats);
            updateAdminPaymentsPage(stats);
            setupCharts();
        })
        .catch(function () {
            // 403 => reload déjà fait dans adminFetch
        });
}

function updateMetrics(stats) {
    const totalUsers = document.getElementById('totalUsers');
    const activeConnections = document.getElementById('activeConnections');
    const todayMessages = document.getElementById('todayMessages');
    const monthlyRevenue = document.getElementById('monthlyRevenue');
    if (!stats || !totalUsers) return;
    totalUsers.textContent = (stats.total_users || 0).toLocaleString('fr-FR');
    if (activeConnections) activeConnections.textContent = (stats.total_connections || 0).toLocaleString('fr-FR');
    if (todayMessages) todayMessages.textContent = (stats.messages_today || 0).toLocaleString('fr-FR');
    if (monthlyRevenue) monthlyRevenue.textContent = '—';
}

function updateRecentActivity(stats) {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;
    activityList.innerHTML = '';
    var list = (stats && stats.recent_users) ? stats.recent_users : [];
    if (list.length === 0) {
        activityList.innerHTML = '<div class="activity-item"><i class="fas fa-info-circle"></i><div class="activity-content"><p>Aucune activité récente</p><span class="activity-time">—</span></div></div>';
        return;
    }
    list.forEach(function (u) {
        var dateStr = u.date_joined ? new Date(u.date_joined).toLocaleString('fr-FR') : '—';
        var item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = '<i class="fas fa-user-plus"></i><div class="activity-content"><p>Inscription : ' + (u.email || u.username || '') + '</p><span class="activity-time">' + dateStr + '</span></div>';
        activityList.appendChild(item);
    });
}

function updateAdminConnectionsStats(stats) {
    if (!stats) return;
    const fbEl = document.getElementById('adminFbConnections');
    const waEl = document.getElementById('adminWaConnections');
    if (fbEl) fbEl.textContent = (stats.facebook_connections || 0).toLocaleString('fr-FR');
    if (waEl) waEl.textContent = (stats.whatsapp_connections || 0).toLocaleString('fr-FR');
}

function updateAdminMessagesStats(stats) {
    const messagesTodayEl = document.querySelector('.message-stats .message-stat h3');
    if (messagesTodayEl && stats && typeof stats.messages_today === 'number') {
        messagesTodayEl.textContent = stats.messages_today.toLocaleString('fr-FR');
    }
}

// Table Setup
function setupTables() {
    // Search functionality
    const userSearch = document.getElementById('userSearch');
    if (userSearch) {
        userSearch.addEventListener('input', (e) => {
            filterUsers(e.target.value);
        });
    }
    
    // Filter functionality
    const statusFilter = document.getElementById('statusFilter');
    const planFilter = document.getElementById('planFilter');
    
    if (statusFilter) {
        statusFilter.addEventListener('change', () => {
            filterUsers();
        });
    }
    
    if (planFilter) {
        planFilter.addEventListener('change', () => {
            filterUsers();
        });
    }
}

function loadAdminUsers() {
    const tbody = document.querySelector('#usersTable tbody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="dashboard-loading">Chargement des utilisateurs...</td>
            </tr>
        `;
    }
    adminFetch('/api/admin/users/')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (data) {
            users = Array.isArray(data) ? data : [];
            renderUsersTable();
        })
        .catch(function () {
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="dashboard-empty">Erreur lors du chargement des utilisateurs.</td>
                    </tr>
                `;
            }
        });
}

function renderUsersTable() {
    const tbody = document.querySelector('#usersTable tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    users.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td><span class="status-badge ${user.status}">${user.status === 'active' ? 'Actif' : 'Inactif'}</span></td>
            <td><span class="plan-badge ${user.plan}">${getPlanName(user.plan)}</span></td>
            <td>${formatDate(user.registration)}</td>
            <td>${formatDateTime(user.last_login || user.lastLogin)}</td>
            <td>
                <button class="btn-action" onclick="viewUserProfile('${user.email}')">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn-action" onclick="editUser('${user.email}')">
                    <i class="fas fa-edit"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function filterUsers(searchTerm = '') {
    const statusFilter = document.getElementById('statusFilter')?.value || '';
    const planFilter = document.getElementById('planFilter')?.value || '';
    
    const filteredUsers = users.filter(user => {
        const matchesSearch = searchTerm === '' || 
            user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.email.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = statusFilter === '' || user.status === statusFilter;
        const matchesPlan = planFilter === '' || user.plan === planFilter;
        
        return matchesSearch && matchesStatus && matchesPlan;
    });
    
    renderFilteredUsers(filteredUsers);
}

function renderFilteredUsers(filteredUsers) {
    const tbody = document.querySelector('#usersTable tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    filteredUsers.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td><span class="status-badge ${user.status}">${user.status === 'active' ? 'Actif' : 'Inactif'}</span></td>
            <td><span class="plan-badge ${user.plan}">${getPlanName(user.plan)}</span></td>
            <td>${formatDate(user.registration)}</td>
            <td>${formatDateTime(user.last_login || user.lastLogin)}</td>
            <td>
                <button class="btn-action" onclick="viewUserProfile('${user.email}')">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn-action" onclick="editUser('${user.email}')">
                    <i class="fas fa-edit"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function getPlanName(plan) {
    const planNames = {
        'free': 'Gratuit',
        'standard': 'Standard',
        'premium': 'Premium'
    };
    return planNames[plan] || plan;
}

function formatDate(isoDate) {
    if (!isoDate) return '';
    try {
        return new Date(isoDate).toLocaleDateString('fr-FR');
    } catch (e) {
        return isoDate;
    }
}

function formatDateTime(isoDateTime) {
    if (!isoDateTime) return '';
    try {
        return new Date(isoDateTime).toLocaleString('fr-FR');
    } catch (e) {
        return isoDateTime;
    }
}

// Modal Setup
function setupModals() {
    // Close modal when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });

    // Close modal with Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const openModals = document.querySelectorAll('.modal[style*="block"]');
            openModals.forEach(modal => {
                modal.style.display = 'none';
            });
        }
    });
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

// User Actions
function viewUserProfile(email) {
    var user = users.find(function (u) { return u.email === email; });
    if (user) {
        document.getElementById('profileName').textContent = user.name;
        document.getElementById('profileEmail').textContent = user.email;
        var profileStats = document.querySelectorAll('.profile-stat h4');
        if (profileStats.length >= 3) {
            profileStats[0].textContent = '—';
            profileStats[1].textContent = '—';
            profileStats[2].textContent = '—';
        }
        openModal('userProfileModal');
    }
}

function editUser(email) {
    showNotification('Fonctionnalité d\'édition en cours de développement', 'info');
}

// Real-time Updates (uniquement sur les pages qui ont les éléments)
function setupRealTimeUpdates() {
    const totalUsersEl = document.getElementById('totalUsers');
    const activityList = document.querySelector('.activity-list');
    const usersTable = document.getElementById('usersTable');

    if (totalUsersEl) {
        setInterval(function () { loadDashboardData(); }, 60000);
    }
}

function addRandomUser() {
    const names = ['Alice Martin', 'Bob Durand', 'Carla Petit', 'David Roux', 'Emma Blanc'];
    const domains = ['email.com', 'gmail.com', 'outlook.fr', 'yahoo.fr'];
    
    const randomName = names[Math.floor(Math.random() * names.length)];
    const randomEmail = randomName.toLowerCase().replace(' ', '.') + '@' + domains[Math.floor(Math.random() * domains.length)];
    
    const newUser = {
        name: randomName,
        email: randomEmail,
        status: 'active',
        plan: ['free', 'standard', 'premium'][Math.floor(Math.random() * 3)],
        registration: new Date().toLocaleDateString('fr-FR'),
        lastLogin: 'Il y a quelques secondes'
    };
    
    users.unshift(newUser);
    
    // Keep only last 50 users
    if (users.length > 50) {
        users = users.slice(0, 50);
    }
    
    const usersTable = document.getElementById('usersTable');
    if (usersTable) {
        renderUsersTable();
    }
    showNotification('Nouvel utilisateur inscrit: ' + randomName, 'success');
}

// Connexions admin (liste globale)
function loadAdminConnections() {
    const tbody = document.getElementById('adminConnectionsBody');
    if (!tbody) return;
    tbody.innerHTML = `
        <tr>
            <td colspan="6" class="dashboard-loading">Chargement des connexions...</td>
        </tr>
    `;

    adminFetch('/api/admin/connections/')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (data) {
            renderAdminConnections(Array.isArray(data) ? data : []);
        })
        .catch(function () {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="dashboard-empty">Erreur lors du chargement des connexions.</td>
                </tr>
            `;
        });
}

function renderAdminConnections(connections) {
    const tbody = document.getElementById('adminConnectionsBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!connections || connections.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="dashboard-empty">Aucune connexion trouvée.</td>
            </tr>
        `;
        return;
    }

    connections.forEach(function (c) {
        const icon = c.type === 'whatsapp' ? 'fab fa-whatsapp' : 'fab fa-facebook-f';
        const typeLabel = c.type === 'whatsapp' ? 'WhatsApp' : 'Facebook';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${c.user_email || ''}</td>
            <td>${c.company || ''}</td>
            <td><i class="${icon}"></i> ${typeLabel}</td>
            <td>${c.name || ''}</td>
            <td>${(c.messages_per_month || 0).toLocaleString('fr-FR')}</td>
            <td><button class="btn-action"><i class="fas fa-eye"></i></button></td>
        `;
        tbody.appendChild(tr);
    });
}

// Charts Setup
function setupCharts() {
    // Simple animation des barres si présentes
    animateChartBars();
}

function animateChartBars() {
    var bars = document.querySelectorAll('.bar');
    bars.forEach(function (bar, index) {
        setTimeout(function () {
            bar.style.opacity = '1';
            bar.style.transform = 'scaleY(1)';
        }, index * 200);
    });
}

function updateAdminStatisticsPage(stats) {
    if (!stats) return;
    var total = (stats.messages_facebook || 0) + (stats.messages_whatsapp || 0);
    var pctWa = total > 0 ? Math.round(((stats.messages_whatsapp || 0) / total) * 100) : 50;
    var pctFb = total > 0 ? 100 - pctWa : 50;
    var waSpan = document.querySelector('.platform-stats .platform-item:nth-child(1) span');
    var waProgress = document.querySelector('.platform-stats .platform-item:nth-child(1) .progress');
    var fbSpan = document.querySelector('.platform-stats .platform-item:nth-child(2) span');
    var fbProgress = document.querySelector('.platform-stats .platform-item:nth-child(2) .progress');
    if (waSpan) waSpan.textContent = 'WhatsApp: ' + pctWa + '%';
    if (waProgress) waProgress.style.width = pctWa + '%';
    if (fbSpan) fbSpan.textContent = 'Messenger: ' + pctFb + '%';
    if (fbProgress) fbProgress.style.width = pctFb + '%';
    var plans = stats.plans || {};
    var totalPlan = (plans.free || 0) + (plans.standard || 0) + (plans.premium || 0);
    if (totalPlan > 0) {
        var pFree = Math.round(((plans.free || 0) / totalPlan) * 100);
        var pStandard = Math.round(((plans.standard || 0) / totalPlan) * 100);
        var pPremium = 100 - pFree - pStandard;
        if (pPremium < 0) pPremium = 0;
        var segFree = document.querySelector('.pie-chart .pie-segment.free');
        var segStandard = document.querySelector('.pie-chart .pie-segment.standard');
        var segPremium = document.querySelector('.pie-chart .pie-segment.premium');
        if (segFree) { segFree.setAttribute('data-percentage', pFree); segFree.querySelector('span').textContent = 'Gratuit: ' + pFree + '%'; }
        if (segStandard) { segStandard.setAttribute('data-percentage', pStandard); segStandard.querySelector('span').textContent = 'Standard: ' + pStandard + '%'; }
        if (segPremium) { segPremium.setAttribute('data-percentage', pPremium); segPremium.querySelector('span').textContent = 'Premium: ' + pPremium + '%'; }
    }
}

function updateAdminPaymentsPage(stats) {
    if (!stats) return;
    var revEl = document.querySelector('.payment-stats .payment-stat:first-child h3');
    var totalRevEl = document.querySelector('.payment-stats .payment-stat:nth-child(2) h3');
    var activeEl = document.querySelector('.payment-stats .payment-stat:nth-child(3) h3');
    if (revEl) revEl.textContent = '—';
    if (totalRevEl) totalRevEl.textContent = '—';
    if (activeEl) activeEl.textContent = (stats.subscriptions_active || 0).toLocaleString('fr-FR');
    var tbody = document.getElementById('adminPaymentsTableBody');
    if (!tbody) return;
    if (!stats.recent_subscriptions) { tbody.innerHTML = '<tr><td colspan="6" class="dashboard-loading">Chargement...</td></tr>'; return; }
    tbody.innerHTML = '';
    var list = stats.recent_subscriptions;
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="dashboard-empty">Aucun abonnement.</td></tr>';
        return;
    }
    list.forEach(function (s) {
        var statusLabel = (s.status || '').toString();
        var statusClass = statusLabel === 'active' ? 'active' : 'inactive';
        var tr = document.createElement('tr');
        tr.innerHTML =
            '<td>' + (s.user_email || '') + '</td>' +
            '<td><span class="plan-badge">' + (s.plan_name || '') + '</span></td>' +
            '<td>—</td>' +
            '<td><span class="status-badge ' + statusClass + '">' + statusLabel + '</span></td>' +
            '<td>' + (s.start_date || '—') + '</td>' +
            '<td><button class="btn-action"><i class="fas fa-eye"></i></button></td>';
        tbody.appendChild(tr);
    });
}

function loadAdminMessagesPage() {
    var feed = document.querySelector('.message-feed');
    if (!feed) return;
    feed.innerHTML = '<div class="dashboard-loading">Chargement des conversations...</div>';
    adminFetch('/api/admin/conversations/')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (convs) {
            convs = Array.isArray(convs) ? convs : [];
            feed.innerHTML = '';
            if (convs.length === 0) {
                feed.innerHTML = '<div class="dashboard-empty">Aucune conversation.</div>';
                return;
            }
            convs.slice(0, 15).forEach(function (c) {
                var last = c.last_message;
                var icon = c.channel === 'whatsapp' ? 'fab fa-whatsapp' : 'fab fa-facebook-messenger';
                var sender = c.client_id || 'Client';
                var text = last && last.message ? last.message : '[Aucun message]';
                var time = last && last.created_at ? new Date(last.created_at).toLocaleString('fr-FR') : '—';
                var div = document.createElement('div');
                div.className = 'message-item';
                div.innerHTML = '<i class="' + icon + '"></i><div class="message-content"><p><strong>' + sender + '</strong> — ' + (c.company || '') + '</p><p>' + text.substring(0, 80) + (text.length > 80 ? '…' : '') + '</p><span class="message-time">' + time + '</span></div>';
                feed.appendChild(div);
            });
        })
        .catch(function () {
            feed.innerHTML = '<div class="dashboard-empty">Erreur lors du chargement.</div>';
        });
}

// Utility Functions
function generateRandomEmail() {
    const names = ['marie.dupont', 'pierre.martin', 'sophie.leroy', 'jean.dubois', 'claire.moreau'];
    const domains = ['email.com', 'gmail.com', 'outlook.fr'];
    
    const randomName = names[Math.floor(Math.random() * names.length)];
    const randomDomain = domains[Math.floor(Math.random() * domains.length)];
    
    return randomName + '@' + randomDomain;
}

function generateRandomName() {
    const firstNames = ['Marie', 'Pierre', 'Sophie', 'Jean', 'Claire', 'Paul', 'Julie', 'Marc'];
    const lastNames = ['Dupont', 'Martin', 'Leroy', 'Dubois', 'Moreau', 'Petit', 'Roux', 'Blanc'];
    
    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
    
    return firstName + ' ' + lastName;
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 90px;
        right: 20px;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#dc2626' : '#2563eb'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.1);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
        font-weight: 500;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 4000);
}

// Add CSS for notifications
const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(notificationStyles);

// Export functions for global access
window.openModal = openModal;
window.closeModal = closeModal;
window.viewUserProfile = viewUserProfile;
window.editUser = editUser;