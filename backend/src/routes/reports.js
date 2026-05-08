const express = require('express');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const reportGenerator = require('../services/reportGenerator');

const router = express.Router();

// GET transcript PDF
router.get('/transcript/:studentId', authenticate, async (req, res) => {
  try {
    const pdf = await reportGenerator.generateTranscriptPDF(req.params.studentId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=transcript_${req.params.studentId}.pdf`);
    res.send(pdf);
  } catch (err) {
    console.error('Transcript error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET course summary PDF
router.get('/course-summary/:courseId', authenticate, async (req, res) => {
  try {
    const pdf = await reportGenerator.generateCourseSummaryPDF(req.params.courseId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=course_summary.pdf`);
    res.send(pdf);
  } catch (err) {
    console.error('Course summary error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET grades CSV
router.get('/grades-csv/:courseId', authenticate, async (req, res) => {
  try {
    const csv = await reportGenerator.generateGradesCSV(req.params.courseId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=grades.csv');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET final grades CSV
router.get('/final-grades-csv/:courseId', authenticate, async (req, res) => {
  try {
    const csv = await reportGenerator.generateFinalGradesCSV(req.params.courseId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=final_grades.csv');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET audit log CSV
router.get('/audit-csv', authenticate, async (req, res) => {
  try {
    const csv = await reportGenerator.generateAuditLogCSV(req.query);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=audit_log.csv');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
