document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    const API_BASE_URL = 'https://smm-panel-project.onrender.com'; // <-- Paste your Render URL here
    const path = window.location.pathname.split("/").pop();

    // Auth check and UI update
    if (token) {
        if (document.getElementById('login-btn')) document.getElementById('login-btn').style.display = 'none';
        if (document.getElementById('logout-btn')) document.getElementById('logout-btn').style.display = 'inline';
    } else {
        // If not logged in, redirect to login page if trying to access protected pages
        if (['new-order.html', 'orders.html'].includes(path)) {
            window.location.href = 'login.html';
        }
    }

    // Event Listeners
    if (document.getElementById('logout-btn')) {
        document.getElementById('logout-btn').addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        });
    }

    if (path === 'login.html' || path === 'register.html') {
        const formId = (path === 'login.html') ? 'login-form' : 'register-form';
        const endpoint = (path === 'login.html') ? '/auth/login' : '/auth/register';
        
        document.getElementById(formId).addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();
            if (data.token) {
                localStorage.setItem('token', data.token);
                window.location.href = 'index.html';
            } else {
                alert('Authentication failed.');
            }
        });
    }

    // Page-specific logic
    switch (path) {
        case 'index.html':
        case '':
            fetchServices();
            break;
        case 'new-order.html':
            populateServicesDropdown();
            handleOrderPlacement();
            break;
        case 'orders.html':
            fetchOrders();
            break;
    }

    async function fetchServices() {
        const container = document.getElementById('services-container');
        if (!container) return;
        
        const response = await fetch(`${API_BASE_URL}/api/services`);
        const services = await response.json();

        container.innerHTML = '';
        services.forEach(service => {
            const card = document.createElement('div');
            card.className = 'service-card';
            card.innerHTML = `
                <h4>${service.name}</h4>
                <p><strong>ID:</strong> ${service.service}</p>
                <p><strong>Rate:</strong> $${service.rate} per ${service.min} to ${service.max}</p>
                <p><strong>Category:</strong> ${service.category}</p>
            `;
            container.appendChild(card);
        });
    }

    async function populateServicesDropdown() {
        const select = document.getElementById('service-select');
        if (!select) return;

        const response = await fetch(`${API_BASE_URL}/api/services`);
        const services = await response.json();
        
        services.forEach(service => {
            const option = document.createElement('option');
            option.value = service.service;
            option.textContent = `${service.name} - $${service.rate}/1000`;
            select.appendChild(option);
        });
    }

    function handleOrderPlacement() {
        const form = document.getElementById('order-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const service = document.getElementById('service-select').value;
            const link = document.getElementById('link').value;
            const quantity = document.getElementById('quantity').value;
            
            const response = await fetch(`${API_BASE_URL}/api/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-access-token': token
                },
                body: JSON.stringify({ service, link, quantity })
            });
            const result = await response.json();
            if (result.order) {
                alert(`Order placed successfully! Order ID: ${result.order}`);
                window.location.href = 'orders.html';
            } else {
                alert(`Error: ${result.error || 'Failed to place order.'}`);
            }
        });
    }

    async function fetchOrders() {
        const response = await fetch(`${API_BASE_URL}/api/orders`, {
            headers: { 'x-access-token': token }
        });
        const orders = await response.json();
        const tbody = document.querySelector('#orders-table tbody');
        tbody.innerHTML = '';

        orders.forEach(order => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${order.id}</td>
                <td>${order.service_id}</td>
                <td>${order.link}</td>
                <td>${order.quantity}</td>
                <td id="status-${order.id}">${order.status}</td>
                <td>${new Date(order.created_at).toLocaleString()}</td>
            `;
            tbody.appendChild(row);
        });

        document.getElementById('refresh-status-btn').addEventListener('click', async () => {
            const orderIds = orders.map(o => o.id);
            if (orderIds.length === 0) return;

            const statusResponse = await fetch(`${API_BASE_URL}/api/status`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-access-token': token
                },
                body: JSON.stringify({ orderIds })
            });
            const statuses = await statusResponse.json();
            for (const orderId in statuses) {
                document.getElementById(`status-${orderId}`).textContent = statuses[orderId].status;
            }
        });
    }

});
