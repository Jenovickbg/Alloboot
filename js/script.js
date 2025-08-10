// Global variables
let currentUser = null;

// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Navigation functionality
    setupNavigation();
    setupModals();
    setupForms();
    setupDashboard();
    setupAnimations();
    
    // Check if user is logged in
    checkAuthStatus();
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
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    // Simulate login process
    showLoadingButton(e.target.querySelector('button[type="submit"]'));
    
    setTimeout(() => {
        // Simulate successful login
        currentUser = {
            name: 'John Doe',
            email: email,
            plan: 'Standard'
        };
        
        localStorage.setItem('user', JSON.stringify(currentUser));
        closeModal('loginModal');
        
        // Redirect to dashboard
        window.location.href = 'dashboard.html';
    }, 1500);
}

function handleSignup(e) {
    e.preventDefault();
    
    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    const company = document.getElementById('signupCompany').value;

    // Simulate signup process
    showLoadingButton(e.target.querySelector('button[type="submit"]'));
    
    setTimeout(() => {
        // Simulate successful signup
        currentUser = {
            name: name,
            email: email,
            company: company,
            plan: 'Gratuit'
        };
        
        localStorage.setItem('user', JSON.stringify(currentUser));
        closeModal('signupModal');
        
        // Show success message
        showNotification('Compte créé avec succès ! Redirection...', 'success');
        
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 2000);
    }, 1500);
}

function showLoadingButton(button) {
    const originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Chargement...';
    button.disabled = true;
    
    setTimeout(() => {
        button.innerHTML = originalText;
        button.disabled = false;
    }, 1500);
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
    if (userData) {
        currentUser = JSON.parse(userData);
        
        // Update UI if on dashboard
        if (window.location.pathname.includes('dashboard.html')) {
            updateDashboardUI();
        }
    }
}

function updateDashboardUI() {
    if (currentUser) {
        const userNameElement = document.querySelector('.user-name');
        const userPlanElement = document.querySelector('.user-plan');
        
        if (userNameElement) {
            userNameElement.textContent = currentUser.name;
        }
        
        if (userPlanElement) {
            userPlanElement.textContent = `Plan ${currentUser.plan}`;
        }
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