const { pool } = require('./pool');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

async function seed() {
  console.log('Seeding database...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Create users
    const adminPass = await bcrypt.hash('admin123', 10);
    const instrPass = await bcrypt.hash('instructor123', 10);
    const viewerPass = await bcrypt.hash('viewer123', 10);

    const adminId = uuidv4();
    const instr1Id = uuidv4();
    const instr2Id = uuidv4();
    const viewerId = uuidv4();

    await client.query(`
      INSERT INTO users (id, email, password_hash, name, role) VALUES
        ($1, 'admin@gradebank.edu', $5, 'Dr. Sarah Admin', 'admin'),
        ($2, 'johnson@gradebank.edu', $6, 'Prof. Mike Johnson', 'instructor'),
        ($3, 'williams@gradebank.edu', $7, 'Prof. Emily Williams', 'instructor'),
        ($4, 'viewer@gradebank.edu', $8, 'Jane Viewer', 'viewer')
      ON CONFLICT (email) DO NOTHING
    `, [adminId, instr1Id, instr2Id, viewerId, adminPass, instrPass, instrPass, viewerPass]);

    // Create students
    const studentIds = Array.from({ length: 10 }, () => uuidv4());
    const students = [
      ['STU001', 'Alice', 'Thompson', 'alice.thompson@student.edu'],
      ['STU002', 'Bob', 'Martinez', 'bob.martinez@student.edu'],
      ['STU003', 'Charlie', 'Davis', 'charlie.davis@student.edu'],
      ['STU004', 'Diana', 'Wilson', 'diana.wilson@student.edu'],
      ['STU005', 'Ethan', 'Brown', 'ethan.brown@student.edu'],
      ['STU006', 'Fiona', 'Garcia', 'fiona.garcia@student.edu'],
      ['STU007', 'George', 'Lee', 'george.lee@student.edu'],
      ['STU008', 'Hannah', 'Taylor', 'hannah.taylor@student.edu'],
      ['STU009', 'Ivan', 'Anderson', 'ivan.anderson@student.edu'],
      ['STU010', 'Julia', 'Thomas', 'julia.thomas@student.edu'],
    ];

    for (let i = 0; i < students.length; i++) {
      await client.query(`
        INSERT INTO students (id, student_id, first_name, last_name, email, enrollment_date)
        VALUES ($1, $2, $3, $4, $5, '2025-08-15')
        ON CONFLICT (student_id) DO NOTHING
      `, [studentIds[i], ...students[i]]);
    }

    // Create courses
    const course1Id = uuidv4();
    const course2Id = uuidv4();
    const course3Id = uuidv4();

    await client.query(`
      INSERT INTO courses (id, code, name, credits, semester, year, instructor_id) VALUES
        ($1, 'CS101', 'Introduction to Computer Science', 4, 'Fall', 2025, $4),
        ($2, 'MATH201', 'Linear Algebra', 3, 'Fall', 2025, $5),
        ($3, 'ENG102', 'Academic Writing', 3, 'Fall', 2025, $5)
      ON CONFLICT (code) DO NOTHING
    `, [course1Id, course2Id, course3Id, instr1Id, instr2Id]);

    // Enroll students
    for (let i = 0; i < 8; i++) {
      await client.query(`
        INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2)
        ON CONFLICT (student_id, course_id) DO NOTHING
      `, [studentIds[i], course1Id]);
    }
    for (let i = 2; i < 10; i++) {
      await client.query(`
        INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2)
        ON CONFLICT (student_id, course_id) DO NOTHING
      `, [studentIds[i], course2Id]);
    }
    for (let i = 0; i < 6; i++) {
      await client.query(`
        INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2)
        ON CONFLICT (student_id, course_id) DO NOTHING
      `, [studentIds[i], course3Id]);
    }

    // Create assessments for CS101
    const cs101Assessments = [
      [uuidv4(), 'Homework 1', 'assignment', 100],
      [uuidv4(), 'Homework 2', 'assignment', 100],
      [uuidv4(), 'Homework 3', 'assignment', 100],
      [uuidv4(), 'Quiz 1', 'quiz', 50],
      [uuidv4(), 'Quiz 2', 'quiz', 50],
      [uuidv4(), 'Midterm Exam', 'midterm', 100],
      [uuidv4(), 'Final Project', 'project', 150],
      [uuidv4(), 'Final Exam', 'final', 100],
    ];

    for (const [id, name, type, maxScore] of cs101Assessments) {
      await client.query(`
        INSERT INTO assessments (id, course_id, name, type, max_score)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING
      `, [id, course1Id, name, type, maxScore]);
    }

    // Create assessments for MATH201
    const math201Assessments = [
      [uuidv4(), 'Problem Set 1', 'assignment', 100],
      [uuidv4(), 'Problem Set 2', 'assignment', 100],
      [uuidv4(), 'Problem Set 3', 'assignment', 100],
      [uuidv4(), 'Midterm Exam', 'midterm', 100],
      [uuidv4(), 'Final Exam', 'final', 100],
    ];

    for (const [id, name, type, maxScore] of math201Assessments) {
      await client.query(`
        INSERT INTO assessments (id, course_id, name, type, max_score)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING
      `, [id, course2Id, name, type, maxScore]);
    }

    // Create assessments for ENG102
    const eng102Assessments = [
      [uuidv4(), 'Essay 1', 'assignment', 100],
      [uuidv4(), 'Essay 2', 'assignment', 100],
      [uuidv4(), 'Participation', 'participation', 100],
      [uuidv4(), 'Midterm Essay', 'midterm', 100],
      [uuidv4(), 'Final Portfolio', 'final', 100],
    ];

    for (const [id, name, type, maxScore] of eng102Assessments) {
      await client.query(`
        INSERT INTO assessments (id, course_id, name, type, max_score)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING
      `, [id, course3Id, name, type, maxScore]);
    }

    // Grade CS101 students
    const cs101AssessmentRows = await client.query(
      'SELECT id, type, max_score FROM assessments WHERE course_id = $1 ORDER BY name', [course1Id]
    );
    const cs101EnrollmentRows = await client.query(
      'SELECT student_id FROM enrollments WHERE course_id = $1', [course1Id]
    );

    for (const enrollment of cs101EnrollmentRows.rows) {
      for (const assessment of cs101AssessmentRows.rows) {
        const pct = 0.55 + Math.random() * 0.45; // 55-100% range
        const score = Math.round(pct * parseFloat(assessment.max_score) * 100) / 100;
        await client.query(`
          INSERT INTO grades (student_id, assessment_id, score, graded_by, graded_at)
          VALUES ($1, $2, $3, $4, NOW())
          ON CONFLICT (student_id, assessment_id) DO NOTHING
        `, [enrollment.student_id, assessment.id, score, instr1Id]);
      }
    }

    // Grade MATH201 students
    const math201AssessmentRows = await client.query(
      'SELECT id, type, max_score FROM assessments WHERE course_id = $1 ORDER BY name', [course2Id]
    );
    const math201EnrollmentRows = await client.query(
      'SELECT student_id FROM enrollments WHERE course_id = $1', [course2Id]
    );

    for (const enrollment of math201EnrollmentRows.rows) {
      for (const assessment of math201AssessmentRows.rows) {
        const pct = 0.50 + Math.random() * 0.50;
        const score = Math.round(pct * parseFloat(assessment.max_score) * 100) / 100;
        await client.query(`
          INSERT INTO grades (student_id, assessment_id, score, graded_by, graded_at)
          VALUES ($1, $2, $3, $4, NOW())
          ON CONFLICT (student_id, assessment_id) DO NOTHING
        `, [enrollment.student_id, assessment.id, score, instr2Id]);
      }
    }

    // Create grading schemes with versions
    const scheme1Id = uuidv4();
    await client.query(`
      INSERT INTO grading_schemes (id, course_id, name, description, created_by)
      VALUES ($1, $2, 'Standard CS Grading', 'Default grading scheme for CS101', $3)
    `, [scheme1Id, course1Id, instr1Id]);

    // Version 1: Equal weight
    await client.query(`
      INSERT INTO grading_scheme_versions (scheme_id, version, config, notes, is_active, created_by)
      VALUES ($1, 1, $2, 'Initial equal-weight scheme', false, $3)
    `, [scheme1Id, JSON.stringify({
      weights: {
        assignment: 0.25,
        quiz: 0.10,
        midterm: 0.20,
        project: 0.20,
        final: 0.25
      },
      letterGrades: {
        'A+': 97, 'A': 93, 'A-': 90,
        'B+': 87, 'B': 83, 'B-': 80,
        'C+': 77, 'C': 73, 'C-': 70,
        'D+': 67, 'D': 63, 'D-': 60,
        'F': 0
      }
    }), instr1Id]);

    // Version 2: Heavier finals weight
    await client.query(`
      INSERT INTO grading_scheme_versions (scheme_id, version, config, notes, is_active, created_by)
      VALUES ($1, 2, $2, 'Adjusted: heavier final exam weight', true, $3)
    `, [scheme1Id, JSON.stringify({
      weights: {
        assignment: 0.20,
        quiz: 0.05,
        midterm: 0.20,
        project: 0.20,
        final: 0.35
      },
      letterGrades: {
        'A+': 97, 'A': 93, 'A-': 90,
        'B+': 87, 'B': 83, 'B-': 80,
        'C+': 77, 'C': 73, 'C-': 70,
        'D+': 67, 'D': 63, 'D-': 60,
        'F': 0
      }
    }), instr1Id]);

    // Math grading scheme
    const scheme2Id = uuidv4();
    await client.query(`
      INSERT INTO grading_schemes (id, course_id, name, description, created_by)
      VALUES ($1, $2, 'Math Grading Standard', 'Grading scheme for MATH201', $3)
    `, [scheme2Id, course2Id, instr2Id]);

    await client.query(`
      INSERT INTO grading_scheme_versions (scheme_id, version, config, notes, is_active, created_by)
      VALUES ($1, 1, $2, 'Standard math grading', true, $3)
    `, [scheme2Id, JSON.stringify({
      weights: {
        assignment: 0.30,
        midterm: 0.30,
        final: 0.40
      },
      letterGrades: {
        'A+': 97, 'A': 93, 'A-': 90,
        'B+': 87, 'B': 83, 'B-': 80,
        'C+': 77, 'C': 73, 'C-': 70,
        'D+': 67, 'D': 63, 'D-': 60,
        'F': 0
      }
    }), instr2Id]);

    // Add some audit log entries
    await client.query(`
      INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, description)
      VALUES
        ($1, 'Dr. Sarah Admin', 'CREATE', 'course', $2, 'Created course CS101'),
        ($1, 'Dr. Sarah Admin', 'CREATE', 'course', $3, 'Created course MATH201'),
        ($4, 'Prof. Mike Johnson', 'CREATE', 'grading_scheme', $5, 'Created grading scheme for CS101'),
        ($4, 'Prof. Mike Johnson', 'UPDATE', 'grading_scheme_version', $5, 'Published version 2 with adjusted weights')
    `, [adminId, course1Id, course2Id, instr1Id, scheme1Id]);

    await client.query('COMMIT');
    console.log('Seeding completed successfully.');
    console.log('\nTest accounts:');
    console.log('  Admin:      admin@gradebank.edu / admin123');
    console.log('  Instructor: johnson@gradebank.edu / instructor123');
    console.log('  Viewer:     viewer@gradebank.edu / viewer123');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seeding failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  seed().catch(() => process.exit(1));
}

module.exports = { seed };
