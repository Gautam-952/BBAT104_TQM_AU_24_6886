import AuditLog from "../models/AuditLog.js";

/**
 * GET /api/audit-logs (Admin only)
 */
export const listAuditLogs = async (req, res) => {
  try {
    const { action, entityType, actorRole, search, limit } = req.query;
    const filter = {};
    if (action && action !== "All") {
      filter.action = String(action).trim().toUpperCase();
    }
    if (entityType && entityType !== "All") {
      filter.entityType = String(entityType).trim();
    }
    if (actorRole && actorRole !== "All") {
      filter.actorRole = String(actorRole).trim();
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    let logs = await AuditLog.find(filter)
      .sort({ timestamp: -1, _id: -1 })
      .limit(parsedLimit)
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          (l.action || "").toLowerCase().includes(q) ||
          (l.entityType || "").toLowerCase().includes(q) ||
          (l.entityId || "").toLowerCase().includes(q) ||
          (l.actorName || "").toLowerCase().includes(q) ||
          (l.actorRole || "").toLowerCase().includes(q) ||
          JSON.stringify(l.details || {}).toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, logs });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
