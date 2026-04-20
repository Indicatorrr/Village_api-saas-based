const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json());

// Routes
app.use('/api/v1', require('./src/routes/villages'));
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/admin', require('./src/routes/admin'));

// Health check
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Village API is running',
    version: '1.0.0',
    endpoints: {
      search: '/api/v1/search?q=manibeli',
      states: '/api/v1/states',
      autocomplete: '/api/v1/autocomplete?q=man',
      register: 'POST /api/auth/register',
      login: 'POST /api/auth/login'
    }
  });
});

const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`✅ Village API running on http://localhost:${PORT}`);
  });
}

module.exports = app;