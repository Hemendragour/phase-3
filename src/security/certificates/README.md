Certificate Management for auth-service-phase3-kafka
Overview
This directory (security/certificates/) contains scripts and placeholders for SSL/TLS certificates used in the auth-service-phase3-kafka project. Certificates secure MongoDB, Redis, Kafka, and HTTP connections, supporting 400 million users with ~10K events/second. The setup complies with NIST 800-63B (secure TLS) and OWASP (secure certificate management).
Files

generateCertificates.js: Generates self-signed certificates for development/testing.
server.crt: Placeholder for server certificate (PEM format).
server.key: Placeholder for server private key (PEM format).
ca.crt: Placeholder for CA certificate (PEM format).

Usage
Development/Testing

Run generateCertificates.js to create self-signed certificates:node generateCertificates.js


Output files (server.crt, server.key, ca.crt) are saved in this directory.
Configure environment variables in .env:CERT_CN=auth-service.xai.local
MONGO_SSL_CA=/path/to/security/certificates/ca.crt
REDIS_TLS=true
KAFKA_SSL=true
KAFKA_SSL_CA=/path/to/security/certificates/ca.crt


Use certificates in database/connection.js, database/redis.js, and kafka/config/kafka.config.js.

Production

Obtain Certificates from a Trusted CA (e.g., Let’s Encrypt, DigiCert):
Replace server.crt, server.key, and ca.crt with CA-issued files.
Ensure certificates are valid for production domains (e.g., auth-service.xai.com).


Store certificates securely:
Use AWS Secrets Manager or HashiCorp Vault.
Restrict file permissions: chmod 600 server.key.


Update .env with production paths:CERT_CN=auth-service.xai.com
MONGO_SSL_CA=/secure/path/ca.crt
KAFKA_SSL_CA=/secure/path/ca.crt


Rotate certificates before expiration (e.g., every 90 days):
Automate with Certbot or ACM.
Audit rotations via kafkaSecurityAudit.js.



Security Considerations

NIST 800-63B: Use TLS 1.3, strong ciphers (e.g., AES-256-GCM).
OWASP: Avoid self-signed certificates in production; enforce HSTS.
Key Protection: Store private keys in secure storage (e.g., KMS).
Auditing: Certificate generation/rotation logged to auditLogs via audit.producer.js.
Validation: Verify certificates with openssl:openssl x509 -in server.crt -text -noout



Integration

MongoDB: Configured in database/connection.js with sslCA.
Redis: Configured in database/redis.js with tls.
Kafka: Configured in kafka/config/kafka.config.js with ssl.
HTTP: Used in server.js (Express) for HTTPS.

Notes

Scalability: Certificates support sharded MongoDB, Redis cluster, and Kafka brokers.
Observability: Certificate actions logged via logger.util.js and audited via Kafka.
Cost: Production CA certificates may incur costs (e.g., $100/year for DigiCert).
Rotation: Plan for automated rotation to avoid outages.


