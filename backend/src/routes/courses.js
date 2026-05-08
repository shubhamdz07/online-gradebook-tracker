const express = require('express');
const db = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/courses
router.get('/', authenticate, async (req, res) => {
  try {
    const { search, semester, year, status, page = 1, limit = 50 } = req.query;
    let query = `
      SELECT c.*, u.name as instructor_name,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) as student_count,
        (SELECT COUNT(*) FROM assessments a WHERE a.course_id = c.id) as assessment_count
      FROM courses c LEFT JOIN users u ON c.instructor_id = u.id WHERE 1=1
    `;
    const params = [];
    let paramIdx = 1;

    if (search) {
      query += ` AND (c.code ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }
    if (semester) { query += ` AND c.semester = $${paramIdx++}`; params.push(semester); }
    if (year) { query += ` AND c.year = $${paramIdx++}`; params.push(parseInt(year)); }
    if (status) { query += ` AND c.status = $${paramIdx++}`; params.push(status); }

    query += ` ORDER BY c.year DESC, c.semester, c.code LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) {
    console.error('Get courses error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/courses/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.*, u.name as instructor_name
      FROM courses c LEFT JOIN users u ON c.instructor_id = u.id
      WHERE c.id = $1
    `, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Course not found.' });

    const assessments = await db.query(
      'SELECT * FROM assessments WHERE course_id = $1 ORDER BY type, name', [req.params.id]
    );
    const enrollments = await db.query(`
      SELECT e.*, s.student_id as student_code, s.first_name, s.last_name, s.email
      FROM enrollments e JOIN students s ON e.student_id = s.id
      WHERE e.course_id = $1 ORDER BY s.last_name
    `, [req.params.id]);
    const schemes = await db.query(`
      SELECT gs.*, (SELECT COUNT(*) FROM grading_scheme_versions v WHERE v.scheme_id = gs.id) as version_count
      FROM grading_schemes gs WHERE gs.course_id = $1
    `, [req.params.id]);

    res.json({
      ...result.rows[0],
      assessments: assessments.rows,
      enrollments: enrollments.rows,
      schemes: schemes.rows
    });
  } catch (err) {
    console.error('Get course error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/courses
router.post('/', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { code, name, credits, semester, year, instructor_id } = req.body;
    if (!code || !name || !semester || !year) {
      return res.status(400).json({ error: 'Code, name, semester, and year are required.' });
    }

    const result = await db.query(`
      INSERT INTO courses (code, name, credits, semester, year, instructor_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [code, name, credits || 3, semester, year, instructor_id || req.user.id]);

    await req.audit({
      action: 'CREATE', entityType: 'course', entityId: result.rows[0].id,
      newValue: result.rows[0], description: `Created course ${code} — ${name}`
    });

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Course code already exists.' });
    console.error('Create course error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/courses/:id
router.put('/:id', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (old.rows.length === 0) return res.status(404).json({ error: 'Course not found.' });

    const { name, credits, semester, year, status } = req.body;
    const result = await db.query(`
      UPDATE courses SET name = COALESCE($1, name), credits = COALESCE($2, credits),
        semester = COALESCE($3, semester), year = COALESCE($4, year), status = COALESCE($5, status),
        updated_at = NOW()
      WHERE id = $6 RETURNING *
    `, [name, credits, semester, year, status, req.params.id]);

    await req.audit({
      action: 'UPDATE', entityType: 'course', entityId: req.params.id,
      oldValue: old.rows[0], newValue: result.rows[0],
      description: `Updated course ${result.rows[0].code}`
    });

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update course error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// DELETE /api/courses/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const old = await db.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (old.rows.length === 0) return res.status(404).json({ error: 'Course not found.' });

    await db.query('DELETE FROM courses WHERE id = $1', [req.params.id]);
    await req.audit({
      action: 'DELETE', entityType: 'course', entityId: req.params.id,
      oldValue: old.rows[0], description: `Deleted course ${old.rows[0].code}`
    });

    res.json({ message: 'Course deleted.' });
  } catch (err) {
    console.error('Delete course error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/courses/:id/enroll
router.post('/:id/enroll', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { student_id } = req.body;
    const result = await db.query(`
      INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2) RETURNING *
    `, [student_id, req.params.id]);

    await req.audit({
      action: 'CREATE', entityType: 'enrollment', entityId: result.rows[0].id,
      newValue: result.rows[0], description: `Enrolled student in course`
    });

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Student already enrolled.' });
    console.error('Enroll error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
