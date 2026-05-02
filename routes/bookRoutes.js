// routes/bookRoutes.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // Notice the '../' to go up one folder to find db.js

// 1. GET ALL BOOKS
router.get('/books', async (req, res) => {
    const connection = await db.getConnection();
    try {
        const query = `
            SELECT b.book_id, b.title, a.author_name, b.is_available 
            FROM book b
            LEFT JOIN book_author ba ON b.book_id = ba.book_id
            LEFT JOIN author a ON ba.author_id = a.author_id
            ORDER BY b.book_id ASC
        `;
        const [books] = await connection.query(query);
        res.status(200).json(books);
    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
});

// 2. ADD A NEW BOOK
router.post('/books', async (req, res) => {
    const { title, category, year, price, publisher_id } = req.body;
    const connection = await db.getConnection();
    try {
        await connection.query(
            'INSERT INTO book (title, category, year, price, publisher_id) VALUES (?, ?, ?, ?, ?)',
            [title, category, year || null, price || null, publisher_id]
        );
        res.status(200).json({ message: `Successfully added book: ${title}` });
    } catch (error) {
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            res.status(400).json({ error: 'Invalid Publisher ID. Please ensure the publisher exists.' });
        } else {
            res.status(500).json({ error: error.message });
        }
    } finally {
        connection.release();
    }
});
// 3. REMOVE A BOOK
// This handles Referential Integrity by checking if the book is issued first.
router.delete('/book/:id', async (req, res) => {
    const bookId = req.params.id;
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // Check if book is issued (Row-level lock for Concurrency Control)
        const [rows] = await connection.query(
            'SELECT is_available FROM book WHERE book_id = ? FOR UPDATE', 
            [bookId]
        );

        if (rows.length === 0) throw new Error("Book not found.");
        
        // Logical Check: Don't delete if someone is currently reading it!
        if (rows[0].is_available === 0 || rows[0].is_available === false) {
            throw new Error("Cannot delete! This book is currently issued.");
        }

        // Clean up child records (Loan history) to satisfy Foreign Key constraints
        await connection.query('DELETE FROM loan WHERE book_id = ?', [bookId]);

        // Finally, delete the parent record
        await connection.query('DELETE FROM book WHERE book_id = ?', [bookId]);

        await connection.commit();
        res.json({ message: "Book and its loan history removed." });
    } catch (error) {
        await connection.rollback();
        res.status(400).json({ error: error.message });
    } finally {
        connection.release();
    }
});
// Export this router so server.js can use it
module.exports = router;