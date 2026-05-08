const express = require('express');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/stats
router.get('/stats', authenticate, async (req, res) => {
  try {
    const [students, courses, assessments, grades] = await Promise.all([
      db.query('SELECT COUNT(*) FROM students'),
      db.query('SELECT COUNT(*) FROM courses'),
      db.query('SELECT COUNT(*) FROM assessments'),
      db.query('SELECT COUNT(*) FROM grades'),
    ]);
    const recentAudit = await db.query('SELECT COUNT(*) FROM audit_logs WHERE created_at > NOW() - INTERVAL \'7 days\'');
    const activeEnrollments = await db.query('SELECT COUNT(*) FROM enrollments WHERE status = \'enrolled\'');

    res.json({
      totalStudents: parseInt(students.rows[0].count),
      totalCourses: parseInt(courses.rows[0].count),
      totalAssessments: parseInt(assessments.rows[0].count),
      totalGrades: parseInt(grades.rows[0].count),
      activeEnrollments: parseInt(activeEnrollments.rows[0].count),
      recentAuditEntries: parseInt(recentAudit.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/dashboard/grade-distribution
router.get('/grade-distribution', authenticate, async (req, res) => {
  try {
    const { course_id } = req.query;
    let query = `SELECT letter_grade, COUNT(*) as count FROM final_grades WHERE letter_grade IS NOT NULL`;
    const params = [];
    if (course_id) { query += ' AND course_id = $1'; params.push(course_id); }
    query += ' GROUP BY letter_grade ORDER BY letter_grade';
    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/dashboard/course-averages
router.get('/course-averages', authenticate, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.code, c.name, ROUND(AVG(fg.numeric_grade)::numeric, 2) as avg_grade, COUNT(fg.id) as student_count
      FROM final_grades fg JOIN courses c ON fg.course_id = c.id
      GROUP BY c.id, c.code, c.name ORDER BY c.code
    `);
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/dashboard/recent-activity
router.get('/recent-activity', authenticate, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10');
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
