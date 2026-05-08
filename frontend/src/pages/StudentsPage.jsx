import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

function StudentModal({ student, onClose, onSave }) {
  const [form, setForm] = useState(student || { student_id: '', first_name: '', last_name: '', email: '', enrollment_date: new Date().toISOString().split('T')[0] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (student?.id) {
        await api.updateStudent(student.id, form);
      } else {
        await api.createStudent(form);
      }
      onSave();
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{student?.id ? 'Edit Student' : 'Add Student'}</div>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Student ID</label>
              <input className="form-input" value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} required disabled={!!student?.id} />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">First Name</label>
              <input className="form-input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Last Name</label>
              <input className="form-input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Enrollment Date</label>
            <input className="form-input" type="date" value={form.enrollment_date?.split('T')[0] || ''} onChange={(e) => setForm({ ...form, enrollment_date: e.target.value })} />
          </div>
          {student?.id && (
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-select" value={form.status || 'active'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </select>
            </div>
          )}
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function StudentsPage() {
  const { canEdit, isAdmin } = useAuth();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);

  const load = () => {
    setLoading(true);
    api.getStudents(`search=${search}`).then((r) => setStudents(r.data || [])).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this student? This will also remove their grades.')) return;
    try { await api.deleteStudent(id); load(); } catch (err) { alert(err.message); }
  };

  const statusBadge = (s) => {
    const map = { active: 'badge-green', inactive: 'badge-amber', graduated: 'badge-blue' };
    return <span className={`badge ${map[s] || 'badge-purple'}`}>{s}</span>;
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div><h2>Students</h2><p>Manage student records and enrollments</p></div>
        {canEdit && <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> Add Student</button>}
      </div>
      <div className="filter-bar">
        <div className="search-input">
          <Search />
          <input placeholder="Search students..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Student ID</th><th>Name</th><th>Email</th><th>Status</th><th>Enrolled</th>{canEdit && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6}><div className="skeleton" style={{ height: 20, margin: '8px 0' }} /></td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="empty-state">No students found</td></tr>
              ) : students.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.student_id}</strong></td>
                  <td>{s.first_name} {s.last_name}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                  <td>{statusBadge(s.status)}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{new Date(s.enrollment_date).toLocaleDateString()}</td>
                  {canEdit && (
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(s)}><Edit2 size={14} /></button>
                        {isAdmin && <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(s.id)}><Trash2 size={14} /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {modal !== null && <StudentModal student={modal.id ? modal : null} onClose={() => setModal(null)} onSave={() => { setModal(null); load(); }} />}
    </div>
  );
}
