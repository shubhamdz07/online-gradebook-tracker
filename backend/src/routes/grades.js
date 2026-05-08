const express = require('express');
const db = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET grades for a course or student
router.get('/', authenticate, async (req, res) => {
  try {
    const { course_id, student_id, assessment_id } = req.query;
    let query = `SELECT g.*, s.student_id as student_code, s.first_name, s.last_name, a.name as assessment_name, a.type as assessment_type, a.max_score, u.name as grader_name FROM grades g JOIN students s ON g.student_id = s.id JOIN assessments a ON g.assessment_id = a.id LEFT JOIN users u ON g.graded_by = u.id WHERE 1=1`;
    const params = [];
    let i = 1;
    if (course_id) { query += ` AND a.course_id = $${i++}`; params.push(course_id); }
    if (student_id) { query += ` AND g.student_id = $${i++}`; params.push(student_id); }
    if (assessment_id) { query += ` AND g.assessment_id = $${i++}`; params.push(assessment_id); }
    query += ' ORDER BY s.last_name, a.name';
    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// POST - create or update a grade
router.post('/', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { student_id, assessment_id, score, remarks } = req.body;
    if (!student_id || !assessment_id || score === undefined) return res.status(400).json({ error: 'Required fields missing.' });

    // Check if grade exists
    const existing = await db.query('SELECT * FROM grades WHERE student_id = $1 AND assessment_id = $2', [student_id, assessment_id]);
    let result;
    if (existing.rows.length > 0) {
      result = await db.query(`UPDATE grades SET score=$1, remarks=$2, graded_by=$3, updated_at=NOW() WHERE student_id=$4 AND assessment_id=$5 RETURNING *`, [score, remarks, req.user.id, student_id, assessment_id]);
      await req.audit({ action: 'UPDATE', entityType: 'grade', entityId: result.rows[0].id, oldValue: existing.rows[0], newValue: result.rows[0], description: `Updated grade` });
    } else {
      result = await db.query(`INSERT INTO grades (student_id, assessment_id, score, remarks, graded_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`, [student_id, assessment_id, score, remarks, req.user.id]);
      await req.audit({ action: 'CREATE', entityType: 'grade', entityId: result.rows[0].id, newValue: result.rows[0], description: `Created grade` });
    }
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// Batch grade entry
router.post('/batch', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { grades } = req.body;
    if (!Array.isArray(grades)) return res.status(400).json({ error: 'Grades array required.' });
    const results = [];
    for (const g of grades) {
      const existing = await db.query('SELECT * FROM grades WHERE student_id=$1 AND assessment_id=$2', [g.student_id, g.assessment_id]);
      let result;
      if (existing.rows.length > 0) {
        result = await db.query(`UPDATE grades SET score=$1, remarks=$2, graded_by=$3, updated_at=NOW() WHERE student_id=$4 AND assessment_id=$5 RETURNING *`, [g.score, g.remarks, req.user.id, g.student_id, g.assessment_id]);
      } else {
        result = await db.query(`INSERT INTO grades (student_id, assessment_id, score, remarks, graded_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`, [g.student_id, g.assessment_id, g.score, g.remarks, req.user.id]);
      }
      results.push(result.rows[0]);
    }
    await req.audit({ action: 'BATCH_UPDATE', entityType: 'grade', description: `Batch updated ${grades.length} grades` });
    res.status(201).json({ data: results });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// Final grades for a course
router.get('/final', authenticate, async (req, res) => {
  try {
    const { course_id, scheme_version_id } = req.query;
    let query = `SELECT fg.*, s.student_id as student_code, s.first_name, s.last_name FROM final_grades fg JOIN students s ON fg.student_id = s.id WHERE 1=1`;
    const params = [];
    let i = 1;
    if (course_id) { query += ` AND fg.course_id = $${i++}`; params.push(course_id); }
    if (scheme_version_id) { query += ` AND fg.scheme_version_id = $${i++}`; params.push(scheme_version_id); }
    query += ' ORDER BY s.last_name';
    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
