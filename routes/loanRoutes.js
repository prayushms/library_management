// routes/loanRoutes.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// 1. ISSUE A BOOK
router.post('/issue', async (req, res) => {
    const { bookId, memberId } = req.body;
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction(); 
        
        const [rows] = await connection.query(
            'SELECT is_available FROM book WHERE book_id = ? FOR UPDATE', 
            [bookId]
        );

        if (rows.length === 0) throw new Error("Book not found.");
        if (!rows[0].is_available) throw new Error("Book is already issued.");

        await connection.query(
            `INSERT INTO loan (issue_date, due_date, book_id, member_id) 
             VALUES (CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), ?, ?)`,
            [bookId, memberId]
        );

        await connection.query('UPDATE book SET is_available = FALSE WHERE book_id = ?', [bookId]);

        await connection.commit();
        res.status(200).json({ message: `Success! Book ${bookId} issued.` });
    } catch (error) {
        await connection.rollback();
        res.status(400).json({ error: error.message });
    } finally {
        connection.release(); 
    }
});

// 2. RETURN A BOOK (With Fine Calculation)
router.post('/return', async (req, res) => {
    const { bookId } = req.body;
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction(); 
        
        const [loanRows] = await connection.query(
            `SELECT due_date, DATEDIFF(CURDATE(), due_date) AS days_overdue 
             FROM loan 
             WHERE book_id = ? AND return_date IS NULL FOR UPDATE`, 
            [bookId]
        );

        if (loanRows.length === 0) throw new Error("No active loan found.");

        const daysOverdue = loanRows[0].days_overdue;
        let fineAmount = 0;
        let returnMessage = `Success! Book ${bookId} has been returned.`;

        if (daysOverdue > 0) {
            fineAmount = daysOverdue * 5; // Current Rate: ₹1.50 per day
            returnMessage = `Returned! Warning: ${daysOverdue} days late. Fine: ₹${fineAmount.toFixed(2)}`;
        }

        await connection.query(
            'UPDATE loan SET return_date = CURDATE(), fine_amount = ? WHERE book_id = ? AND return_date IS NULL',
            [fineAmount, bookId]
        );

        await connection.query('UPDATE book SET is_available = TRUE WHERE book_id = ?', [bookId]);

        await connection.commit();
        res.status(200).json({ message: returnMessage });
    } catch (error) {
        await connection.rollback();
        res.status(400).json({ error: error.message });
    } finally {
        connection.release(); 
    }
});

module.exports = router;