// routes/memberRoutes.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// 1. ADD NEW MEMBER
router.post('/members', async (req, res) => {
    const { name, email, phone, address } = req.body;
    const connection = await db.getConnection();

    try {
        await connection.query(
            'INSERT INTO member (name, email, phone, address, join_date) VALUES (?, ?, ?, ?, CURDATE())',
            [name, email, phone, address]
        );
        res.status(200).json({ message: `Successfully registered member: ${name}` });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ error: 'A member with this email already exists.' });
        } else {
            res.status(500).json({ error: error.message });
        }
    } finally {
        connection.release();
    }
});

// 2. GET MEMBER PROFILE (Handles ID search, Name search, and Duplicate names)
router.get('/members/:identifier', async (req, res) => {
    const identifier = req.params.identifier;
    const connection = await db.getConnection();

    try {
        const isNumeric = !isNaN(identifier);
        let memberRows = [];

        if (isNumeric) {
            [memberRows] = await connection.query('SELECT * FROM member WHERE member_id = ?', [identifier]);
        } else {
            [memberRows] = await connection.query('SELECT * FROM member WHERE name LIKE ?', [`%${identifier}%`]);
        }

        if (memberRows.length === 0) {
            return res.status(404).json({ error: "No member found matching that search." });
        }

        // Handle duplicates
        if (memberRows.length > 1) {
            return res.status(200).json({ type: 'multiple', members: memberRows });
        }

        const memberId = memberRows[0].member_id;

        // Fetch Active Loans
        const [activeLoans] = await connection.query(
            `SELECT b.book_id, b.title, l.issue_date, l.due_date 
             FROM loan l JOIN book b ON l.book_id = b.book_id 
             WHERE l.member_id = ? AND l.return_date IS NULL`,
            [memberId]
        );

        // Fetch Past History
        const [pastHistory] = await connection.query(
            `SELECT b.book_id, b.title, l.issue_date, l.return_date, l.fine_amount 
             FROM loan l JOIN book b ON l.book_id = b.book_id 
             WHERE l.member_id = ? AND l.return_date IS NOT NULL ORDER BY l.return_date DESC`,
            [memberId]
        );

        res.status(200).json({
            type: 'single', 
            profile: memberRows[0],
            activeLoans,
            pastHistory
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
});
// 3. REMOVE A MEMBER
router.delete('/member/:id', async (req, res) => {
    const memberId = req.params.id;
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // Check if member has books that haven't been returned
        const [activeLoans] = await connection.query(
            'SELECT * FROM loan WHERE member_id = ? AND return_date IS NULL', 
            [memberId]
        );

        if (activeLoans.length > 0) {
            throw new Error("Cannot delete! Member has unreturned books.");
        }

        // Delete loan history (Child) before Member (Parent)
        await connection.query('DELETE FROM loan WHERE member_id = ?', [memberId]);
        await connection.query('DELETE FROM member WHERE member_id = ?', [memberId]);

        await connection.commit();
        res.json({ message: "Member removed successfully." });
    } catch (error) {
        await connection.rollback();
        res.status(400).json({ error: error.message });
    } finally {
        connection.release();
    }
});
module.exports = router;