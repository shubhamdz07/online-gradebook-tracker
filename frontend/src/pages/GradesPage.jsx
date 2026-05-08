import React, { useState, useEffect } from 'react';
import { Search, Plus, Save, X, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function GradesPage() {
  const { canEdit } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [assessments, setAssessments] = useState([]);
  const [grades, setGrades] = useState([]);
  const [finalGrades, setFinalGrades] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('grades');
  const [showAddAssessment, setShowAddAssessment] = useState(false);
  const [newAssessment, setNewAssessment] = useState({ name: '', type: 'assignment', max_score: 100 });
  const [editingGrades, setEditingGrades] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getCourses().then((r) => setCourses(r.data || [])).catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedCourse) return;
    setLoading(true);
    Promise.all([
      api.getAssessments(`course_id=${selectedCourse}`),
      api.getGrades(`course_id=${selectedCourse}`),
      api.getFinalGrades(`course_id=${selectedCourse}`),
    ]).then(([a, g, fg]) => {
      setAssessments(a.data || []);
      setGrades(g.data || []);
      setFinalGrades(fg.data || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, [selectedCourse]);

  const handleAddAssessment = async () => {
    if (!newAssessment.name) return;
    try {
      await api.createAssessment({ ...newAssessment, course_id: selectedCourse });
      setShowAddAssessment(false);
      setNewAssessment({ name: '', type: 'assignment', max_score: 100 });
      const a = await api.getAssessments(`course_id=${selectedCourse}`);
      setAssessments(a.data || []);
    } catch (err) { alert(err.message); }
  };

  const handleGradeChange = (studentId, assessmentId, score) => {
    setEditingGrades({ ...editingGrades, [`${studentId}_${assessmentId}`]: score });
  };

  const saveGrades = async () => {
    setSaving(true);
    try {
      const batch = Object.entries(editingGrades).map(([key, score]) => {
        const [student_id, assessment_id] = key.split('_');
        return { student_id, assessment_id, score: parseFloat(score) };
      }).filter((g) => !isNaN(g.score));
      if (batch.length > 0) await api.batchGrades(batch);
      const g = await api.getGrades(`course_id=${selectedCourse}`);
      setGrades(g.data || []);
      setEditingGrades({});
    } catch (err) { alert(err.message); } finally { setSaving(false); }
  };

  // Build grade matrix
  const studentMap = {};
  grades.forEach((g) => {
    if (!studentMap[g.student_id]) studentMap[g.student_id] = { id: g.student_id, code: g.student_code, name: `${g.first_name} ${g.last_name}`, grades: {} };
    studentMap[g.student_id].grades[g.assessment_id] = g;
  });
  const students = Object.values(studentMap);

  const getGradeColor = (score, max) => {
    if (!score && score !== 0) return '';
    const pct = (score / max) * 100;
    if (pct >= 90) return 'var(--accent-success)';
    if (pct >= 80) return 'var(--accent-info)';
    if (pct >= 70) return 'var(--accent-warning)';
    return 'var(--accent-danger)';
  };

  const letterColor = (lg) => {
    if (!lg) return '';
    if (lg.startsWith('A')) return 'badge-green';
    if (lg.startsWith('B')) return 'badge-blue';
    if (lg.startsWith('C')) return 'badge-amber';
    return 'badge-red';
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div><h2>Grades</h2><p>View and manage student grades</p></div>
      </div>

      <div className="filter-bar">
        <select className="form-select" style={{ maxWidth: 300 }} value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
          <option value="">Select a course...</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
        </select>
        {selectedCourse && (
          <div className="btn-group" style={{ marginLeft: 'auto' }}>
            <button className={`btn btn-sm ${tab === 'grades' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('grades')}>Grade Entry</button>
            <button className={`btn btn-sm ${tab === 'final' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('final')}>Final Grades</button>
          </div>
        )}
      </div>

      {!selectedCourse ? (
        <div className="card"><div className="empty-state"><AlertCircle size={40} /><h3>Select a Course</h3><p>Choose a course from the dropdown to view and manage grades</p></div></div>
      ) : loading ? (
        <div className="card"><div className="skeleton" style={{ height: 200 }} /></div>
      ) : tab === 'grades' ? (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Grade Entry — {assessments.length} assessments</div>
            <div className="btn-group">
              {canEdit && <button className="btn btn-secondary btn-sm" onClick={() => setShowAddAssessment(true)}><Plus size={14} /> Assessment</button>}
              {canEdit && Object.keys(editingGrades).length > 0 && <button className="btn btn-success btn-sm" onClick={saveGrades} disabled={saving}><Save size={14} /> {saving ? 'Saving...' : `Save (${Object.keys(editingGrades).length})`}</button>}
            </div>
          </div>

          {showAddAssessment && (
            <div style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
              <div className="form-row">
                <div className="form-group"><label className="form-label">Name</label><input className="form-input" value={newAssessment.name} onChange={(e) => setNewAssessment({ ...newAssessment, name: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Type</label>
                  <select className="form-select" value={newAssessment.type} onChange={(e) => setNewAssessment({ ...newAssessment, type: e.target.value })}>
                    <option value="assignment">Assignment</option><option value="quiz">Quiz</option><option value="midterm">Midterm</option><option value="final">Final</option><option value="project">Project</option><option value="participation">Participation</option>
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Max Score</label><input className="form-input" type="number" value={newAssessment.max_score} onChange={(e) => setNewAssessment({ ...newAssessment, max_score: parseInt(e.target.value) })} /></div>
              </div>
              <div className="btn-group"><button className="btn btn-primary btn-sm" onClick={handleAddAssessment}>Add</button><button className="btn btn-secondary btn-sm" onClick={() => setShowAddAssessment(false)}>Cancel</button></div>
            </div>
          )}

          <div className="table-container" style={{ maxHeight: 500, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th style={{ position: 'sticky', left: 0, background: 'var(--bg-card)', zIndex: 2 }}>Student</th>
                  {assessments.map((a) => <th key={a.id} style={{ minWidth: 80, fontSize: 10 }} title={a.name}>{a.name}<br /><span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>{a.type} ({a.max_score})</span></th>)}
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? <tr><td colSpan={assessments.length + 1} className="empty-state">No grades recorded yet</td></tr>
                : students.map((s) => (
                  <tr key={s.id}>
                    <td style={{ position: 'sticky', left: 0, background: 'var(--bg-card)', zIndex: 1, fontWeight: 500 }}>{s.name}<br /><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.code}</span></td>
                    {assessments.map((a) => {
                      const g = s.grades[a.id];
                      const key = `${s.id}_${a.id}`;
                      const editing = editingGrades[key];
                      const val = editing !== undefined ? editing : (g?.score ?? '');
                      return (
                        <td key={a.id}>
                          {canEdit ? (
                            <input className="form-input" type="number" step="0.01" min="0" max={a.max_score} value={val} onChange={(e) => handleGradeChange(s.id, a.id, e.target.value)} style={{ width: 70, padding: '4px 8px', fontSize: 12, textAlign: 'center', color: getGradeColor(parseFloat(val), a.max_score) }} />
                          ) : (
                            <span style={{ color: getGradeColor(g?.score, a.max_score), fontWeight: 600 }}>{g?.score ?? '—'}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header"><div className="card-title">Final Grades</div></div>
          <div className="table-container">
            <table>
              <thead><tr><th>Student ID</th><th>Name</th><th>Numeric</th><th>Letter</th><th>Calculated At</th></tr></thead>
              <tbody>
                {finalGrades.length === 0 ? <tr><td colSpan={5} className="empty-state">No final grades calculated. Use Grading Schemes to calculate.</td></tr>
                : finalGrades.map((fg) => (
                  <tr key={fg.id}>
                    <td><strong>{fg.student_code}</strong></td>
                    <td>{fg.first_name} {fg.last_name}</td>
                    <td style={{ fontWeight: 700, color: getGradeColor(fg.numeric_grade, 100) }}>{fg.numeric_grade}</td>
                    <td><span className={`badge ${letterColor(fg.letter_grade)}`}>{fg.letter_grade}</span></td>
                    <td style={{ color: 'var(--text-muted)' }}>{new Date(fg.calculated_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
