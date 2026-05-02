// server.js
const express = require('express');
const app = express();
const PORT = 3000;

// Middleware
app.use(express.json()); 
app.use(express.static('public')); 

// Import all your separated route files
const bookRoutes = require('./routes/bookRoutes');
const memberRoutes = require('./routes/memberRoutes');
const loanRoutes = require('./routes/loanRoutes');
const authRoutes = require('./routes/authRoutes');


// Tell Express to use these routes and add "/api" to the front of them automatically
app.use('/api', bookRoutes);
app.use('/api', memberRoutes);
app.use('/api', loanRoutes);
app.use('/api', authRoutes); 

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Server is running! Open your browser to http://localhost:${PORT}`);
});