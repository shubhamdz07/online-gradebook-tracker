import React, { useState, useEffect } from 'react';
import { GitBranch, Plus, Play, Check, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const WEIGHT_COLORS = { assignment: '#6366f1', quiz: '#8b5cf6', midterm: '#06b6d4', final: '#ef4444', project: '#10b981', participation: '#f59e0b' };

function WeightBar({ weights }) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  return (
    <div className="weight-bar" style={{ marginTop: 8 }}>
      {Object.entries(weights).map(([type, w]) => (
        <div key={type} className="weight-segment" title={`${type}: ${Math.round(w * 100)}%`} style={{ width: `${(w / total) * 100}%`, background: WEIGHT_COLORS[type] || '#64748b' }} />
      ))}
    </div>
  );
}

function NewVersionModal({ schemeId, onClose, onSave }) {
  const [config, setConfig] = useState({ weights: { assignment: 0.25, quiz: 0.1, midterm: 0.2, final: 0.25, project: 0.2 }, letterGrades: { 'A+': 97, 'A': 93, 'A-': 90, 'B+': 87, 'B': 83, 'B-': 80, 'C+': 77, 'C': 73, 'C-': 70, 'D+': 67, 'D': 63, 'D-': 60, 'F': 0 } });
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const updateWeight = (type, val) => {
    setConfig({ ...config, weights: { ...config.weights, [type]: parseFloat(val) || 0 } });
  };

  const totalWeight = Object.values(config.weights).reduce((a, b) => a + b, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Math.abs(totalWeight - 1) > 0.01) { alert('Weights must sum to 1.0 (100%)'); return; }
    setSaving(true);
    try {
      await api.createSchemeVersion(schemeId, { config, notes, is_active: isActive });
      onSave();
    } catch (err) { alert(err.message); } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal animate-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <div className="modal-title">Create New Version</div>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12 }}>Category Weights (must sum to 1.0)</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
            {Object.entries(config.weights).map(([type, w]) => (
              <div key={type} className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: WEIGHT_COLORS[type] || '#64748b' }} />
                  {type}
                </label>
                <input className="form-input" type="number" step="0.01" min="0" max="1" value={w} onChange={(e) => updateWeight(type, e.target.value)} />
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: totalWeight === 1 ? 'var(--accent-success)' : 'var(--accent-danger)', marginBottom: 16, fontWeight: 600 }}>
            Total: {totalWeight.toFixed(2)} {totalWeight === 1 ? '✓' : '(must be 1.00)'}
          </div>
          <WeightBar weights={config.weights} />
          <div className="form-group" style={{ marginTop: 16 }}>
            <label className="form-label">Notes</label>
            <input className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe changes..." />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', marginBottom: 8 }}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Set as active version
          </label>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Version'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SchemesPage() {
  const { canEdit } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [schemes, setSchemes] = useState([]);
  const [expandedScheme, setExpandedScheme] = useState(null);
  const [schemeDetail, setSchemeDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showNewScheme, setShowNewScheme] = useState(false);
  const [newSchemeName, setNewSchemeName] = useState('');
  const [newSchemeDesc, setNewSchemeDesc] = useState('');
  const [versionModal, setVersionModal] = useState(null);
  const [calculating, setCalculating] = useState(null);
  const [calcResults, setCalcResults] = useState(null);

  useEffect(() => { api.getCourses().then((r) => setCourses(r.data || [])); }, []);

  useEffect(() => {
    if (!selectedCourse) return;
    loadSchemes();
  }, [selectedCourse]);

  const loadSchemes = () => {
    setLoading(true);
    api.getSchemes(`course_id=${selectedCourse}`).then((r) => setSchemes(r.data || [])).finally(() => setLoading(false));
  };

  const expandScheme = async (id) => {
    if (expandedScheme === id) { setExpandedScheme(null); setSchemeDetail(null); return; }
    try {
      const d = await api.getScheme(id);
      setSchemeDetail(d);
      setExpandedScheme(id);
    } catch (err) { alert(err.message); }
  };

  const createScheme = async () => {
    if (!newSchemeName) return;
    try {
      await api.createScheme({ course_id: selectedCourse, name: newSchemeName, description: newSchemeDesc });
      setShowNewScheme(false); setNewSchemeName(''); setNewSchemeDesc('');
      loadSchemes();
    } catch (err) { alert(err.message); }
  };

  const calculateGrades = async (versionId) => {
    setCalculating(versionId);
    try {
      const result = await api.calculateGrades(versionId);
      setCalcResults(result);
    } catch (err) { alert(err.message); } finally { setCalculating(null); }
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
        <div><h2>Grading Schemes</h2><p>Version-controlled grading configurations</p></div>
      </div>

      <div className="filter-bar">
        <select className="form-select" style={{ maxWidth: 300 }} value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
          <option value="">Select a course...</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
        </select>
        {selectedCourse && canEdit && <button className="btn btn-primary btn-sm" onClick={() => setShowNewScheme(true)}><Plus size={14} /> New Scheme</button>}
      </div>

      {showNewScheme && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Scheme Name</label><input className="form-input" value={newSchemeName} onChange={(e) => setNewSchemeName(e.target.value)} placeholder="e.g. Standard Grading" /></div>
            <div className="form-group"><label className="form-label">Description</label><input className="form-input" value={newSchemeDesc} onChange={(e) => setNewSchemeDesc(e.target.value)} /></div>
          </div>
          <div className="btn-group"><button className="btn btn-primary btn-sm" onClick={createScheme}>Create</button><button className="btn btn-secondary btn-sm" onClick={() => setShowNewScheme(false)}>Cancel</button></div>
        </div>
      )}

      {!selectedCourse ? (
        <div className="card"><div className="empty-state"><GitBranch size={40} /><h3>Select a Course</h3><p>Choose a course to manage grading schemes</p></div></div>
      ) : loading ? (
        <div className="card"><div className="skeleton" style={{ height: 150 }} /></div>
      ) : schemes.length === 0 ? (
        <div className="card"><div className="empty-state"><GitBranch size={40} /><h3>No Schemes</h3><p>Create a grading scheme to get started</p></div></div>
      ) : schemes.map((s) => (
        <div key={s.id} className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }} onClick={() => expandScheme(s.id)}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{s.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.description} • {s.version_count} version(s) • by {s.creator_name}</div>
            </div>
            {expandedScheme === s.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>

          {expandedScheme === s.id && schemeDetail && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Versions</h4>
                {canEdit && <button className="btn btn-primary btn-sm" onClick={() => setVersionModal(s.id)}><Plus size={14} /> New Version</button>}
              </div>
              {schemeDetail.versions?.map((v) => (
                <div key={v.id} className={`version-card ${v.is_active ? 'active' : ''}`}>
                  <div className="version-header">
                    <div>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>v{v.version}</span>
                      {v.is_active && <span className="badge badge-green" style={{ marginLeft: 8 }}>Active</span>}
                      <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 8 }}>{v.notes}</span>
                    </div>
                    {canEdit && (
                      <button className="btn btn-sm btn-secondary" onClick={() => calculateGrades(v.id)} disabled={calculating === v.id}>
                        <Play size={14} /> {calculating === v.id ? 'Calculating...' : 'Calculate'}
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                    {Object.entries(v.config?.weights || {}).map(([type, w]) => (
                      <span key={type} className="badge" style={{ background: `${WEIGHT_COLORS[type]}20`, color: WEIGHT_COLORS[type] }}>{type}: {Math.round(w * 100)}%</span>
                    ))}
                  </div>
                  <WeightBar weights={v.config?.weights || {}} />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>Created by {v.creator_name} on {new Date(v.created_at).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {calcResults && (
        <div className="modal-overlay" onClick={() => setCalcResults(null)}>
          <div className="modal animate-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <div className="modal-title">Calculation Results (v{calcResults.version})</div>
              <button className="modal-close" onClick={() => setCalcResults(null)}><X size={18} /></button>
            </div>
            <div className="table-container" style={{ maxHeight: 400, overflowY: 'auto' }}>
              <table>
                <thead><tr><th>Student</th><th>Score</th><th>Grade</th><th>Issues</th></tr></thead>
                <tbody>{calcResults.data?.map((r) => (
                  <tr key={r.studentId}>
                    <td><strong>{r.name}</strong><br /><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.studentCode}</span></td>
                    <td style={{ fontWeight: 700 }}>{r.numericGrade}</td>
                    <td><span className={`badge ${letterColor(r.letterGrade)}`}>{r.letterGrade}</span></td>
                    <td>{r.errors ? <span style={{ fontSize: 11, color: 'var(--accent-warning)' }}>{r.errors.length} warning(s)</span> : <span className="badge badge-green"><Check size={12} /> OK</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {versionModal && <NewVersionModal schemeId={versionModal} onClose={() => setVersionModal(null)} onSave={() => { setVersionModal(null); expandScheme(expandedScheme); }} />}
    </div>
  );
}
