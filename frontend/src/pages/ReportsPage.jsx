import React, { useState, useEffect } from 'react';
import { FileText, Download, FileSpreadsheet } from 'lucide-react';
import api, { downloadBlob } from '../api';

export default function ReportsPage() {
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    api.getCourses().then((r) => setCourses(r.data || []));
    api.getStudents().then((r) => setStudents(r.data || []));
  }, []);

  const dl = async (key, fn, filename) => {
    setDownloading(key);
    try { const blob = await fn(); downloadBlob(blob, filename); } catch (err) { alert(err.message); } finally { setDownloading(''); }
  };

  const reports = [
    { key: 'transcript', title: 'Student Transcript', desc: 'PDF transcript with all courses and grades for a student', icon: FileText, type: 'PDF', needsStudent: true,
      action: () => dl('transcript', () => api.downloadTranscript(selectedStudent), `transcript_${selectedStudent}.pdf`) },
    { key: 'courseSummary', title: 'Course Summary', desc: 'PDF report with grade statistics and distribution for a course', icon: FileText, type: 'PDF', needsCourse: true,
      action: () => dl('courseSummary', () => api.downloadCourseSummary(selectedCourse), 'course_summary.pdf') },
    { key: 'gradesCSV', title: 'Grades Export', desc: 'CSV file with all individual assessment grades for a course', icon: FileSpreadsheet, type: 'CSV', needsCourse: true,
      action: () => dl('gradesCSV', () => api.downloadGradesCSV(selectedCourse), 'grades.csv') },
    { key: 'finalCSV', title: 'Final Grades Export', desc: 'CSV file with calculated final grades for a course', icon: FileSpreadsheet, type: 'CSV', needsCourse: true,
      action: () => dl('finalCSV', () => api.downloadFinalGradesCSV(selectedCourse), 'final_grades.csv') },
    { key: 'auditCSV', title: 'Audit Log Export', desc: 'CSV file with complete audit trail of all changes', icon: FileSpreadsheet, type: 'CSV',
      action: () => dl('auditCSV', () => api.downloadAuditCSV(), 'audit_log.csv') },
  ];

  return (
    <div className="animate-in">
      <div className="page-header">
        <div><h2>Reports</h2><p>Generate and download PDF/CSV reports</p></div>
      </div>

      <div className="filter-bar">
        <select className="form-select" style={{ maxWidth: 280 }} value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
          <option value="">Select course...</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
        </select>
        <select className="form-select" style={{ maxWidth: 280 }} value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)}>
          <option value="">Select student...</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.student_id} — {s.first_name} {s.last_name}</option>)}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {reports.map((r) => {
          const disabled = (r.needsCourse && !selectedCourse) || (r.needsStudent && !selectedStudent);
          return (
            <div key={r.key} className="card" style={{ opacity: disabled ? 0.5 : 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                <div className={`stat-icon ${r.type === 'PDF' ? 'red' : 'green'}`}>
                  <r.icon size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{r.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>{r.desc}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`badge ${r.type === 'PDF' ? 'badge-red' : 'badge-green'}`}>{r.type}</span>
                    <button className="btn btn-primary btn-sm" disabled={disabled || downloading === r.key} onClick={r.action}>
                      <Download size={14} /> {downloading === r.key ? 'Generating...' : 'Download'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
