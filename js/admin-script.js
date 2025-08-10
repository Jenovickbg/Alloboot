// Admin Dashboard JavaScript
let currentTab = 'dashboard';
let users = [
    {
        name: 'Marie Dupont',
        email: 'marie.dupont@email.com',
        status: 'active',
        plan: 'standard',
        registration: '15/01/2024',
        lastLogin: 'Il y a 2h'
    },
    {
        name: 'Pierre Martin',
        email: 'pierre.martin@email.com',
        status: 'active',
        plan: 'premium',
        registration: '12/01/2024',
        lastLogin: 'Il y a 1h'
    },
    {
        name: 'Sophie Leroy',
        email: 'sophie.leroy@email.com',
        status: 'inactive',
        plan: 'free',
        registration: '10/01/2024',
        lastLogin: 'Il y a 3 jours'
    },
    {
        name: 'Jean Dubois',
        email: 'jean.dubois@email.com',
        status: 'active',
        plan: 'standard',
        registration: '08/01/2024',
        lastLogin: 'Il y a 30 min'
    },
    {
        name: 'Claire Moreau',
        email: 'claire.moreau@email.com',
        status: 'active',
        plan: 'free',
        registration: '05/01/2024',
        lastLogin: 'Il y a 4h'
    }
];

// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    initializeAdmin();
});

function initializeAdmin() {
    setupNavigation();
    setupSidebar();
    setupTables();
    setupModals();
    setupRealTimeUpdates();
    setupCharts();
    
    // Load initial data
    loadDashboardData();
    renderUsersTable();
}

// Navigation Setup
function setupNavigation() {
    // Tab switching
    const menuItems = document.querySelectorAll('.menu-item[data-tab]');
    const tabContents = document.querySelectorAll('.tab-content');

    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            
            const targetTab = item.getAttribute('data-tab');
            switchTab(targetTab);
        });
    });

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

function switchTab(tabId) {
    // Remove active class from all menu items
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Add active class to clicked item
    document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
    
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    // Show target tab content
    const targetContent = document.getElementById(tabId);
    if (targetContent) {
        targetContent.classList.add('active');
        currentTab = tabId;
        
        // Load tab-specific data
        loadTabData(tabId);
    }
}

function loadTabData(tabId) {
    switch(tabId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'users':
            renderUsersTable();
            break;
        case 'statistics':
            updateStatistics();
            break;
        case 'payments':
            loadPaymentData();
            break;
        case 'messages':
            loadMessageData();
            break;
    }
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
function loadDashboardData() {
    // Simulate loading dashboard metrics
    updateMetrics();
    updateRecentActivity();
}

function updateMetrics() {
    // Simulate real-time metric updates
    const metrics = {
        totalUsers: Math.floor(Math.random() * 100) + 1200,
        activeConnections: Math.floor(Math.random() * 50) + 850,
        todayMessages: Math.floor(Math.random() * 1000) + 15000,
        monthlyRevenue: Math.floor(Math.random() * 5000) + 25000
    };
    
    document.getElementById('totalUsers').textContent = metrics.totalUsers.toLocaleString();
    document.getElementById('activeConnections').textContent = metrics.activeConnections.toLocaleString();
    document.getElementById('todayMessages').textContent = metrics.todayMessages.toLocaleString();
    document.getElementById('monthlyRevenue').textContent = metrics.monthlyRevenue.toLocaleString() + '€';
}

function updateRecentActivity() {
    const activities = [
        {
            icon: 'fas fa-user-plus',
            text: 'Nouvel utilisateur inscrit: ' + generateRandomEmail(),
            time: 'Il y a ' + Math.floor(Math.random() * 30) + ' minutes'
        },
        {
            icon: 'fas fa-credit-card',
            text: 'Nouveau paiement: Plan Standard - 29€',
            time: 'Il y a ' + Math.floor(Math.random() * 60) + ' minutes'
        },
        {
            icon: 'fas fa-plug',
            text: 'Nouvelle connexion WhatsApp Business',
            time: 'Il y a ' + Math.floor(Math.random() * 120) + ' minutes'
        }
    ];
    
    const activityList = document.querySelector('.activity-list');
    if (activityList) {
        activityList.innerHTML = '';
        activities.forEach(activity => {
            const activityItem = document.createElement('div');
            activityItem.className = 'activity-item';
            activityItem.innerHTML = `
                <i class="${activity.icon}"></i>
                <div class="activity-content">
                    <p>${activity.text}</p>
                    <span class="activity-time">${activity.time}</span>
                </div>
            `;
            activityList.appendChild(activityItem);
        });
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
            <td>${user.registration}</td>
            <td>${user.lastLogin}</td>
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
            <td>${user.registration}</td>
            <td>${user.lastLogin}</td>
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
    const user = users.find(u => u.email === email);
    if (user) {
        document.getElementById('profileName').textContent = user.name;
        document.getElementById('profileEmail').textContent = user.email;
        
        // Simulate user stats
        const stats = {
            messages: Math.floor(Math.random() * 2000) + 500,
            connections: Math.floor(Math.random() * 3) + 1,
            responseRate: Math.floor(Math.random() * 20) + 80
        };
        
        const profileStats = document.querySelectorAll('.profile-stat h4');
        if (profileStats.length >= 3) {
            profileStats[0].textContent = stats.messages.toLocaleString();
            profileStats[1].textContent = stats.connections;
            profileStats[2].textContent = stats.responseRate + '%';
        }
        
        openModal('userProfileModal');
    }
}

function editUser(email) {
    showNotification('Fonctionnalité d\'édition en cours de développement', 'info');
}

// Real-time Updates
function setupRealTimeUpdates() {
    // Update metrics every 30 seconds
    setInterval(() => {
        if (currentTab === 'dashboard') {
            updateMetrics();
        }
    }, 30000);
    
    // Update activity feed every 60 seconds
    setInterval(() => {
        if (currentTab === 'dashboard') {
            updateRecentActivity();
        }
    }, 60000);
    
    // Simulate new user registrations
    setInterval(() => {
        addRandomUser();
    }, 120000); // Every 2 minutes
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
    
    // Re-render table if on users tab
    if (currentTab === 'users') {
        renderUsersTable();
    }
    
    showNotification(`Nouvel utilisateur inscrit: ${randomName}`, 'success');
}

// Charts Setup
function setupCharts() {
    // Simple chart simulation - in a real app, you'd use Chart.js or similar
    animateChartBars();
}

function animateChartBars() {
    const bars = document.querySelectorAll('.bar');
    bars.forEach((bar, index) => {
        setTimeout(() => {
            bar.style.opacity = '1';
            bar.style.transform = 'scaleY(1)';
        }, index * 200);
    });
}

// Statistics
function updateStatistics() {
    // Simulate statistics updates
    const bars = document.querySelectorAll('.bar');
    bars.forEach(bar => {
        const randomHeight = Math.floor(Math.random() * 40) + 60;
        bar.style.height = randomHeight + '%';
    });
    
    // Update progress bars
    const progressBars = document.querySelectorAll('.progress');
    progressBars.forEach(progress => {
        const randomWidth = Math.floor(Math.random() * 30) + 50;
        progress.style.width = randomWidth + '%';
    });
}

// Payment Data
function loadPaymentData() {
    // Simulate payment data loading
    showNotification('Données de paiement mises à jour', 'info');
}

// Message Data
function loadMessageData() {
    // Simulate message monitoring
    const messageFeed = document.querySelector('.message-feed');
    if (messageFeed) {
        // Add new message every few seconds when on messages tab
        if (currentTab === 'messages') {
            setTimeout(() => {
                addNewMessage();
            }, 3000);
        }
    }
}

function addNewMessage() {
    const messageFeed = document.querySelector('.message-feed');
    if (!messageFeed) return;
    
    const platforms = [
        { icon: 'fab fa-whatsapp', name: 'WhatsApp' },
        { icon: 'fab fa-facebook-messenger', name: 'Messenger' }
    ];
    
    const messages = [
        'Bonjour, j\'ai besoin d\'aide...',
        'Merci pour votre service',
        'Pouvez-vous m\'aider avec...',
        'Excellent service client !',
        'J\'aimerais avoir plus d\'informations'
    ];
    
    const platform = platforms[Math.floor(Math.random() * platforms.length)];
    const message = messages[Math.floor(Math.random() * messages.length)];
    const sender = generateRandomName();
    
    const messageItem = document.createElement('div');
    messageItem.className = 'message-item';
    messageItem.innerHTML = `
        <i class="${platform.icon}"></i>
        <div class="message-content">
            <p><strong>${sender}</strong> → Bot</p>
            <p>${message}</p>
            <span class="message-time">À l'instant</span>
        </div>
    `;
    
    messageFeed.insertBefore(messageItem, messageFeed.firstChild);
    
    // Keep only last 10 messages
    const messages_items = messageFeed.querySelectorAll('.message-item');
    if (messages_items.length > 10) {
        messageFeed.removeChild(messages_items[messages_items.length - 1]);
    }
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