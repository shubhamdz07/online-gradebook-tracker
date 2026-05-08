import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Users, BookOpen, Award, ClipboardList, TrendingUp, Activity } from 'lucide-react';
import api from '../api';

const CHART_COLORS = ['#f97316', '#ea580c', '#fb923c', '#16a34a', '#2563eb', '#eab308', '#dc2626', '#059669', '#ec4899', '#14b8a6', '#8b5cf6', '#64748b'];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [distribution, setDistribution] = useState([]);
  const [averages, setAverages] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getStats(),
      api.getGradeDistribution(),
      api.getCourseAverages(),
      api.getRecentActivity(),
    ]).then(([s, d, a, act]) => {
      setStats(s);
      setDistribution(d.data || []);
      setAverages(a.data || []);
      setActivity(act.data || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="animate-in"><div className="skeleton" style={{ height: 200, marginBottom: 20 }} /><div className="skeleton" style={{ height: 300 }} /></div>;

  const statCards = [
    { label: 'Total Students', value: stats?.totalStudents || 0, icon: Users, color: 'purple' },
    { label: 'Active Courses', value: stats?.totalCourses || 0, icon: BookOpen, color: 'cyan' },
    { label: 'Assessments', value: stats?.totalAssessments || 0, icon: ClipboardList, color: 'green' },
    { label: 'Grades Recorded', value: stats?.totalGrades || 0, icon: Award, color: 'amber' },
    { label: 'Enrollments', value: stats?.activeEnrollments || 0, icon: TrendingUp, color: 'blue' },
    { label: 'Recent Actions', value: stats?.recentAuditEntries || 0, icon: Activity, color: 'red' },
  ];

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>
          <p>Overview of your academic grading system</p>
        </div>
      </div>

      <div className="stats-grid">
        {statCards.map((s) => (
          <div key={s.label} className="stat-card">
            <div className={`stat-icon ${s.color}`}><s.icon size={22} /></div>
            <div>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <div className="chart-title">Grade Distribution</div>
          {distribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="letter_grade" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, color: '#1e293b', fontSize: 13, boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                <Bar dataKey="count" fill="url(#barGrad)" radius={[6, 6, 0, 0]} />
                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f97316" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No grade data yet. Calculate grades first.</p></div>}
        </div>

        <div className="chart-card">
          <div className="chart-title">Course Averages</div>
          {averages.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={averages} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis type="number" domain={[0, 100]} stroke="#64748b" fontSize={12} />
                <YAxis type="category" dataKey="code" stroke="#64748b" fontSize={12} width={70} />
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, color: '#1e293b', fontSize: 13, boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                <Bar dataKey="avg_grade" fill="url(#barGrad2)" radius={[0, 6, 6, 0]} />
                <defs>
                  <linearGradient id="barGrad2" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No averages yet.</p></div>}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Recent Activity</div>
        </div>
        {activity.length > 0 ? activity.map((a) => (
          <div key={a.id} className="audit-entry">
            <div className={`audit-dot ${a.action?.toLowerCase()}`} />
            <div className="audit-content">
              <div className="audit-action">
                <span className="badge badge-purple" style={{ marginRight: 8 }}>{a.action}</span>
                {a.description || `${a.action} on ${a.entity_type}`}
              </div>
              <div className="audit-time">{a.user_name} • {new Date(a.created_at).toLocaleString()}</div>
            </div>
          </div>
        )) : <div className="empty-state"><p>No recent activity</p></div>}
      </div>
    </div>
  );
}
