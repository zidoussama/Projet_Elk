async function recordAuthAuditEvent(database, event) {
    const auditEvent = {
        eventType: event.eventType,
        actorUserId: event.actorUserId ?? null,
        targetUserId: event.targetUserId ?? null,
        role: event.role ?? null,
        createdAt: event.createdAt || new Date()
    };

    await database.collection("authAuditEvent").insertOne(auditEvent);
}

module.exports = { recordAuthAuditEvent };
