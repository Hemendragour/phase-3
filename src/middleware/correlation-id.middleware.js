 
// src/middleware/correlation-id.middleware.js
import { v4 as uuidv4 } from 'uuid';

export function correlationIdMiddleware(req, res, next) {
  const correlationId = uuidv4();
  req.correlationId = correlationId;
  res.set('X-Correlation-ID', correlationId);
  next();
}
 
