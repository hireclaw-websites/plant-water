// PlantWater - Plant Care Tracker
// LocalStorage-based plant watering schedule tracker

(function() {
    'use strict';

    // Plant type emojis
    const PLANT_EMOJIS = {
        indoor: '🪴',
        outdoor: '🌳',
        succulent: '🌵',
        flower: '🌸',
        herb: '🌿'
    };

    // DOM Elements
    const plantForm = document.getElementById('plant-form');
    const plantList = document.getElementById('plant-list');
    const emptyState = document.getElementById('empty-state');
    const notificationContainer = document.getElementById('notification-container');
    const filterBtns = document.querySelectorAll('.filter-btn');

    // Stats elements
    const totalPlantsEl = document.getElementById('total-plants');
    const needsWaterEl = document.getElementById('needs-water');
    const wateredTodayEl = document.getElementById('watered-today');

    // State
    let plants = [];
    let currentFilter = 'all';

    // Initialize
    function init() {
        loadPlants();
        setupEventListeners();
        checkNotifications();
        
        // Check for plants needing water every minute
        setInterval(() => {
            checkNotifications();
            renderPlants();
        }, 60000);
    }

    // Event Listeners
    function setupEventListeners() {
        plantForm.addEventListener('submit', handleAddPlant);
        
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentFilter = btn.dataset.filter;
                renderPlants();
            });
        });
    }

    // Load plants from localStorage
    function loadPlants() {
        const stored = localStorage.getItem('plantwater_plants');
        if (stored) {
            try {
                plants = JSON.parse(stored);
            } catch (e) {
                plants = [];
            }
        }
        renderPlants();
        updateStats();
    }

    // Save plants to localStorage
    function savePlants() {
        localStorage.setItem('plantwater_plants', JSON.stringify(plants));
    }

    // Add new plant
    function handleAddPlant(e) {
        e.preventDefault();
        
        const name = document.getElementById('plant-name').value.trim();
        const frequency = parseInt(document.getElementById('water-frequency').value);
        const type = document.getElementById('plant-type').value;
        
        if (!name || !frequency) return;
        
        const plant = {
            id: Date.now().toString(),
            name,
            frequency,
            type,
            lastWatered: null,
            createdAt: new Date().toISOString()
        };
        
        plants.push(plant);
        savePlants();
        renderPlants();
        updateStats();
        
        // Reset form
        plantForm.reset();
        document.getElementById('water-frequency').value = '7';
        
        showNotification(`Added ${name} to your garden! 🌱`, 'success');
    }

    // Water a plant
    function waterPlant(plantId) {
        const plant = plants.find(p => p.id === plantId);
        if (!plant) return;
        
        plant.lastWatered = new Date().toISOString();
        savePlants();
        renderPlants();
        updateStats();
        
        showNotification(`💧 ${plant.name} has been watered!`, 'success');
        
        // Request notification permission if not granted
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    // Delete a plant
    function deletePlant(plantId) {
        const plant = plants.find(p => p.id === plantId);
        if (!plant) return;
        
        if (confirm(`Delete ${plant.name}?`)) {
            plants = plants.filter(p => p.id !== plantId);
            savePlants();
            renderPlants();
            updateStats();
            showNotification(`${plant.name} removed`, 'info');
        }
    }

    // Calculate days since last watered
    function getDaysSinceWatered(plant) {
        if (!plant.lastWatered) return null;
        const last = new Date(plant.lastWatered);
        const now = new Date();
        const diffMs = now - last;
        return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }

    // Calculate days until next watering
    function getDaysUntilWater(plant) {
        const daysSince = getDaysSinceWatered(plant);
        if (daysSince === null) return null;
        return plant.frequency - daysSince;
    }

    // Get plant status
    function getPlantStatus(plant) {
        const daysUntil = getDaysUntilWater(plant);
        
        if (daysUntil === null) return 'new';
        if (daysUntil < 0) return 'urgent';
        if (daysUntil <= 1) return 'warning';
        return 'good';
    }

    // Format relative time
    function formatTimeAgo(dateString) {
        if (!dateString) return 'Never';
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays === 1) return 'Yesterday';
        return `${diffDays} days ago`;
    }

    // Get status text
    function getStatusText(plant) {
        const status = getPlantStatus(plant);
        const daysUntil = getDaysUntilWater(plant);
        
        switch (status) {
            case 'new':
                return 'New plant - needs water!';
            case 'urgent':
                return `Overdue by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) !== 1 ? 's' : ''}!`;
            case 'warning':
                return daysUntil === 0 ? 'Water today!' : 'Water tomorrow';
            case 'good':
                return `${daysUntil} days until water`;
            default:
                return '';
        }
    }

    // Filter plants
    function getFilteredPlants() {
        switch (currentFilter) {
            case 'needs-water':
                return plants.filter(p => {
                    const status = getPlantStatus(p);
                    return status === 'urgent' || status === 'warning' || status === 'new';
                });
            case 'recently-watered':
                return plants.filter(p => {
                    const status = getPlantStatus(p);
                    return status === 'good';
                });
            default:
                return plants;
        }
    }

    // Render plants
    function renderPlants() {
        const filtered = getFilteredPlants();
        
        if (filtered.length === 0) {
            plantList.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }
        
        emptyState.classList.add('hidden');
        
        // Sort: urgent first, then warning, then good, then new
        const sorted = [...filtered].sort((a, b) => {
            const statusOrder = { urgent: 0, warning: 1, new: 2, good: 3 };
            return statusOrder[getPlantStatus(a)] - statusOrder[getPlantStatus(b)];
        });
        
        plantList.innerHTML = sorted.map(plant => {
            const status = getPlantStatus(plant);
            const daysSince = getDaysSinceWatered(plant);
            const daysUntil = getDaysUntilWater(plant);
            const statusText = getStatusText(plant);
            
            // Calculate progress bar width
            let progressPercent = 100;
            if (daysUntil !== null) {
                progressPercent = Math.max(0, Math.min(100, (daysUntil / plant.frequency) * 100));
            }
            
            return `
                <div class="plant-card ${status}">
                    <div class="plant-icon">${PLANT_EMOJIS[plant.type] || '🌱'}</div>
                    <div class="plant-info">
                        <div class="plant-name">${escapeHtml(plant.name)}</div>
                        <div class="plant-meta">
                            <span>💧 Every ${plant.frequency} days</span>
                            <span>🕐 ${formatTimeAgo(plant.lastWatered)}</span>
                        </div>
                        <div class="water-progress">
                            <div class="water-progress-bar ${status}" style="width: ${progressPercent}%"></div>
                        </div>
                    </div>
                    <div class="plant-actions">
                        <span class="status-badge ${status}">${statusText}</span>
                        <button class="btn btn-water" onclick="plantApp.waterPlant('${plant.id}')" title="Water plant">
                            💧 Water
                        </button>
                        <button class="btn btn-delete" onclick="plantApp.deletePlant('${plant.id}')" title="Delete plant">
                            🗑️
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Update statistics
    function updateStats() {
        totalPlantsEl.textContent = plants.length;
        
        const needsWater = plants.filter(p => {
            const status = getPlantStatus(p);
            return status === 'urgent' || status === 'warning' || status === 'new';
        }).length;
        needsWaterEl.textContent = needsWater;
        
        const wateredToday = plants.filter(p => {
            if (!p.lastWatered) return false;
            const last = new Date(p.lastWatered);
            const now = new Date();
            return last.toDateString() === now.toDateString();
        }).length;
        wateredTodayEl.textContent = wateredToday;
    }

    // Show notification
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
        notification.innerHTML = `
            <span>${icon}</span>
            <span>${escapeHtml(message)}</span>
        `;
        
        notificationContainer.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // Check for notifications
    function checkNotifications() {
        if (!('Notification' in window)) return;
        if (Notification.permission !== 'granted') return;
        
        const urgentPlants = plants.filter(p => {
            const status = getPlantStatus(p);
            return status === 'urgent';
        });
        
        if (urgentPlants.length > 0 && !window.lastNotified) {
            const names = urgentPlants.map(p => p.name).join(', ');
            new Notification('PlantWater - Plants Need Water! 💧', {
                body: `${urgentPlants.length} plant(s) need water: ${names}`,
                icon: '🌿'
            });
            window.lastNotified = true;
            
            // Reset after 1 hour
            setTimeout(() => {
                window.lastNotified = false;
            }, 3600000);
        }
    }

    // Escape HTML
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Expose functions globally for onclick handlers
    window.plantApp = {
        waterPlant,
        deletePlant
    };

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
