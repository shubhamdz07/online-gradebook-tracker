const express = require('express');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET audit logs
router.get('/', authenticate, async (req, res) => {
  try {
    const { entity_type, user_id, action, start_date, end_date, page = 1, limit = 50 } = req.query;
    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params = [];
    let i = 1;
    if (entity_type) { query += ` AND entity_type = $${i++}`; params.push(entity_type); }
    if (user_id) { query += ` AND user_id = $${i++}`; params.push(user_id); }
    if (action) { query += ` AND action = $${i++}`; params.push(action); }
    if (start_date) { query += ` AND created_at >= $${i++}`; params.push(start_date); }
    if (end_date) { query += ` AND created_at <= $${i++}`; params.push(end_date); }

    const countResult = await db.query(query.replace('SELECT *', 'SELECT COUNT(*)'), params);
    const total = parseInt(countResult.rows[0].count);

    query += ` ORDER BY created_at DESC LIMIT $${i++} OFFSET $${i++}`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const result = await db.query(query, params);
    res.json({ data: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
