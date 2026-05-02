const express = require('express');
const router = express.Router();
const db = require('../db');

router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const [rows] = await db.query(
          
    'SELECT username, role, full_name FROM staff WHERE username = ? AND password = ?', 
    [username, password]

        );

        if (rows.length > 0) {
            res.json({ success: true, staff: rows[0] });
        } else {
            res.status(401).json({ success: false, error: "Invalid credentials" });
        }
    } catch (err) {
        res.status(500).json({ error: "Database error" });
    }
});

// Add a new staff member (Admin Only)
router.post('/add-staff', async (req, res) => {
    const { username, password, role, name, email, contact, requesterRole } = req.body;

    // Security Check: Only Admins can add new staff
    if (requesterRole !== 'Admin') {
        return res.status(403).json({ error: "Access Denied: Only Admins can add staff." });
    }

    try {
        await db.query(
            `INSERT INTO staff (username, password, role, full_name, email, contact) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [username, password, role, name, email, contact]
        );
        res.json({ success: true, message: "New staff member added successfully!" });
    } catch (err) {
        res.status(500).json({ error: "Error adding staff. Username might already exist." });
    }
});

module.exports = router;