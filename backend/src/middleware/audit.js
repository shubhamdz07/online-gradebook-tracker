const db = require('../db/pool');

async function logAudit({ userId, userName, action, entityType, entityId, oldValue, newValue, description, ipAddress }) {
  try {
    await db.query(`
      INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, old_value, new_value, description, ip_address)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [
      userId || null,
      userName || 'System',
      action,
      entityType,
      entityId || null,
      oldValue ? JSON.stringify(oldValue) : null,
      newValue ? JSON.stringify(newValue) : null,
      description || null,
      ipAddress || null
    ]);
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

// Express middleware that attaches audit helper to req
function auditMiddleware(req, res, next) {
  req.audit = (params) => logAudit({
    userId: req.user?.id,
    userName: req.user?.name,
    ipAddress: req.ip,
    ...params
  });
  next();
}

module.exports = { logAudit, auditMiddleware };
