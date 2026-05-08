const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('gbt_token');
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  };

  const res = await fetch(`${API_BASE}${endpoint}`, config);

  if (res.status === 401) {
    localStorage.removeItem('gbt_token');
    localStorage.removeItem('gbt_user');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  // Handle file downloads
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf') || contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Download failed');
    return res.blob();
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const api = {
  // Auth
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getMe: () => request('/auth/me'),

  // Students
  getStudents: (params = '') => request(`/students?${params}`),
  getStudent: (id) => request(`/students/${id}`),
  createStudent: (data) => request('/students', { method: 'POST', body: JSON.stringify(data) }),
  updateStudent: (id, data) => request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),

  // Courses
  getCourses: (params = '') => request(`/courses?${params}`),
  getCourse: (id) => request(`/courses/${id}`),
  createCourse: (data) => request('/courses', { method: 'POST', body: JSON.stringify(data) }),
  updateCourse: (id, data) => request(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCourse: (id) => request(`/courses/${id}`, { method: 'DELETE' }),
  enrollStudent: (courseId, studentId) => request(`/courses/${courseId}/enroll`, { method: 'POST', body: JSON.stringify({ student_id: studentId }) }),

  // Assessments
  getAssessments: (params = '') => request(`/assessments?${params}`),
  createAssessment: (data) => request('/assessments', { method: 'POST', body: JSON.stringify(data) }),
  updateAssessment: (id, data) => request(`/assessments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAssessment: (id) => request(`/assessments/${id}`, { method: 'DELETE' }),

  // Grades
  getGrades: (params = '') => request(`/grades?${params}`),
  saveGrade: (data) => request('/grades', { method: 'POST', body: JSON.stringify(data) }),
  batchGrades: (grades) => request('/grades/batch', { method: 'POST', body: JSON.stringify({ grades }) }),
  getFinalGrades: (params = '') => request(`/grades/final?${params}`),

  // Schemes
  getSchemes: (params = '') => request(`/schemes?${params}`),
  getScheme: (id) => request(`/schemes/${id}`),
  createScheme: (data) => request('/schemes', { method: 'POST', body: JSON.stringify(data) }),
  createSchemeVersion: (schemeId, data) => request(`/schemes/${schemeId}/versions`, { method: 'POST', body: JSON.stringify(data) }),
  calculateGrades: (versionId) => request(`/schemes/versions/${versionId}/calculate`, { method: 'POST' }),

  // Dashboard
  getStats: () => request('/dashboard/stats'),
  getGradeDistribution: (courseId) => request(`/dashboard/grade-distribution${courseId ? `?course_id=${courseId}` : ''}`),
  getCourseAverages: () => request('/dashboard/course-averages'),
  getRecentActivity: () => request('/dashboard/recent-activity'),

  // Audit
  getAuditLogs: (params = '') => request(`/audit?${params}`),

  // Reports (file downloads)
  downloadTranscript: (studentId) => request(`/reports/transcript/${studentId}`),
  downloadCourseSummary: (courseId) => request(`/reports/course-summary/${courseId}`),
  downloadGradesCSV: (courseId) => request(`/reports/grades-csv/${courseId}`),
  downloadFinalGradesCSV: (courseId) => request(`/reports/final-grades-csv/${courseId}`),
  downloadAuditCSV: (params = '') => request(`/reports/audit-csv?${params}`),
};

// Helper to trigger file download from blob
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default api;
