const db = require('../db/pool');

/**
 * Grade Calculation Engine
 * 
 * Calculates final grades using a specific grading scheme version.
 * Supports weighted categories and letter grade mapping.
 * Handles missing grades gracefully with error reporting.
 */
class GradeCalculator {
  constructor(schemeConfig) {
    this.weights = schemeConfig.weights || {};
    this.letterGrades = schemeConfig.letterGrades || {};
  }

  /**
   * Calculate the final numeric grade for a student in a course
   */
  async calculateStudentGrade(studentId, courseId) {
    // Get all assessments for the course
    const assessments = await db.query(
      'SELECT id, name, type, max_score FROM assessments WHERE course_id = $1',
      [courseId]
    );

    // Get all grades for the student in this course
    const grades = await db.query(`
      SELECT g.score, g.assessment_id, a.type, a.max_score, a.name as assessment_name
      FROM grades g
      JOIN assessments a ON g.assessment_id = a.id
      WHERE g.student_id = $1 AND a.course_id = $2
    `, [studentId, courseId]);

    const errors = [];
    const details = {};

    // Group assessments and grades by type
    const assessmentsByType = {};
    for (const a of assessments.rows) {
      if (!assessmentsByType[a.type]) assessmentsByType[a.type] = [];
      assessmentsByType[a.type].push(a);
    }

    const gradesByAssessment = {};
    for (const g of grades.rows) {
      gradesByAssessment[g.assessment_id] = g;
    }

    let totalWeightedScore = 0;
    let totalWeight = 0;

    for (const [type, weight] of Object.entries(this.weights)) {
      const typeAssessments = assessmentsByType[type] || [];
      
      if (typeAssessments.length === 0) {
        // No assessments of this type exist — skip weight
        details[type] = { weight, assessments: 0, avgPercent: null, note: 'No assessments of this type' };
        continue;
      }

      let earnedPoints = 0;
      let maxPoints = 0;
      let gradedCount = 0;
      const missingAssessments = [];

      for (const assessment of typeAssessments) {
        const grade = gradesByAssessment[assessment.id];
        if (grade && grade.score !== null) {
          earnedPoints += parseFloat(grade.score);
          maxPoints += parseFloat(assessment.max_score);
          gradedCount++;
        } else {
          missingAssessments.push(assessment.name);
        }
      }

      if (gradedCount === 0) {
        errors.push(`No grades found for ${type} assessments`);
        details[type] = { weight, assessments: typeAssessments.length, graded: 0, avgPercent: 0, missing: missingAssessments };
        continue;
      }

      if (missingAssessments.length > 0) {
        errors.push(`Missing grades for ${type}: ${missingAssessments.join(', ')}`);
      }

      const avgPercent = maxPoints > 0 ? (earnedPoints / maxPoints) * 100 : 0;
      totalWeightedScore += avgPercent * weight;
      totalWeight += weight;

      details[type] = {
        weight,
        assessments: typeAssessments.length,
        graded: gradedCount,
        earnedPoints,
        maxPoints,
        avgPercent: Math.round(avgPercent * 100) / 100,
        missing: missingAssessments
      };
    }

    // Normalize to applied weight if not all categories exist
    const numericGrade = totalWeight > 0 ? Math.round((totalWeightedScore / totalWeight) * 100) / 100 : 0;
    const letterGrade = this.getLetterGrade(numericGrade);

    return {
      numericGrade,
      letterGrade,
      details,
      errors: errors.length > 0 ? errors : null,
      totalWeight
    };
  }

  /**
   * Map numeric grade to letter grade
   */
  getLetterGrade(numericGrade) {
    const sorted = Object.entries(this.letterGrades)
      .sort((a, b) => b[1] - a[1]);

    for (const [letter, minScore] of sorted) {
      if (numericGrade >= minScore) {
        return letter;
      }
    }
    return 'F';
  }

  /**
   * Calculate grades for all students in a course
   */
  async calculateCourseGrades(courseId, schemeVersionId) {
    const enrollments = await db.query(
      'SELECT e.student_id, s.student_id as student_code, s.first_name, s.last_name FROM enrollments e JOIN students s ON e.student_id = s.id WHERE e.course_id = $1',
      [courseId]
    );

    const results = [];

    for (const enrollment of enrollments.rows) {
      const result = await this.calculateStudentGrade(enrollment.student_id, courseId);

      // Upsert final grade
      await db.query(`
        INSERT INTO final_grades (student_id, course_id, scheme_version_id, numeric_grade, letter_grade, calculation_details, errors)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (student_id, course_id, scheme_version_id)
        DO UPDATE SET numeric_grade = $4, letter_grade = $5, calculation_details = $6, errors = $7, calculated_at = NOW()
      `, [
        enrollment.student_id,
        courseId,
        schemeVersionId,
        result.numericGrade,
        result.letterGrade,
        JSON.stringify(result.details),
        result.errors ? JSON.stringify(result.errors) : null
      ]);

      results.push({
        studentId: enrollment.student_id,
        studentCode: enrollment.student_code,
        name: `${enrollment.first_name} ${enrollment.last_name}`,
        ...result
      });
    }

    return results;
  }
}

module.exports = GradeCalculator;
