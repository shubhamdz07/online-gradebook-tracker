const express = require('express');
const db = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');
const GradeCalculator = require('../services/gradeCalculator');

const router = express.Router();

// GET schemes for a course
router.get('/', authenticate, async (req, res) => {
  try {
    const { course_id } = req.query;
    let query = `SELECT gs.*, u.name as creator_name, (SELECT COUNT(*) FROM grading_scheme_versions v WHERE v.scheme_id = gs.id) as version_count FROM grading_schemes gs LEFT JOIN users u ON gs.created_by = u.id WHERE 1=1`;
    const params = [];
    if (course_id) { query += ' AND gs.course_id = $1'; params.push(course_id); }
    query += ' ORDER BY gs.created_at DESC';
    const result = await db.query(query, params);
    res.json({ data: result.rows });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// GET scheme with versions
router.get('/:id', authenticate, async (req, res) => {
  try {
    const scheme = await db.query('SELECT gs.*, u.name as creator_name FROM grading_schemes gs LEFT JOIN users u ON gs.created_by = u.id WHERE gs.id = $1', [req.params.id]);
    if (!scheme.rows.length) return res.status(404).json({ error: 'Not found.' });
    const versions = await db.query('SELECT gsv.*, u.name as creator_name FROM grading_scheme_versions gsv LEFT JOIN users u ON gsv.created_by = u.id WHERE gsv.scheme_id = $1 ORDER BY gsv.version DESC', [req.params.id]);
    res.json({ ...scheme.rows[0], versions: versions.rows });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// POST create scheme
router.post('/', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { course_id, name, description } = req.body;
    if (!course_id || !name) return res.status(400).json({ error: 'Required fields missing.' });
    const result = await db.query(`INSERT INTO grading_schemes (course_id, name, description, created_by) VALUES ($1,$2,$3,$4) RETURNING *`, [course_id, name, description, req.user.id]);
    await req.audit({ action: 'CREATE', entityType: 'grading_scheme', entityId: result.rows[0].id, newValue: result.rows[0], description: `Created grading scheme "${name}"` });
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// POST new version
router.post('/:id/versions', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const { config, notes, is_active } = req.body;
    if (!config || !config.weights) return res.status(400).json({ error: 'Config with weights required.' });

    // Get next version number
    const maxVer = await db.query('SELECT COALESCE(MAX(version), 0) as max FROM grading_scheme_versions WHERE scheme_id = $1', [req.params.id]);
    const nextVersion = parseInt(maxVer.rows[0].max) + 1;

    // If setting as active, deactivate others
    if (is_active) {
      await db.query('UPDATE grading_scheme_versions SET is_active = false WHERE scheme_id = $1', [req.params.id]);
    }

    const result = await db.query(`INSERT INTO grading_scheme_versions (scheme_id, version, config, notes, is_active, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [req.params.id, nextVersion, JSON.stringify(config), notes, is_active || false, req.user.id]);
    await req.audit({ action: 'CREATE', entityType: 'grading_scheme_version', entityId: result.rows[0].id, newValue: result.rows[0], description: `Created version ${nextVersion}` });
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

// POST recalculate grades using a specific version
router.post('/versions/:versionId/calculate', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const version = await db.query(`SELECT gsv.*, gs.course_id FROM grading_scheme_versions gsv JOIN grading_schemes gs ON gsv.scheme_id = gs.id WHERE gsv.id = $1`, [req.params.versionId]);
    if (!version.rows.length) return res.status(404).json({ error: 'Version not found.' });

    const v = version.rows[0];
    const calculator = new GradeCalculator(v.config);
    const results = await calculator.calculateCourseGrades(v.course_id, v.id);
    await req.audit({ action: 'CALCULATE', entityType: 'final_grades', description: `Recalculated grades using scheme v${v.version} for ${results.length} students` });
    res.json({ data: results, version: v.version, schemeVersionId: v.id });
  } catch (err) {
    console.error('Calculate error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
