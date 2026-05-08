import React, { useState, useEffect } from 'react';
import { Shield, Search, Filter } from 'lucide-react';
import api from '../api';

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ entity_type: '', action: '' });

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams({ page, limit: 30 });
    if (filters.entity_type) params.set('entity_type', filters.entity_type);
    if (filters.action) params.set('action', filters.action);
    api.getAuditLogs(params.toString()).then((r) => { setLogs(r.data || []); setTotal(r.total || 0); }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, filters]);

  const actionColor = (a) => {
    const map = { CREATE: 'badge-green', UPDATE: 'badge-blue', DELETE: 'badge-red', CALCULATE: 'badge-amber', BATCH_UPDATE: 'badge-purple' };
    return map[a] || 'badge-purple';
  };

  const dotColor = (a) => {
    const map = { CREATE: 'create', UPDATE: 'update', DELETE: 'delete', CALCULATE: 'calculate' };
    return map[a] || 'update';
  };

  const totalPages = Math.ceil(total / 30);

  return (
    <div className="animate-in">
      <div className="page-header">
        <div><h2>Audit Log</h2><p>Complete trail of all system changes</p></div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{total} total entries</div>
      </div>

      <div className="filter-bar">
        <select className="form-select" style={{ maxWidth: 200 }} value={filters.entity_type} onChange={(e) => { setFilters({ ...filters, entity_type: e.target.value }); setPage(1); }}>
          <option value="">All Entities</option>
          <option value="student">Students</option>
          <option value="course">Courses</option>
          <option value="assessment">Assessments</option>
          <option value="grade">Grades</option>
          <option value="grading_scheme">Grading Schemes</option>
          <option value="enrollment">Enrollments</option>
          <option value="final_grades">Final Grades</option>
        </select>
        <select className="form-select" style={{ maxWidth: 200 }} value={filters.action} onChange={(e) => { setFilters({ ...filters, action: e.target.value }); setPage(1); }}>
          <option value="">All Actions</option>
          <option value="CREATE">Create</option>
          <option value="UPDATE">Update</option>
          <option value="DELETE">Delete</option>
          <option value="CALCULATE">Calculate</option>
          <option value="BATCH_UPDATE">Batch Update</option>
        </select>
      </div>

      <div className="card">
        {loading ? <div className="skeleton" style={{ height: 300 }} />
        : logs.length === 0 ? <div className="empty-state"><Shield size={40} /><h3>No Audit Logs</h3><p>Actions will appear here as changes are made</p></div>
        : (
          <>
            {logs.map((log) => (
              <div key={log.id} className="audit-entry">
                <div className={`audit-dot ${dotColor(log.action)}`} />
                <div className="audit-content" style={{ flex: 1 }}>
                  <div className="audit-action">
                    <span className={`badge ${actionColor(log.action)}`} style={{ marginRight: 8 }}>{log.action}</span>
                    <span className="badge badge-purple" style={{ marginRight: 8 }}>{log.entity_type}</span>
                    {log.description || `${log.action} on ${log.entity_type}`}
                  </div>
                  <div className="audit-time">
                    {log.user_name || 'System'} • {new Date(log.created_at).toLocaleString()}
                    {log.entity_id && <span style={{ marginLeft: 8, opacity: 0.5 }}>ID: {log.entity_id.slice(0, 8)}...</span>}
                  </div>
                  {(log.old_value || log.new_value) && (
                    <details style={{ marginTop: 8, fontSize: 12 }}>
                      <summary style={{ cursor: 'pointer', color: 'var(--accent-primary)', fontWeight: 500 }}>View Changes</summary>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                        {log.old_value && <div style={{ background: 'rgba(239,68,68,0.05)', padding: 8, borderRadius: 6, fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)', overflowX: 'auto', maxHeight: 150 }}>
                          <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--accent-danger)' }}>Old Value</div>
                          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(log.old_value, null, 2)}</pre>
                        </div>}
                        {log.new_value && <div style={{ background: 'rgba(16,185,129,0.05)', padding: 8, borderRadius: 6, fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)', overflowX: 'auto', maxHeight: 150 }}>
                          <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--accent-success)' }}>New Value</div>
                          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(log.new_value, null, 2)}</pre>
                        </div>}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            ))}
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
                <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <span style={{ padding: '6px 12px', fontSize: 13, color: 'var(--text-secondary)' }}>Page {page} of {totalPages}</span>
                <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
