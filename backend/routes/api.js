const express = require('express');
const axios = require('axios');
const db = require('../database');
const router = express.Router();
const jwt = require('jsonwebtoken');

const API_CONFIG = {
    username: process.env.API_USERNAME,
    apikey: process.env.API_KEY,
    api_url: process.env.API_URL
};

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
    const token = req.headers['x-access-token'];
    if (!token) return res.status(403).send({ auth: false, message: 'No token provided.' });

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) return res.status(500).send({ auth: false, message: 'Failed to authenticate token.' });
        req.userId = decoded.id;
        next();
    });
};

// Fetch services from SMM Laboratory
router.get('/services', async (req, res) => {
    try {
        const response = await axios.post(API_CONFIG.api_url, { ...API_CONFIG, action: 'services' });
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch services.' });
    }
});

// Place a new order
router.post('/orders', verifyToken, async (req, res) => {
    const { service, link, quantity } = req.body;
    try {
        const response = await axios.post(API_CONFIG.api_url, {
            ...API_CONFIG,
            action: 'add',
            service,
            link,
            quantity
        });
        
        if (response.data.order) {
             db.run(`INSERT INTO orders (id, user_id, service_id, link, quantity, status) VALUES (?, ?, ?, ?, ?, ?)`,
                [response.data.order, req.userId, service, link, quantity, 'Pending']);
            res.status(201).json(response.data);
        } else {
            res.status(400).json(response.data);
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to place order.' });
    }
});

// Get user's order history
router.get('/orders', verifyToken, (req, res) => {
    db.all(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`, [req.userId], (err, rows) => {
        if (err) {
            return res.status(500).send("Error fetching orders.");
        }
        res.json(rows);
    });
});

// Check status of multiple orders
router.post('/status', verifyToken, async (req, res) => {
    const { orderIds } = req.body; // Expect an array of order IDs
    try {
        const response = await axios.post(API_CONFIG.api_url, {
            ...API_CONFIG,
            action: 'status',
            orders: orderIds.join(',')
        });
        // You can optionally update your local DB with the new statuses here
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch order statuses.' });
    }
});


module.exports = router;