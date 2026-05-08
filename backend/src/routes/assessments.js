const express = require('express');
const db = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const { course_id, type } = req.query;
    let query = `SELECT a.*, c.code as course_code, c.name as course_name FROM assessments a JOIN courses c ON a.course_id = c.id WHERE 1=1`;
    const params = [];
    let i = 1;
    if (course_id) { query += ` AND a.course_id = $${i++}`; params.push(course_id); }
    if (type) { query += ` AND a.type = $${i++}`; params.push(type); }
    query += ' ORDER BY a.type, a.name';
    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { course_id, name, type, max_score, due_date } = req.body;
    if (!course_id || !name || !type) return res.status(400).json({ error: 'Required fields missing.' });
    const result = await db.query(`INSERT INTO assessments (course_id, name, type, max_score, due_date) VALUES ($1,$2,$3,$4,$5) RETURNING *`, [course_id, name, type, max_score || 100, due_date || null]);
    await req.audit({ action: 'CREATE', entityType: 'assessment', entityId: result.rows[0].id, newValue: result.rows[0], description: `Created assessment "${name}"` });
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

router.put('/:id', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM assessments WHERE id = $1', [req.params.id]);
    if (!old.rows.length) return res.status(404).json({ error: 'Not found.' });
    const { name, type, max_score, due_date } = req.body;
    const result = await db.query(`UPDATE assessments SET name=COALESCE($1,name), type=COALESCE($2,type), max_score=COALESCE($3,max_score), due_date=COALESCE($4,due_date), updated_at=NOW() WHERE id=$5 RETURNING *`, [name, type, max_score, due_date, req.params.id]);
    await req.audit({ action: 'UPDATE', entityType: 'assessment', entityId: req.params.id, oldValue: old.rows[0], newValue: result.rows[0] });
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM assessments WHERE id = $1', [req.params.id]);
    if (!old.rows.length) return res.status(404).json({ error: 'Not found.' });
    await db.query('DELETE FROM assessments WHERE id = $1', [req.params.id]);
    await req.audit({ action: 'DELETE', entityType: 'assessment', entityId: req.params.id, oldValue: old.rows[0] });
    res.json({ message: 'Deleted.' });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
