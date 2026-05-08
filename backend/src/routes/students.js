const express = require('express');
const db = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/students
router.get('/', authenticate, async (req, res) => {
  try {
    const { search, status, page = 1, limit = 50 } = req.query;
    let query = 'SELECT * FROM students WHERE 1=1';
    const params = [];
    let paramIdx = 1;

    if (search) {
      query += ` AND (first_name ILIKE $${paramIdx} OR last_name ILIKE $${paramIdx} OR student_id ILIKE $${paramIdx} OR email ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }
    if (status) {
      query += ` AND status = $${paramIdx++}`;
      params.push(status);
    }

    const countResult = await db.query(query.replace('SELECT *', 'SELECT COUNT(*)'), params);
    const total = parseInt(countResult.rows[0].count);

    query += ` ORDER BY last_name, first_name LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const result = await db.query(query, params);
    res.json({ data: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get students error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/students/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM students WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Student not found.' });
    
    // Also get enrollments
    const enrollments = await db.query(`
      SELECT e.*, c.code, c.name as course_name, c.credits, c.semester, c.year
      FROM enrollments e JOIN courses c ON e.course_id = c.id
      WHERE e.student_id = $1
    `, [req.params.id]);

    res.json({ ...result.rows[0], enrollments: enrollments.rows });
  } catch (err) {
    console.error('Get student error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/students
router.post('/', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { student_id, first_name, last_name, email, enrollment_date } = req.body;
    if (!student_id || !first_name || !last_name || !email) {
      return res.status(400).json({ error: 'All fields required.' });
    }

    const result = await db.query(`
      INSERT INTO students (student_id, first_name, last_name, email, enrollment_date)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [student_id, first_name, last_name, email, enrollment_date || new Date()]);

    await req.audit({
      action: 'CREATE',
      entityType: 'student',
      entityId: result.rows[0].id,
      newValue: result.rows[0],
      description: `Created student ${first_name} ${last_name} (${student_id})`
    });

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Student ID or email already exists.' });
    }
    console.error('Create student error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/students/:id
router.put('/:id', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM students WHERE id = $1', [req.params.id]);
    if (old.rows.length === 0) return res.status(404).json({ error: 'Student not found.' });

    const { first_name, last_name, email, status } = req.body;
    const result = await db.query(`
      UPDATE students SET first_name = COALESCE($1, first_name), last_name = COALESCE($2, last_name),
        email = COALESCE($3, email), status = COALESCE($4, status), updated_at = NOW()
      WHERE id = $5 RETURNING *
    `, [first_name, last_name, email, status, req.params.id]);

    await req.audit({
      action: 'UPDATE',
      entityType: 'student',
      entityId: req.params.id,
      oldValue: old.rows[0],
      newValue: result.rows[0],
      description: `Updated student ${result.rows[0].first_name} ${result.rows[0].last_name}`
    });

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update student error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// DELETE /api/students/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM students WHERE id = $1', [req.params.id]);
    if (old.rows.length === 0) return res.status(404).json({ error: 'Student not found.' });

    await db.query('DELETE FROM students WHERE id = $1', [req.params.id]);

    await req.audit({
      action: 'DELETE',
      entityType: 'student',
      entityId: req.params.id,
      oldValue: old.rows[0],
      description: `Deleted student ${old.rows[0].first_name} ${old.rows[0].last_name}`
    });

    res.json({ message: 'Student deleted.' });
  } catch (err) {
    console.error('Delete student error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
