Indexing Strategy for auth-service-phase3-kafka
Overview
This document outlines the indexing strategy for MongoDB collections (users, sessions, auditLogs) in the auth-service-phase3-kafka project. Indexes are designed to optimize query performance for ~10K events/second, support 400 million users, and ensure scalability with sharding.
Principles

Query Optimization: Indexes target frequently queried fields (e.g., userId, sessionId).
Sharding Compatibility: Indexes align with shard keys (userId, sessionId).
Minimal Overhead: Avoid over-indexing to reduce write performance impact.
TTL Indexes: Used for sessions and auditLogs to manage data lifecycle.
Compliance: Ensures NIST 800-63B (fast audit retrieval) and OWASP (secure queries).

Collections and Indexes
1. Users Collection

Shard Key: userId (hashed)
Indexes:
{ userId: "hashed" }: Supports sharding and equality queries.
{ email: 1 }: Unique index for email-based lookups.
{ createdAt: -1 }: Supports sorting by creation time.


File: userIndexes.js

2. Sessions Collection

Shard Key: sessionId (hashed)
Indexes:
{ sessionId: "hashed" }: Supports sharding and equality queries.
{ userId: 1 }: Foreign key for user-based session queries.
{ expiresAt: 1 }: TTL index for automatic session cleanup.


File: sessionIndexes.js

3. AuditLogs Collection

Shard Key: None (unsharded, high write volume)
Indexes:
{ userId: 1, timestamp: -1 }: Compound index for user-specific audit queries.
{ action: 1 }: Supports filtering by action type.
{ timestamp: 1 }: TTL index for automatic cleanup after retention period.


File: auditIndexes.js

Implementation

Indexes are created via createIndexes.js, which runs during deployment.
Indexes are validated for sharding compatibility and query coverage.
MongoDB Compass or explain() used to verify index usage.

Maintenance

Monitor index usage with MongoDB Atlas or db.collection.getIndexes().
Rebuild indexes during maintenance windows if fragmentation occurs.
Adjust TTL values based on compliance requirements (e.g., 90 days for audit logs).

Notes

Scalability: Indexes support 2 shards initially, scalable to 5–10.
Performance: ~90% Redis cache hit rate reduces MongoDB query load.
Security: Indexes avoid sensitive fields (e.g., passwords) to prevent leakage.


