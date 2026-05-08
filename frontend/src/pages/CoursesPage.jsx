import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, Users, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

function CourseModal({ course, onClose, onSave }) {
  const [form, setForm] = useState(course || { code: '', name: '', credits: 3, semester: 'Fall', year: 2025 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      if (course?.id) await api.updateCourse(course.id, form);
      else await api.createCourse(form);
      onSave();
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{course?.id ? 'Edit Course' : 'Add Course'}</div>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Code</label><input className="form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required disabled={!!course?.id} /></div>
            <div className="form-group"><label className="form-label">Credits</label><input className="form-input" type="number" min="1" max="6" value={form.credits} onChange={(e) => setForm({ ...form, credits: parseInt(e.target.value) })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Name</label><input className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Semester</label>
              <select className="form-select" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                <option>Fall</option><option>Spring</option><option>Summer</option>
              </select>
            </div>
            <div className="form-group"><label className="form-label">Year</label><input className="form-input" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: parseInt(e.target.value) })} /></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CoursesPage() {
  const { canEdit, isAdmin } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = () => {
    setLoading(true);
    api.getCourses(`search=${search}`).then((r) => setCourses(r.data || [])).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this course and all associated data?')) return;
    try { await api.deleteCourse(id); load(); } catch (err) { alert(err.message); }
  };

  const viewDetail = async (id) => {
    try { const d = await api.getCourse(id); setDetail(d); } catch (err) { alert(err.message); }
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div><h2>Courses</h2><p>Manage courses and enrollments</p></div>
        {canEdit && <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> Add Course</button>}
      </div>
      <div className="filter-bar">
        <div className="search-input"><Search /><input placeholder="Search courses..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      </div>
      <div className="card">
        <div className="table-container">
          <table>
            <thead><tr><th>Code</th><th>Name</th><th>Credits</th><th>Semester</th><th>Instructor</th><th>Students</th><th>Assessments</th>{canEdit && <th>Actions</th>}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8}><div className="skeleton" style={{ height: 20, margin: '8px 0' }} /></td></tr>
              : courses.length === 0 ? <tr><td colSpan={8} className="empty-state">No courses found</td></tr>
              : courses.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => viewDetail(c.id)}>
                  <td><strong style={{ color: 'var(--accent-primary-hover)' }}>{c.code}</strong></td>
                  <td>{c.name}</td>
                  <td><span className="badge badge-purple">{c.credits}</span></td>
                  <td>{c.semester} {c.year}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{c.instructor_name || '—'}</td>
                  <td><span className="badge badge-cyan"><Users size={12} style={{ marginRight: 4 }} />{c.student_count}</span></td>
                  <td><span className="badge badge-amber"><ClipboardList size={12} style={{ marginRight: 4 }} />{c.assessment_count}</span></td>
                  {canEdit && <td onClick={(e) => e.stopPropagation()}>
                    <div className="btn-group">
                      <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(c)}><Edit2 size={14} /></button>
                      {isAdmin && <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(c.id)}><Trash2 size={14} /></button>}
                    </div>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal animate-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <div className="modal-title">{detail.code} — {detail.name}</div>
              <button className="modal-close" onClick={() => setDetail(null)}><X size={18} /></button>
            </div>
            <div style={{ marginBottom: 16 }}>
              <span className="badge badge-purple" style={{ marginRight: 8 }}>{detail.credits} credits</span>
              <span className="badge badge-cyan">{detail.semester} {detail.year}</span>
            </div>
            <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Enrolled Students ({detail.enrollments?.length || 0})</h4>
            {detail.enrollments?.length > 0 ? (
              <div className="table-container" style={{ maxHeight: 200, overflowY: 'auto', marginBottom: 16 }}>
                <table><thead><tr><th>ID</th><th>Name</th><th>Email</th></tr></thead>
                  <tbody>{detail.enrollments.map((e) => <tr key={e.id}><td>{e.student_code}</td><td>{e.first_name} {e.last_name}</td><td style={{ color: 'var(--text-muted)' }}>{e.email}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>No students enrolled</p>}
            <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Assessments ({detail.assessments?.length || 0})</h4>
            {detail.assessments?.length > 0 ? (
              <div className="table-container" style={{ maxHeight: 200, overflowY: 'auto' }}>
                <table><thead><tr><th>Name</th><th>Type</th><th>Max Score</th></tr></thead>
                  <tbody>{detail.assessments.map((a) => <tr key={a.id}><td>{a.name}</td><td><span className="badge badge-blue">{a.type}</span></td><td>{a.max_score}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No assessments</p>}
          </div>
        </div>
      )}

      {modal !== null && <CourseModal course={modal.id ? modal : null} onClose={() => setModal(null)} onSave={() => { setModal(null); load(); }} />}
    </div>
  );
}
