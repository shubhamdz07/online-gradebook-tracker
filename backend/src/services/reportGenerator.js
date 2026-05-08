const PDFDocument = require('pdfkit');
const { stringify } = require('csv-stringify/sync');
const db = require('../db/pool');

class ReportGenerator {
  /**
   * Generate a student transcript PDF
   */
  async generateTranscriptPDF(studentId) {
    const student = await db.query('SELECT * FROM students WHERE id = $1', [studentId]);
    if (student.rows.length === 0) throw new Error('Student not found');

    const s = student.rows[0];
    
    const enrollments = await db.query(`
      SELECT c.code, c.name, c.credits, c.semester, c.year, fg.numeric_grade, fg.letter_grade, fg.calculated_at
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN final_grades fg ON fg.student_id = e.student_id AND fg.course_id = e.course_id
      WHERE e.student_id = $1
      ORDER BY c.year, c.semester
    `, [studentId]);

    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];

    return new Promise((resolve, reject) => {
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc.fontSize(20).font('Helvetica-Bold').text('Grade Bank Tracker', { align: 'center' });
      doc.fontSize(14).text('Official Student Transcript', { align: 'center' });
      doc.moveDown();
      doc.moveTo(50, doc.y).lineTo(560, doc.y).stroke();
      doc.moveDown();

      // Student info
      doc.fontSize(11).font('Helvetica-Bold').text('Student Information');
      doc.fontSize(10).font('Helvetica');
      doc.text(`Name: ${s.first_name} ${s.last_name}`);
      doc.text(`Student ID: ${s.student_id}`);
      doc.text(`Email: ${s.email}`);
      doc.text(`Enrollment Date: ${new Date(s.enrollment_date).toLocaleDateString()}`);
      doc.text(`Status: ${s.status}`);
      doc.moveDown();

      // Course table
      doc.fontSize(11).font('Helvetica-Bold').text('Academic Record');
      doc.moveDown(0.5);

      // Table header
      const tableTop = doc.y;
      const col1 = 50, col2 = 110, col3 = 320, col4 = 380, col5 = 440, col6 = 500;
      
      doc.fontSize(9).font('Helvetica-Bold');
      doc.text('Code', col1, tableTop);
      doc.text('Course Name', col2, tableTop);
      doc.text('Credits', col3, tableTop);
      doc.text('Grade', col4, tableTop);
      doc.text('Score', col5, tableTop);
      doc.text('Term', col6, tableTop);
      
      doc.moveTo(50, tableTop + 14).lineTo(560, tableTop + 14).stroke();
      let y = tableTop + 20;

      doc.font('Helvetica').fontSize(9);
      let totalCredits = 0;
      let totalPoints = 0;

      for (const row of enrollments.rows) {
        if (y > 700) {
          doc.addPage();
          y = 50;
        }
        doc.text(row.code, col1, y);
        doc.text(row.name, col2, y, { width: 200 });
        doc.text(String(row.credits), col3, y);
        doc.text(row.letter_grade || 'N/A', col4, y);
        doc.text(row.numeric_grade != null ? String(row.numeric_grade) : 'N/A', col5, y);
        doc.text(`${row.semester} ${row.year}`, col6, y);
        y += 16;

        if (row.numeric_grade != null) {
          totalCredits += row.credits;
          totalPoints += (row.numeric_grade / 100) * 4 * row.credits; // Simple GPA calc
        }
      }

      doc.moveTo(50, y).lineTo(560, y).stroke();
      y += 10;

      const gpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 'N/A';
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text(`Cumulative GPA: ${gpa}`, 50, y);
      doc.text(`Total Credits: ${totalCredits}`, 300, y);

      // Footer
      doc.fontSize(8).font('Helvetica')
        .text(`Generated on ${new Date().toLocaleString()}`, 50, 730, { align: 'center' });

      doc.end();
    });
  }

  /**
   * Generate course summary PDF
   */
  async generateCourseSummaryPDF(courseId) {
    const course = await db.query(`
      SELECT c.*, u.name as instructor_name
      FROM courses c LEFT JOIN users u ON c.instructor_id = u.id
      WHERE c.id = $1
    `, [courseId]);
    if (course.rows.length === 0) throw new Error('Course not found');

    const c = course.rows[0];

    const finalGrades = await db.query(`
      SELECT fg.*, s.student_id as student_code, s.first_name, s.last_name
      FROM final_grades fg
      JOIN students s ON fg.student_id = s.id
      WHERE fg.course_id = $1
      ORDER BY fg.numeric_grade DESC
    `, [courseId]);

    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];

    return new Promise((resolve, reject) => {
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(20).font('Helvetica-Bold').text('Course Summary Report', { align: 'center' });
      doc.moveDown();
      doc.moveTo(50, doc.y).lineTo(560, doc.y).stroke();
      doc.moveDown();

      doc.fontSize(11).font('Helvetica-Bold').text('Course Information');
      doc.fontSize(10).font('Helvetica');
      doc.text(`Course: ${c.code} — ${c.name}`);
      doc.text(`Credits: ${c.credits}`);
      doc.text(`Semester: ${c.semester} ${c.year}`);
      doc.text(`Instructor: ${c.instructor_name || 'N/A'}`);
      doc.moveDown();

      // Statistics
      const scores = finalGrades.rows.filter(r => r.numeric_grade != null).map(r => parseFloat(r.numeric_grade));
      if (scores.length > 0) {
        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
        const min = Math.min(...scores);
        const max = Math.max(...scores);
        const median = scores.sort((a, b) => a - b)[Math.floor(scores.length / 2)];

        doc.fontSize(11).font('Helvetica-Bold').text('Grade Statistics');
        doc.fontSize(10).font('Helvetica');
        doc.text(`Students: ${scores.length}`);
        doc.text(`Average: ${avg.toFixed(2)}`);
        doc.text(`Median: ${median.toFixed(2)}`);
        doc.text(`Highest: ${max.toFixed(2)}`);
        doc.text(`Lowest: ${min.toFixed(2)}`);
        doc.moveDown();

        // Letter grade distribution
        const distribution = {};
        for (const row of finalGrades.rows) {
          const lg = row.letter_grade || 'N/A';
          distribution[lg] = (distribution[lg] || 0) + 1;
        }

        doc.fontSize(11).font('Helvetica-Bold').text('Grade Distribution');
        doc.fontSize(10).font('Helvetica');
        for (const [letter, count] of Object.entries(distribution).sort()) {
          const bar = '█'.repeat(count * 3);
          doc.text(`${letter.padEnd(3)} ${bar} (${count})`);
        }
      }

      doc.fontSize(8).font('Helvetica')
        .text(`Generated on ${new Date().toLocaleString()}`, 50, 730, { align: 'center' });

      doc.end();
    });
  }

  /**
   * Generate CSV exports
   */
  async generateGradesCSV(courseId) {
    const result = await db.query(`
      SELECT s.student_id, s.first_name, s.last_name, a.name as assessment, a.type, 
             a.max_score, g.score, g.graded_at
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN assessments a ON g.assessment_id = a.id
      WHERE a.course_id = $1
      ORDER BY s.last_name, a.name
    `, [courseId]);

    return stringify(result.rows, {
      header: true,
      columns: ['student_id', 'first_name', 'last_name', 'assessment', 'type', 'max_score', 'score', 'graded_at']
    });
  }

  async generateFinalGradesCSV(courseId) {
    const result = await db.query(`
      SELECT s.student_id, s.first_name, s.last_name, fg.numeric_grade, fg.letter_grade, fg.calculated_at
      FROM final_grades fg
      JOIN students s ON fg.student_id = s.id
      WHERE fg.course_id = $1
      ORDER BY s.last_name
    `, [courseId]);

    return stringify(result.rows, {
      header: true,
      columns: ['student_id', 'first_name', 'last_name', 'numeric_grade', 'letter_grade', 'calculated_at']
    });
  }

  async generateAuditLogCSV(filters = {}) {
    let query = `
      SELECT al.created_at, al.user_name, al.action, al.entity_type, al.entity_id,
             al.description, al.old_value, al.new_value
      FROM audit_logs al
      WHERE 1=1
    `;
    const params = [];
    let paramIdx = 1;

    if (filters.entityType) {
      query += ` AND al.entity_type = $${paramIdx++}`;
      params.push(filters.entityType);
    }
    if (filters.userId) {
      query += ` AND al.user_id = $${paramIdx++}`;
      params.push(filters.userId);
    }
    if (filters.startDate) {
      query += ` AND al.created_at >= $${paramIdx++}`;
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      query += ` AND al.created_at <= $${paramIdx++}`;
      params.push(filters.endDate);
    }

    query += ' ORDER BY al.created_at DESC';

    const result = await db.query(query, params);

    const rows = result.rows.map(r => ({
      ...r,
      old_value: r.old_value ? JSON.stringify(r.old_value) : '',
      new_value: r.new_value ? JSON.stringify(r.new_value) : ''
    }));

    return stringify(rows, {
      header: true,
      columns: ['created_at', 'user_name', 'action', 'entity_type', 'entity_id', 'description', 'old_value', 'new_value']
    });
  }
}

module.exports = new ReportGenerator();
