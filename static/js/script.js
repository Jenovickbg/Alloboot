// Global variables
let currentUser = null;

// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    setupNavigation();
    setupModals();
    setupForms();
    setupDashboard();
    setupAnimations();
    setupLogout();
    checkAuthStatus();
}

function setupLogout() {
    document.querySelectorAll('a[data-logout="true"]').forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            var href = link.getAttribute('href') || '/';
            fetch('/api/auth/logout/', { method: 'POST', credentials: 'include' })
                .then(function () {
                    localStorage.removeItem('user');
                    window.location.href = href;
                })
                .catch(function () {
                    localStorage.removeItem('user');
                    window.location.href = href;
                });
        });
    });
}

// Navigation Setup
function setupNavigation() {
    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
        });
    }

    // Smooth scrolling for navigation links
    const navLinks = document.querySelectorAll('.nav-link[href^="#"]');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href').substring(1);
            scrollToSection(targetId);
            
            // Close mobile menu if open
            if (navMenu) {
                navMenu.classList.remove('active');
            }
        });
    });

    // Navbar background on scroll
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (navbar) {
            if (window.scrollY > 50) {
                navbar.style.background = 'rgba(255, 255, 255, 0.95)';
                navbar.style.backdropFilter = 'blur(10px)';
            } else {
                navbar.style.background = '#fff';
                navbar.style.backdropFilter = 'none';
            }
        }
    });
}

// Modal functionality
function setupModals() {
    // On ne ferme plus le modal quand on clique à l'extérieur.
    // La fermeture se fait uniquement via la croix ou les actions explicites.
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

function switchModal(currentModalId, targetModalId) {
    closeModal(currentModalId);
    setTimeout(() => {
        openModal(targetModalId);
    }, 300);
}

// Form handling
function setupForms() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }
}

function handleLogin(e) {
    e.preventDefault();

    const form = e.target;
    const submitButton = form.querySelector('button[type="submit"]');
    if (form.dataset.submitting === 'true') return;
    form.dataset.submitting = 'true';

    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const resetButton = showLoadingButton(submitButton);

    fetch('/api/auth/login/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
    })
        .then(async (response) => {
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const message = data.detail || 'Identifiants invalides.';
                throw new Error(message);
            }
            if (data.is_staff) {
                localStorage.removeItem('user');
                closeModal('loginModal');
                showNotification('Compte administrateur. Redirection vers le backoffice...', 'success');
                window.location.href = '/backoffice/';
                return;
            }
            currentUser = {
                name: data.username,
                email: data.email,
                plan: 'Gratuit',
            };
            localStorage.setItem('user', JSON.stringify(currentUser));
            closeModal('loginModal');
            showNotification('Connexion réussie. Redirection...', 'success');
            window.location.href = '/dashboard/';
        })
        .catch((error) => {
            showNotification(error.message || 'Erreur lors de la connexion.', 'error');
        })
        .finally(() => {
            form.dataset.submitting = '';
            if (typeof resetButton === 'function') resetButton();
        });
}

function handleSignup(e) {
    e.preventDefault();

    const form = e.target;
    const submitButton = form.querySelector('button[type="submit"]');
    if (form.dataset.submitting === 'true') return;
    form.dataset.submitting = 'true';

    const name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const company = document.getElementById('signupCompany').value.trim();

    const resetButton = showLoadingButton(submitButton);

    const usernameFromEmail = email.includes('@') ? email.split('@')[0] : email;

    fetch('/api/auth/register/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            username: usernameFromEmail || email,
            email: email,
            password: password,
            company: company || '',
        }),
    })
        .then(async (response) => {
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const errors = [];
                if (Array.isArray(data.username)) errors.push(data.username.join(' '));
                else if (data.username) errors.push(data.username);
                if (Array.isArray(data.email)) errors.push(data.email.join(' '));
                else if (data.email) errors.push(data.email);
                if (Array.isArray(data.password)) errors.push(data.password.join(' '));
                else if (data.password) errors.push(data.password);
                const message = errors.join(' ') || (data.detail || 'Erreur lors de la création du compte.');
                throw new Error(message);
            }

            currentUser = {
                name: name,
                email: email,
                company: company,
                plan: 'Gratuit',
            };

            localStorage.setItem('user', JSON.stringify(currentUser));
            closeModal('signupModal');
            showNotification('Compte créé avec succès. Redirection...', 'success');

            window.location.href = '/dashboard/';
        })
        .catch((error) => {
            showNotification(error.message || 'Erreur lors de la création du compte.', 'error');
        })
        .finally(() => {
            form.dataset.submitting = '';
            if (typeof resetButton === 'function') resetButton();
        });
}

function showLoadingButton(button) {
    if (!button) {
        return () => {};
    }
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Chargement...';
    button.disabled = true;
    return () => {
        button.innerHTML = originalText;
        button.disabled = false;
    };
}

// Dashboard functionality
function setupDashboard() {
    // Tab switching
    const menuItems = document.querySelectorAll('.menu-item[data-tab]');
    const tabContents = document.querySelectorAll('.tab-content');

    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            
            const targetTab = item.getAttribute('data-tab');
            
            // Remove active class from all menu items
            menuItems.forEach(mi => mi.classList.remove('active'));
            
            // Add active class to clicked item
            item.classList.add('active');
            
            // Hide all tab contents
            tabContents.forEach(tc => tc.classList.remove('active'));
            
            // Show target tab content
            const targetContent = document.getElementById(targetTab);
            if (targetContent) {
                targetContent.classList.add('active');
            }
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

    // Simulate real-time updates
    setupRealTimeUpdates();
}

function setupRealTimeUpdates() {
    // Simulate new messages
    setInterval(() => {
        updateMessageCount();
        updateActivityFeed();
    }, 30000); // Every 30 seconds

    // Simulate connection status checks
    setInterval(() => {
        checkConnectionStatus();
    }, 60000); // Every minute
}

function updateMessageCount() {
    const messageCountElement = document.querySelector('.stat-card .stat-info h3');
    if (messageCountElement) {
        let currentCount = parseInt(messageCountElement.textContent.replace(',', ''));
        currentCount += Math.floor(Math.random() * 5) + 1;
        messageCountElement.textContent = currentCount.toLocaleString();
    }
}

function updateActivityFeed() {
    const activityList = document.querySelector('.activity-list');
    if (activityList) {
        const activities = [
            {
                icon: 'fab fa-whatsapp',
                text: 'Nouveau message WhatsApp de Client',
                time: 'À l\'instant'
            },
            {
                icon: 'fab fa-facebook-messenger',
                text: 'Réponse automatique envoyée',
                time: 'Il y a 2 minutes'
            },
            {
                icon: 'fas fa-robot',
                text: 'Chatbot a traité une demande',
                time: 'Il y a 5 minutes'
            }
        ];

        const randomActivity = activities[Math.floor(Math.random() * activities.length)];
        
        const newActivity = document.createElement('div');
        newActivity.className = 'activity-item';
        newActivity.innerHTML = `
            <i class="${randomActivity.icon}"></i>
            <div class="activity-content">
                <p>${randomActivity.text}</p>
                <span class="activity-time">${randomActivity.time}</span>
            </div>
        `;

        activityList.insertBefore(newActivity, activityList.firstChild);

        // Remove old activities (keep only 5)
        const activities_items = activityList.querySelectorAll('.activity-item');
        if (activities_items.length > 5) {
            activityList.removeChild(activities_items[activities_items.length - 1]);
        }
    }
}

function checkConnectionStatus() {
    const connectionStatus = document.querySelectorAll('.connection-status');
    connectionStatus.forEach(status => {
        // Simulate random connection status
        const isConnected = Math.random() > 0.1; // 90% chance of being connected
        
        if (isConnected) {
            status.classList.add('connected');
            status.classList.remove('disconnected');
            status.innerHTML = '<i class="fas fa-check-circle"></i><span>Connecté</span>';
        } else {
            status.classList.add('disconnected');
            status.classList.remove('connected');
            status.innerHTML = '<i class="fas fa-times-circle"></i><span>Déconnecté</span>';
        }
    });
}

// Animations
function setupAnimations() {
    // Intersection Observer for scroll animations
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe elements for animation
    const animatedElements = document.querySelectorAll('.step, .feature-card, .pricing-card');
    animatedElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });

    // Floating icons animation
    const floatingIcons = document.querySelectorAll('.floating-icons i');
    floatingIcons.forEach((icon, index) => {
        icon.style.animationDelay = `${index * 0.5}s`;
    });
}

// Utility functions
function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        const offsetTop = section.offsetTop - 80; // Account for fixed navbar
        window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
        });
    }
}

function checkAuthStatus() {
    const userData = localStorage.getItem('user');
    const path = window.location.pathname;

    if (userData) {
        try {
            currentUser = JSON.parse(userData);
        } catch (e) {
            currentUser = null;
        }
        if (path.startsWith('/dashboard')) {
            updateDashboardUI();
            loadDashboardRealData();
        }
    } else {
        if (path.startsWith('/dashboard')) {
            window.location.href = '/';
        }
    }
}

function loadDashboardRealData() {
    fetch('/api/auth/me/', { credentials: 'include' })
        .then(function (res) {
            return res.json().then(function (data) {
                return { ok: res.ok, status: res.status, data: data };
            });
        })
        .then(function (result) {
            if (!result.ok) {
                if (result.status === 401) {
                    window.location.href = '/';
                }
                return;
            }
            var d = result.data;
            if (d && d.is_staff) {
                localStorage.removeItem('user');
                window.location.href = '/backoffice/';
                return;
            }
            var plan = d.profile && d.profile.plan ? d.profile.plan : {};
            currentUser = {
                name: d.username,
                email: d.email,
                plan: plan.name || 'Gratuit',
                company: (d.profile && d.profile.company) || '',
                planPrice: plan.price,
                messageLimit: plan.message_limit,
                connectionLimit: plan.connection_limit
            };
            localStorage.setItem('user', JSON.stringify(currentUser));
            updateDashboardUI();
            return fetch('/api/connections/', { credentials: 'include' }).then(function (r) { return r.json(); });
        })
        .then(function (connections) {
            if (!connections || !Array.isArray(connections)) connections = [];
            updateOverviewStats(connections);
            var listEl = document.getElementById('connections-list');
            if (listEl) renderConnectionsList(connections);
            updateSubscriptionFromCurrentUser(connections);
            if (document.getElementById('analytics-stats')) {
                fetch('/api/stats/', { credentials: 'include' })
                    .then(function (r) { return r.json(); })
                    .then(function (stats) { updateAnalyticsPage(stats); })
                    .catch(function () {});
            }
            if (document.getElementById('chatbot-config-form')) {
                loadChatbotConfig();
                setupChatbotForm();
            }
            // Connexions réelles (Facebook / WhatsApp) pour l'onglet Connexions
            if (document.getElementById('connections-list')) {
                loadChannelConnections();
            }
            // Conversations temps réel pour l'onglet Messages
            if (document.getElementById('messages-content')) {
                loadConversations();
            }
            // Règles et scénarios chatbot pour l'onglet Chatbot
            if (document.getElementById('bot-rules-section')) {
                setupBotRulesUI();
                loadBotRules();
            }
            if (document.getElementById('bot-flows-section')) {
                setupBotFlowsUI();
                loadBotFlows();
            }
            if (document.getElementById('preview-test-btn')) {
                setupChatbotTest();
            }
            if (document.getElementById('plans-list') || document.getElementById('subscription-container')) {
                loadBillingSubscriptionPage();
            }
        })
        .catch(function () {});
}

function updateAnalyticsPage(stats) {
    if (!stats) return;
    var totalEl = document.getElementById('stat-total-messages');
    if (totalEl) totalEl.textContent = (stats.messages_total || 0).toLocaleString('fr-FR');
    var connEl = document.getElementById('stat-analytics-connections');
    if (connEl) connEl.textContent = String(stats.connections_count || 0);
    var chartEl = document.getElementById('chart-by-platform');
    if (!chartEl) return;
    var total = stats.messages_total || 0;
    var wa = stats.whatsapp || 0;
    var fb = stats.facebook || 0;
    if (total === 0) {
        chartEl.innerHTML = '<p class="dashboard-empty">Aucun message pour le moment.</p>';
        return;
    }
    var waPct = Math.round((wa / total) * 100);
    var fbPct = 100 - waPct;
    chartEl.innerHTML =
        '<div class="chart-bar" style="height: ' + (waPct || 5) + '%;"><span>WhatsApp: ' + waPct + '%</span></div>' +
        '<div class="chart-bar" style="height: ' + (fbPct || 5) + '%;"><span>Messenger: ' + fbPct + '%</span></div>';
}

function loadChatbotConfig() {
    fetch('/api/chatbot-config/', { credentials: 'include' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            var welcome = document.getElementById('chatbot-welcome');
            if (welcome) welcome.value = data.welcome_message || '';
            var list = document.getElementById('chatbot-quick-replies');
            if (list) {
                list.innerHTML = '';
                var replies = data.quick_replies || [];
                replies.forEach(function (text) {
                    addQuickReplyRow(list, text);
                });
            }
            var auto = document.getElementById('chatbot-auto-reply');
            if (auto) auto.checked = !!data.auto_reply_enabled;
            var transfer = document.getElementById('chatbot-transfer-human');
            if (transfer) transfer.checked = !!data.transfer_to_human;
        })
        .catch(function () {});
}

function addQuickReplyRow(container, value) {
    if (!container) return;
    value = value || '';
    var div = document.createElement('div');
    div.className = 'response-item';
    div.innerHTML = '<input type="text" class="form-control" value="' + value.replace(/"/g, '&quot;') + '">' +
        '<button type="button" class="btn btn-danger btn-sm" title="Supprimer"><i class="fas fa-trash"></i></button>';
    container.appendChild(div);
    div.querySelector('button').addEventListener('click', function () {
        div.remove();
    });
}

function setupChatbotForm() {
    var addBtn = document.getElementById('chatbot-add-reply');
    var list = document.getElementById('chatbot-quick-replies');
    if (addBtn && list) {
        addBtn.addEventListener('click', function () {
            addQuickReplyRow(list, '');
        });
    }
    var saveBtn = document.getElementById('chatbot-save-btn');
    if (!saveBtn) return;
    saveBtn.addEventListener('click', function () {
        var welcome = document.getElementById('chatbot-welcome');
        var inputs = list ? list.querySelectorAll('.response-item input') : [];
        var quickReplies = [];
        for (var i = 0; i < inputs.length; i++) {
            var v = inputs[i].value.trim();
            if (v) quickReplies.push(v);
        }
        var auto = document.getElementById('chatbot-auto-reply');
        var transfer = document.getElementById('chatbot-transfer-human');
        var payload = {
            welcome_message: welcome ? welcome.value : '',
            quick_replies: quickReplies,
            auto_reply_enabled: auto ? auto.checked : true,
            transfer_to_human: transfer ? transfer.checked : false
        };
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enregistrement...';
        fetch('/api/chatbot-config/', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        })
            .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (result) {
                if (result.ok) {
                    showNotification('Configuration enregistrée.', 'success');
                } else {
                    showNotification(result.data.detail || 'Erreur lors de l\'enregistrement.', 'error');
                }
            })
            .catch(function () { showNotification('Erreur de connexion.', 'error'); })
            .finally(function () {
                saveBtn.disabled = false;
                saveBtn.innerHTML = '<i class="fas fa-save"></i> Enregistrer la configuration';
            });
    });
}

// ---------------------------------------------------------------------------
// Connexions réelles Facebook / WhatsApp (par entreprise)
// ---------------------------------------------------------------------------

function loadChannelConnections() {
    var container = document.getElementById('connections-list');
    if (!container) return;

    // Affiche un petit état de chargement
    container.innerHTML = '<p class="dashboard-loading">Chargement des connexions réelles...</p>';

    Promise.all([
        fetch('/api/facebook-pages/', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
        fetch('/api/whatsapp-numbers/', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]).then(function (results) {
        var pages = Array.isArray(results[0]) ? results[0] : [];
        var numbers = Array.isArray(results[1]) ? results[1] : [];
        renderChannelConnections(pages, numbers);
    });
}

function renderChannelConnections(pages, numbers) {
    var container = document.getElementById('connections-list');
    if (!container) return;
    container.innerHTML = '';

    if ((!pages || pages.length === 0) && (!numbers || numbers.length === 0)) {
        container.innerHTML = '<p class="dashboard-empty">Aucune connexion réelle trouvée. Une fois vos comptes Facebook et WhatsApp connectés via Meta, ils apparaîtront ici.</p>';
        return;
    }

    function createCard(title, iconClass, statusText, metaLines) {
        var card = document.createElement('div');
        card.className = 'connection-card';
        card.innerHTML =
            '<div class="connection-header">' +
            '<i class="' + iconClass + '"></i>' +
            '<h3>' + title + '</h3>' +
            '</div>' +
            '<div class="connection-status connected">' +
            '<i class="fas fa-check-circle"></i>' +
            '<span>' + statusText + '</span>' +
            '</div>' +
            '<div class="connection-info">' +
            metaLines.map(function (l) { return '<p>' + l + '</p>'; }).join('') +
            '</div>';
        return card;
    }

    (pages || []).forEach(function (p) {
        var meta = [
            '<strong>Nom de la page :</strong> ' + (p.page_name || '—'),
            '<strong>ID page :</strong> ' + (p.page_id || '—')
        ];
        container.appendChild(
            createCard('Page Facebook', 'fab fa-facebook-f', 'Connecté via Messenger', meta)
        );
    });

    (numbers || []).forEach(function (n) {
        var meta = [
            '<strong>Numéro :</strong> ' + (n.phone_number || '—'),
            '<strong>ID numéro :</strong> ' + (n.phone_number_id || '—')
        ];
        container.appendChild(
            createCard('WhatsApp Business', 'fab fa-whatsapp', 'Connecté via Cloud API', meta)
        );
    });
}

function updateOverviewStats(connections) {
    var totalMsg = 0;
    for (var i = 0; i < connections.length; i++) {
        totalMsg += connections[i].messages_per_month || 0;
    }
    var el = document.getElementById('stat-messages');
    if (el) el.textContent = totalMsg.toLocaleString('fr-FR');
    el = document.getElementById('stat-connections');
    if (el) el.textContent = String(connections.length);
}

function renderConnectionsList(connections) {
    var container = document.getElementById('connections-list');
    if (!container) return;
    var loading = document.getElementById('connections-loading');
    if (loading) loading.remove();

    var typeLabels = { facebook: 'Page Facebook', whatsapp: 'WhatsApp Business' };
    var typeIcons = { facebook: 'fab fa-facebook-f', whatsapp: 'fab fa-whatsapp' };

    if (connections.length === 0) {
        container.innerHTML = '<p class="dashboard-empty">Aucune connexion (données historiques). Vos connexions réelles Facebook et WhatsApp apparaîtront ci‑dessus.</p>';
        return;
    }

    container.innerHTML = '';
    connections.forEach(function (c) {
        var isConnected = c.status === 'connected';
        var card = document.createElement('div');
        card.className = 'connection-card';
        card.innerHTML =
            '<div class="connection-header">' +
            '<i class="' + (typeIcons[c.type] || 'fas fa-plug') + '"></i>' +
            '<h3>' + (typeLabels[c.type] || c.type) + '</h3>' +
            '</div>' +
            '<div class="connection-status ' + (isConnected ? 'connected' : 'disconnected') + '">' +
            '<i class="fas fa-' + (isConnected ? 'check-circle' : 'times-circle') + '"></i>' +
            '<span>' + (isConnected ? 'Connecté' : 'Non connecté') + '</span>' +
            '</div>' +
            '<div class="connection-info">' +
            '<p><strong>Nom :</strong> ' + (c.display_name || '—') + '</p>' +
            (c.messages_per_month != null ? '<p><strong>Messages ce mois :</strong> ' + c.messages_per_month.toLocaleString('fr-FR') + '</p>' : '') +
            '</div>' +
            '<div class="connection-actions">' +
            (isConnected ? '<button class="btn btn-outline btn-sm">Configurer</button><button class="btn btn-danger btn-sm">Déconnecter</button>' : '<button class="btn btn-primary">Connecter</button>') +
            '</div>';
        container.appendChild(card);
    });
}

// ---------------------------------------------------------------------------
// Conversations (liste + détail) basées sur l'API /api/conversations/
// ---------------------------------------------------------------------------

function loadConversations() {
    var container = document.getElementById('messages-content');
    if (!container) return;

    var listEl = document.getElementById('conversations-list');
    if (!listEl) {
        listEl = document.createElement('div');
        listEl.id = 'conversations-list';
        listEl.className = 'conversations-list';
        container.innerHTML = '';
        container.appendChild(listEl);
        var detail = document.createElement('div');
        detail.id = 'conversation-detail';
        detail.className = 'conversation-detail';
        detail.innerHTML = '<p class="dashboard-empty">Sélectionnez une conversation pour voir les messages.</p>';
        container.appendChild(detail);
    } else {
        listEl.innerHTML = '';
    }

    listEl.innerHTML = '<p class="dashboard-loading">Chargement des conversations...</p>';

    fetch('/api/conversations/', { credentials: 'include' })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (data) {
            var convs = Array.isArray(data) ? data : [];
            renderConversationList(convs);
        })
        .catch(function () {
            listEl.innerHTML = '<p class="dashboard-empty">Erreur lors du chargement des conversations.</p>';
        });
}

function renderConversationList(conversations) {
    var listEl = document.getElementById('conversations-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (!conversations || conversations.length === 0) {
        listEl.innerHTML = '<p class="dashboard-empty">Aucune conversation pour le moment.</p>';
        return;
    }

    conversations.forEach(function (c) {
        var item = document.createElement('div');
        item.className = 'conversation-item';
        var last = c.last_message || {};
        var preview = (last.message || '').substring(0, 80);
        var channelLabel = c.channel === 'whatsapp' ? 'WhatsApp' : 'Messenger';
        item.innerHTML =
            '<div class="conversation-main">' +
            '<div class="conversation-title"><strong>' + channelLabel + '</strong> - ' + (c.client_id || 'Client') + '</div>' +
            '<div class="conversation-preview">' + (preview || '[aucun message]') + '</div>' +
            '</div>' +
            '<div class="conversation-meta">' +
            (last.created_at ? '<span class="conversation-time">' + new Date(last.created_at).toLocaleString('fr-FR') + '</span>' : '') +
            '</div>';
        item.addEventListener('click', function () {
            loadConversationDetail(c.id);
        });
        listEl.appendChild(item);
    });
}

function loadConversationDetail(id) {
    var detailEl = document.getElementById('conversation-detail');
    if (!detailEl) return;
    detailEl.innerHTML = '<p class="dashboard-loading">Chargement de la conversation...</p>';

    fetch('/api/conversations/' + id + '/', { credentials: 'include' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
            if (!data) {
                detailEl.innerHTML = '<p class="dashboard-empty">Conversation introuvable.</p>';
                return;
            }
            renderConversationDetail(data);
        })
        .catch(function () {
            detailEl.innerHTML = '<p class="dashboard-empty">Erreur lors du chargement de la conversation.</p>';
        });
}

function renderConversationDetail(conv) {
    var detailEl = document.getElementById('conversation-detail');
    if (!detailEl) return;

    var channelLabel = conv.channel === 'whatsapp' ? 'WhatsApp' : 'Messenger';
    var header =
        '<div class="conversation-header">' +
        '<h3>' + channelLabel + ' - ' + (conv.client_id || 'Client') + '</h3>' +
        '<p>Conversation démarrée le ' + new Date(conv.created_at).toLocaleString('fr-FR') + '</p>' +
        '</div>';

    var msgsHtml = '<div class="conversation-messages">';
    (conv.messages || []).forEach(function (m) {
        var cssClass = m.sender === 'client' ? 'received' : 'sent';
        msgsHtml +=
            '<div class="message ' + cssClass + '">' +
            '<div class="message-content">' +
            '<p>' + (m.message || '') + '</p>' +
            '<span class="message-time">' + new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '</span>' +
            '</div>' +
            '</div>';
    });
    msgsHtml += '</div>';

    detailEl.innerHTML = header + msgsHtml;
}

// ---------------------------------------------------------------------------
// Règles chatbot (mot-clé → réponse) pour le dashboard
// ---------------------------------------------------------------------------

function loadBotRules() {
    var list = document.getElementById('bot-rules-list');
    if (!list) return;
    list.innerHTML = '<p class="dashboard-loading">Chargement des règles...</p>';

    fetch('/api/bot-rules/', { credentials: 'include' })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rules) {
            rules = Array.isArray(rules) ? rules : [];
            renderBotRules(rules);
        })
        .catch(function () {
            list.innerHTML = '<p class="dashboard-empty">Erreur lors du chargement des règles.</p>';
        });
}

function renderBotRules(rules) {
    var list = document.getElementById('bot-rules-list');
    if (!list) return;
    list.innerHTML = '';

    if (!rules || rules.length === 0) {
        list.innerHTML = '<p class="dashboard-empty">Aucune règle pour le moment. Ajoutez vos premières règles ci‑dessous.</p>';
        return;
    }

    rules.forEach(function (rule) {
        var row = document.createElement('div');
        row.className = 'bot-rule-row';
        row.innerHTML =
            '<div class="bot-rule-main">' +
            '<div><strong>Mot-clé :</strong> ' + (rule.keyword || '') + '</div>' +
            '<div class="bot-rule-response"><strong>Réponse :</strong> ' + (rule.response || '') + '</div>' +
            '</div>' +
            '<div class="bot-rule-actions">' +
            '<span class="status ' + (rule.is_active ? 'active' : 'inactive') + '">' + (rule.is_active ? 'Active' : 'Inactive') + '</span>' +
            '<button type="button" class="btn btn-outline btn-sm bot-rule-edit">Éditer</button>' +
            '<button type="button" class="btn btn-danger btn-sm bot-rule-delete">Supprimer</button>' +
            '</div>';

        row.querySelector('.bot-rule-edit').addEventListener('click', function () {
            fillBotRuleForm(rule);
        });
        row.querySelector('.bot-rule-delete').addEventListener('click', function () {
            deleteBotRule(rule.id);
        });

        list.appendChild(row);
    });
}

function setupBotRulesUI() {
    var form = document.getElementById('bot-rule-form');
    if (!form || form.dataset._initialized === 'true') return;
    form.dataset._initialized = 'true';

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        saveBotRule();
    });

    var cancelBtn = document.getElementById('bot-rule-cancel');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
            resetBotRuleForm();
        });
    }
}

function fillBotRuleForm(rule) {
    var idInput = document.getElementById('bot-rule-id');
    var keywordInput = document.getElementById('bot-rule-keyword');
    var responseInput = document.getElementById('bot-rule-response');
    var activeInput = document.getElementById('bot-rule-active');
    var submitBtn = document.getElementById('bot-rule-submit');

    if (!idInput || !keywordInput || !responseInput || !activeInput) return;

    idInput.value = rule.id;
    keywordInput.value = rule.keyword || '';
    responseInput.value = rule.response || '';
    activeInput.checked = !!rule.is_active;
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Mettre à jour la règle';
}

function resetBotRuleForm() {
    var idInput = document.getElementById('bot-rule-id');
    var keywordInput = document.getElementById('bot-rule-keyword');
    var responseInput = document.getElementById('bot-rule-response');
    var activeInput = document.getElementById('bot-rule-active');
    var submitBtn = document.getElementById('bot-rule-submit');

    if (idInput) idInput.value = '';
    if (keywordInput) keywordInput.value = '';
    if (responseInput) responseInput.value = '';
    if (activeInput) activeInput.checked = true;
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Enregistrer la règle';
}

function saveBotRule() {
    var idInput = document.getElementById('bot-rule-id');
    var keywordInput = document.getElementById('bot-rule-keyword');
    var responseInput = document.getElementById('bot-rule-response');
    var activeInput = document.getElementById('bot-rule-active');
    var submitBtn = document.getElementById('bot-rule-submit');

    if (!keywordInput || !responseInput) return;
    var keyword = keywordInput.value.trim();
    var response = responseInput.value.trim();
    var isActive = activeInput ? !!activeInput.checked : true;

    if (!keyword || !response) {
        showNotification('Mot-clé et réponse sont obligatoires.', 'error');
        return;
    }

    var id = idInput ? idInput.value : '';
    var url = id ? '/api/bot-rules/' + id + '/' : '/api/bot-rules/';
    var method = id ? 'PUT' : 'POST';

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enregistrement...';
    }

    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ keyword: keyword, response: response, is_active: isActive })
    })
        .then(function (r) { return r.ok ? r.json() : r.json().then(function (d) { throw d; }); })
        .then(function () {
            showNotification('Règle enregistrée.', 'success');
            resetBotRuleForm();
            loadBotRules();
        })
        .catch(function (err) {
            var msg = (err && err.detail) ? err.detail : 'Erreur lors de l\'enregistrement de la règle.';
            showNotification(msg, 'error');
        })
        .finally(function () {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> Enregistrer la règle';
            }
        });
}

function deleteBotRule(id) {
    if (!id) return;
    if (!confirm('Supprimer cette règle ?')) return;

    fetch('/api/bot-rules/' + id + '/', {
        method: 'DELETE',
        credentials: 'include'
    })
        .then(function (r) {
            if (!r.ok) throw new Error();
            showNotification('Règle supprimée.', 'success');
            loadBotRules();
        })
        .catch(function () {
            showNotification('Erreur lors de la suppression de la règle.', 'error');
        });
}

// ---------------------------------------------------------------------------
// Scénarios chatbot (flows) : liste, formulaire, étapes
// ---------------------------------------------------------------------------

function loadBotFlows() {
    var list = document.getElementById('bot-flows-list');
    if (!list) return;
    list.innerHTML = '<p class="dashboard-loading">Chargement des scénarios...</p>';

    fetch('/api/bot-flows/', { credentials: 'include' })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (flows) {
            flows = Array.isArray(flows) ? flows : [];
            renderBotFlows(flows);
        })
        .catch(function () {
            list.innerHTML = '<p class="dashboard-empty">Erreur lors du chargement des scénarios.</p>';
        });
}

function renderBotFlows(flows) {
    var list = document.getElementById('bot-flows-list');
    if (!list) return;
    list.innerHTML = '';

    if (!flows || flows.length === 0) {
        list.innerHTML = '<p class="dashboard-empty">Aucun scénario. Créez-en un ci-dessous.</p>';
        return;
    }

    flows.forEach(function (flow) {
        var row = document.createElement('div');
        row.className = 'bot-flow-row';
        var stepsPreview = (flow.steps || []).length + ' étape(s)';
        row.innerHTML =
            '<div class="bot-flow-main">' +
            '<div><strong>' + (flow.flow_name || '—') + '</strong></div>' +
            '<div class="bot-flow-meta">Mot-clé : ' + (flow.trigger_keyword || '—') + ' · ' + stepsPreview + '</div>' +
            '</div>' +
            '<div class="bot-flow-actions">' +
            '<span class="status ' + (flow.is_active ? 'active' : 'inactive') + '">' + (flow.is_active ? 'Actif' : 'Inactif') + '</span>' +
            '<button type="button" class="btn btn-outline btn-sm bot-flow-edit">Éditer</button>' +
            '<button type="button" class="btn btn-danger btn-sm bot-flow-delete">Supprimer</button>' +
            '</div>';
        row.querySelector('.bot-flow-edit').addEventListener('click', function () {
            loadBotFlowForEdit(flow.id);
        });
        row.querySelector('.bot-flow-delete').addEventListener('click', function () {
            deleteBotFlow(flow.id);
        });
        list.appendChild(row);
    });
}

function loadBotFlowForEdit(flowId) {
    fetch('/api/bot-flows/' + flowId + '/', { credentials: 'include' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (flow) {
            if (!flow) return;
            fillBotFlowForm(flow);
        })
        .catch(function () {});
}

function fillBotFlowForm(flow) {
    var idEl = document.getElementById('bot-flow-id');
    var nameEl = document.getElementById('bot-flow-name');
    var triggerEl = document.getElementById('bot-flow-trigger');
    var activeEl = document.getElementById('bot-flow-active');
    var stepsContainer = document.getElementById('bot-flow-steps-container');
    var submitBtn = document.getElementById('bot-flow-submit');
    if (!stepsContainer) return;

    if (idEl) idEl.value = flow.id || '';
    if (nameEl) nameEl.value = flow.flow_name || '';
    if (triggerEl) triggerEl.value = flow.trigger_keyword || '';
    if (activeEl) activeEl.checked = !!flow.is_active;
    stepsContainer.innerHTML = '';
    (flow.steps || []).sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).forEach(function (s, i) {
        addBotFlowStepRow(stepsContainer, s.message || '', s.order !== undefined ? s.order : i);
    });
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Mettre à jour le scénario';
}

function resetBotFlowForm() {
    var idEl = document.getElementById('bot-flow-id');
    var nameEl = document.getElementById('bot-flow-name');
    var triggerEl = document.getElementById('bot-flow-trigger');
    var activeEl = document.getElementById('bot-flow-active');
    var stepsContainer = document.getElementById('bot-flow-steps-container');
    var submitBtn = document.getElementById('bot-flow-submit');

    if (idEl) idEl.value = '';
    if (nameEl) nameEl.value = '';
    if (triggerEl) triggerEl.value = '';
    if (activeEl) activeEl.checked = true;
    if (stepsContainer) stepsContainer.innerHTML = '';
    if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> Enregistrer le scénario';
}

function addBotFlowStepRow(container, message, order) {
    if (!container) return;
    var div = document.createElement('div');
    div.className = 'flow-step-row';
    var orderVal = order !== undefined ? order : container.children.length;
    div.innerHTML =
        '<input type="number" class="form-control flow-step-order" min="0" value="' + orderVal + '" placeholder="Ordre">' +
        '<textarea class="form-control flow-step-message" rows="2" placeholder="Message de cette étape"></textarea>' +
        '<button type="button" class="btn btn-danger btn-sm flow-step-remove"><i class="fas fa-trash"></i></button>';
    var ta = div.querySelector('.flow-step-message');
    if (ta && message) ta.value = message;
    div.querySelector('.flow-step-remove').addEventListener('click', function () { div.remove(); });
    container.appendChild(div);
}

function setupBotFlowsUI() {
    var form = document.getElementById('bot-flow-form');
    var addStepBtn = document.getElementById('bot-flow-add-step');
    var stepsContainer = document.getElementById('bot-flow-steps-container');
    var cancelBtn = document.getElementById('bot-flow-cancel');
    if (!form || form.dataset._flowsInit === 'true') return;
    form.dataset._flowsInit = 'true';

    if (addStepBtn && stepsContainer) {
        addStepBtn.addEventListener('click', function () {
            addBotFlowStepRow(stepsContainer, '', stepsContainer.children.length);
        });
    }
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
            resetBotFlowForm();
        });
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        saveBotFlow();
    });
}

function saveBotFlow() {
    var idEl = document.getElementById('bot-flow-id');
    var nameEl = document.getElementById('bot-flow-name');
    var triggerEl = document.getElementById('bot-flow-trigger');
    var activeEl = document.getElementById('bot-flow-active');
    var stepsContainer = document.getElementById('bot-flow-steps-container');
    var submitBtn = document.getElementById('bot-flow-submit');

    var flowName = nameEl ? nameEl.value.trim() : '';
    var triggerKeyword = triggerEl ? triggerEl.value.trim() : '';
    if (!flowName) {
        showNotification('Nom du scénario requis.', 'error');
        return;
    }

    var steps = [];
    if (stepsContainer) {
        var rows = stepsContainer.querySelectorAll('.flow-step-row');
        for (var i = 0; i < rows.length; i++) {
            var orderInput = rows[i].querySelector('.flow-step-order');
            var msgInput = rows[i].querySelector('.flow-step-message');
            var order = orderInput && orderInput.value !== '' ? parseInt(orderInput.value, 10) : i;
            var msg = msgInput ? msgInput.value.trim() : '';
            if (msg) steps.push({ message: msg, order: order });
        }
    }
    steps.sort(function (a, b) { return a.order - b.order; });

    var id = idEl ? idEl.value : '';
    var url = id ? '/api/bot-flows/' + id + '/' : '/api/bot-flows/';
    var method = id ? 'PUT' : 'POST';
    var payload = {
        flow_name: flowName,
        trigger_keyword: triggerKeyword,
        is_active: activeEl ? activeEl.checked : true,
        steps: steps
    };

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enregistrement...';
    }
    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
    })
        .then(function (r) { return r.ok ? r.json() : r.json().then(function (d) { throw d; }); })
        .then(function () {
            showNotification('Scénario enregistré.', 'success');
            resetBotFlowForm();
            loadBotFlows();
        })
        .catch(function (err) {
            var msg = (err && err.detail) ? err.detail : (err && err.flow_name && err.flow_name[0]) ? err.flow_name[0] : 'Erreur lors de l\'enregistrement.';
            showNotification(typeof msg === 'string' ? msg : 'Erreur', 'error');
        })
        .finally(function () {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = id ? '<i class="fas fa-save"></i> Mettre à jour le scénario' : '<i class="fas fa-save"></i> Enregistrer le scénario';
            }
        });
}

function deleteBotFlow(id) {
    if (!id) return;
    if (!confirm('Supprimer ce scénario ?')) return;
    fetch('/api/bot-flows/' + id + '/', { method: 'DELETE', credentials: 'include' })
        .then(function (r) {
            if (!r.ok) throw new Error();
            showNotification('Scénario supprimé.', 'success');
            resetBotFlowForm();
            loadBotFlows();
        })
        .catch(function () {
            showNotification('Erreur lors de la suppression.', 'error');
        });
}

// ---------------------------------------------------------------------------
// Test du chatbot dans l’aperçu (appel API sans enregistrer en prod)
// ---------------------------------------------------------------------------

function setupChatbotTest() {
    var btn = document.getElementById('preview-test-btn');
    var input = document.getElementById('preview-test-input');
    var bubble = document.getElementById('preview-bot-bubble');
    var responsesArea = document.getElementById('preview-responses');
    if (!btn || !input) return;

    function sendTest() {
        var msg = (input.value || '').trim();
        if (!msg) return;
        if (bubble) bubble.textContent = 'Envoi...';
        if (responsesArea) responsesArea.innerHTML = '';

        fetch('/api/chatbot-test/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ message: msg })
        })
            .then(function (r) { return r.json().then(function (data) { return { ok: r.ok, data: data }; }); })
            .then(function (result) {
                if (result.ok && result.data.response !== undefined) {
                    if (bubble) bubble.textContent = result.data.response;
                    if (responsesArea) {
                        var div = document.createElement('div');
                        div.className = 'preview-response-line';
                        div.textContent = 'Réponse : ' + result.data.response;
                        responsesArea.appendChild(div);
                    }
                } else {
                    var errMsg = (result.data && result.data.detail) ? result.data.detail : 'Erreur lors du test.';
                    if (bubble) bubble.textContent = errMsg;
                    showNotification(errMsg, 'error');
                }
            })
            .catch(function () {
                if (bubble) bubble.textContent = 'Erreur de connexion.';
                showNotification('Erreur de connexion.', 'error');
            });
    }

    btn.addEventListener('click', sendTest);
    input.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') sendTest();
    });
}

// ---------------------------------------------------------------------------
// Page Abonnement / Tarifs : plans, souscription, passage d'un plan à l'autre
// ---------------------------------------------------------------------------

var currentBillingSubscription = null;
var currentBillingPlans = [];

function loadBillingSubscriptionPage() {
    var listEl = document.getElementById('plans-list');
    if (!listEl) return;
    listEl.innerHTML = '<p class="dashboard-loading">Chargement des offres...</p>';

    Promise.all([
        fetch('/api/billing/plans/', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : []; }),
        fetch('/api/billing/subscription/', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : Promise.resolve({}); })
    ]).then(function (results) {
        var plans = Array.isArray(results[0]) ? results[0] : [];
        var subData = results[1] || {};
        currentBillingPlans = plans;
        currentBillingSubscription = subData.subscription || null;
        var currentPlan = subData.plan || null;
        var currentPlanCode = currentPlan ? currentPlan.code : null;

        renderBillingCurrentPlan(subData);
        renderPlansList(plans, currentPlanCode);
        setupPlanButtons(plans, currentPlanCode);
        setupBillingModal();
    }).catch(function () {
        if (listEl) listEl.innerHTML = '<p class="dashboard-empty">Impossible de charger les offres.</p>';
    });
}

function renderBillingCurrentPlan(subData) {
    var sub = subData.subscription;
    var plan = subData.plan;
    var nameEl = document.getElementById('plan-name');
    var amountEl = document.getElementById('plan-amount');
    var currencyEl = document.getElementById('plan-currency');
    var periodEl = document.getElementById('plan-period-info');
    var usageText = document.getElementById('usage-messages-text');
    var usageBar = document.getElementById('usage-messages-bar');
    var renewBtn = document.getElementById('btn-renew-plan');

    if (!plan) {
        if (nameEl) nameEl.textContent = 'Aucun plan';
        if (amountEl) amountEl.textContent = '—';
        if (currencyEl) currencyEl.textContent = 'FC';
        if (periodEl) periodEl.textContent = 'Choisissez un plan ci-dessous pour commencer.';
        if (usageText) usageText.textContent = '0 / —';
        if (usageBar) usageBar.style.width = '0%';
        if (renewBtn) renewBtn.style.display = 'none';
        return;
    }

    if (nameEl) nameEl.textContent = plan.name || 'Plan';
    if (amountEl) amountEl.textContent = plan.price != null ? String(plan.price) : '0';
    if (currencyEl) currencyEl.textContent = plan.currency || 'FC';

    if (sub && sub.current_period_end) {
        var end = new Date(sub.current_period_end);
        if (periodEl) periodEl.textContent = 'Période jusqu\'au ' + end.toLocaleDateString('fr-FR') + '.';
    } else if (periodEl) {
        periodEl.textContent = '';
    }

    var used = (sub && sub.messages_used_in_period != null) ? sub.messages_used_in_period : 0;
    var limit = plan.message_limit_per_month;
    var limitLabel = limit == null ? 'Illimité' : limit.toLocaleString('fr-FR');
    if (usageText) usageText.textContent = used.toLocaleString('fr-FR') + ' / ' + limitLabel;
    if (usageBar) {
        if (limit != null && limit > 0) {
            var pct = Math.min(100, Math.round((used / limit) * 100));
            usageBar.style.width = pct + '%';
        } else {
            usageBar.style.width = '0%';
        }
    }

    var showRenew = sub && plan.code !== 'FREE' && sub.status === 'active';
    if (renewBtn) {
        renewBtn.style.display = showRenew ? 'inline-block' : 'none';
        renewBtn.onclick = showRenew ? openRenewModal : null;
    }
}

function openRenewModal() {
    paymentModalPlanCode = null;
    paymentModalIsRenew = true;
    var modal = document.getElementById('modal-phone-payment');
    var title = document.getElementById('modal-phone-title');
    var desc = document.getElementById('modal-phone-desc');
    var input = document.getElementById('payment-phone');
    if (!modal || !input) return;
    if (title) title.textContent = 'Renouveler l\'abonnement';
    if (desc) desc.textContent = 'Entrez votre numéro à 10 chiffres pour recevoir la demande de paiement.';
    input.value = '';
    modal.style.display = 'flex';
    input.focus();
}

function renderPlansList(plans, currentPlanCode) {
    var listEl = document.getElementById('plans-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    var supportLabels = { 'EMAIL': 'Support email', 'PRIORITY': 'Support prioritaire', '24_7': 'Support 24/7' };
    plans.forEach(function (p) {
        var isCurrent = p.code === currentPlanCode;
        // On n'affiche pas le plan actuel dans la grille « Choisir un plan »
        if (isCurrent) return;
        var limitLabel = p.message_limit_per_month == null ? 'Messages illimités' : p.message_limit_per_month.toLocaleString('fr-FR') + ' messages / mois';
        var tile = document.createElement('div');
        tile.className = 'plan-tile';
        tile.setAttribute('data-plan-code', p.code);
        var btnLabel;
        if (!currentPlanCode && p.code === 'FREE') {
            // Premier abonnement : texte plus clair pour le plan gratuit
            btnLabel = 'Activer ce plan gratuit';
        } else {
            btnLabel = 'Passer à ce plan';
        }
        tile.innerHTML =
            '<h4>' + (p.name || p.code) + '</h4>' +
            '<div class="price">' + (p.price != null ? p.price : 0) + ' ' + (p.currency || 'FC') + ' <span class="period">/mois</span></div>' +
            '<div class="limit">' + limitLabel + '</div>' +
            '<div class="support">' + (supportLabels[p.support_level] || p.support_level) + '</div>' +
            '<button type="button" class="btn btn-plan btn-primary" data-plan-code="' + p.code + '">' +
            btnLabel +
            '</button>';
        listEl.appendChild(tile);
    });
}

function setupPlanButtons(plans, currentPlanCode) {
    document.querySelectorAll('.plan-tile .btn-plan:not(.current-plan)').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var code = btn.getAttribute('data-plan-code');
            if (!code) return;
            if (code === 'FREE') {
                if (!confirm('Passer au plan Gratuit ? Votre abonnement payant sera remplacé.')) return;
                submitSubscribe(code, null);
            } else {
                openPaymentModal(code);
            }
        });
    });
}

var paymentModalPlanCode = null;
var paymentModalIsRenew = false;

function openPaymentModal(planCode) {
    paymentModalPlanCode = planCode;
    paymentModalIsRenew = false;
    var modal = document.getElementById('modal-phone-payment');
    var title = document.getElementById('modal-phone-title');
    var desc = document.getElementById('modal-phone-desc');
    var input = document.getElementById('payment-phone');
    if (!modal || !input) return;
    var plan = currentBillingPlans.find(function (p) { return p.code === planCode; });
    if (title) title.textContent = 'Payer — ' + (plan ? plan.name : planCode);
    if (desc) desc.textContent = 'Entrez votre numéro à 10 chiffres pour recevoir la demande de paiement (Labyrinthe).';
    input.value = '';
    modal.style.display = 'flex';
    input.focus();
}

function closePaymentModal() {
    var modal = document.getElementById('modal-phone-payment');
    if (modal) modal.style.display = 'none';
    paymentModalPlanCode = null;
    paymentModalIsRenew = false;
}

function setupBillingModal() {
    var modal = document.getElementById('modal-phone-payment');
    var closeBtn = document.getElementById('modal-phone-close');
    var cancelBtn = document.getElementById('modal-phone-cancel');
    var confirmBtn = document.getElementById('payment-confirm-btn');
    var input = document.getElementById('payment-phone');
    if (!modal) return;

    function close() { closePaymentModal(); }
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (cancelBtn) cancelBtn.addEventListener('click', close);
    modal.addEventListener('click', function (e) {
        if (e.target === modal) close();
    });

    if (confirmBtn && input) {
        confirmBtn.addEventListener('click', function () {
            var phone = (input.value || '').replace(/\s/g, '');
            if (paymentModalIsRenew) {
                if (phone.length < 10) {
                    showNotification('Entrez un numéro à 10 chiffres.', 'error');
                    return;
                }
                submitRenew(phone);
                close();
                return;
            }
            if (!paymentModalPlanCode) return;
            if (paymentModalPlanCode !== 'FREE' && phone.length < 10) {
                showNotification('Entrez un numéro à 10 chiffres.', 'error');
                return;
            }
            submitSubscribe(paymentModalPlanCode, phone);
            close();
        });
    }
}

function submitRenew(phone) {
    var btn = document.getElementById('payment-confirm-btn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Envoi...'; }
    fetch('/api/billing/renew/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ phone: phone })
    })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
            if (res.ok) {
                showNotification('Paiement initié. Complétez sur votre téléphone.', 'success');
                loadBillingSubscriptionPage();
            } else {
                showNotification(res.data.detail || 'Erreur.', 'error');
            }
        })
        .catch(function () { showNotification('Erreur de connexion.', 'error'); })
        .finally(function () {
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-mobile-alt"></i> Payer'; }
        });
}

function submitSubscribe(planCode, phone) {
    var btn = document.getElementById('payment-confirm-btn');
    var payload = { plan_code: planCode };
    if (phone) payload.phone = phone;

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Envoi...';
    }
    fetch('/api/billing/subscribe/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
    })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
            if (res.ok) {
                if (res.data.status === 'active') {
                    showNotification('Abonnement activé.', 'success');
                } else {
                    showNotification('Paiement initié. Complétez le paiement sur votre téléphone.', 'success');
                }
                loadBillingSubscriptionPage();
                if (currentUser) {
                    currentUser.plan = res.data.plan ? res.data.plan.name : planCode;
                    updateDashboardUI();
                }
            } else {
                showNotification(res.data.detail || 'Erreur lors de la souscription.', 'error');
            }
        })
        .catch(function () {
            showNotification('Erreur de connexion.', 'error');
        })
        .finally(function () {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-mobile-alt"></i> Payer';
            }
        });
}

function updateSubscriptionFromCurrentUser(connections) {
    if (!currentUser) return;
    var nameEl = document.getElementById('plan-name');
    if (nameEl) nameEl.textContent = 'Plan ' + (currentUser.plan || 'Gratuit');
    var amountEl = document.getElementById('plan-amount');
    if (amountEl) amountEl.textContent = currentUser.planPrice != null ? String(currentUser.planPrice) : '0';
    var limitMsg = currentUser.messageLimit;
    var limitConn = currentUser.connectionLimit;
    var usedMsg = 0;
    var usedConn = Array.isArray(connections) ? connections.length : 0;
    if (Array.isArray(connections)) {
        connections.forEach(function (c) { usedMsg += c.messages_per_month || 0; });
    }
    var msgText = document.getElementById('usage-messages-text');
    if (msgText) msgText.textContent = usedMsg.toLocaleString('fr-FR') + ' / ' + (limitMsg != null ? limitMsg.toLocaleString('fr-FR') : '—');
    var connText = document.getElementById('usage-connections-text');
    if (connText) connText.textContent = usedConn + ' / ' + (limitConn != null ? limitConn : '—');
    var bar = document.getElementById('usage-messages-bar');
    if (bar && limitMsg && limitMsg > 0) {
        var pct = Math.min(100, Math.round((usedMsg / limitMsg) * 100));
        bar.style.width = pct + '%';
    }
}

function updateDashboardUI() {
    if (currentUser) {
        var userNameElement = document.querySelector('.user-name');
        var userPlanElement = document.querySelector('.user-plan');
        if (userNameElement) userNameElement.textContent = currentUser.name || currentUser.email || '—';
        if (userPlanElement) userPlanElement.textContent = 'Plan ' + (currentUser.plan || 'Gratuit');
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#dc2626' : '#2563eb'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.1);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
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

// Chat functionality (for dashboard)
function sendMessage(message) {
    const chatMessages = document.querySelector('.chat-messages');
    if (chatMessages && message.trim()) {
        // Add user message
        const userMessage = document.createElement('div');
        userMessage.className = 'message sent';
        userMessage.innerHTML = `
            <div class="message-content">
                <p>${message}</p>
                <span class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
            </div>
        `;
        chatMessages.appendChild(userMessage);
        
        // Simulate bot response
        setTimeout(() => {
            const botMessage = document.createElement('div');
            botMessage.className = 'message received';
            botMessage.innerHTML = `
                <div class="message-content">
                    <p>Merci pour votre message. Un de nos agents va vous répondre rapidement.</p>
                    <span class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
            `;
            chatMessages.appendChild(botMessage);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }, 1000);
        
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}

// Setup chat input
document.addEventListener('DOMContentLoaded', function() {
    const chatInput = document.querySelector('.chat-input input');
    const chatSendBtn = document.querySelector('.chat-input .btn');
    
    if (chatInput && chatSendBtn) {
        chatSendBtn.addEventListener('click', () => {
            sendMessage(chatInput.value);
            chatInput.value = '';
        });
        
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendMessage(chatInput.value);
                chatInput.value = '';
            }
        });
    }
});

// Export functions for global access
window.openModal = openModal;
window.closeModal = closeModal;
window.switchModal = switchModal;
window.scrollToSection = scrollToSection;