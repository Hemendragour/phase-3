
// /**
//  * geoAnalysis.js
//  * Professional-level geographic analysis for auth-service-phase3-kafka
//  * Analyzes login locations for anomalies
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../database/redis.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import geoip from 'geoip-lite';

// const GEO_CACHE_PREFIX = 'geo:';
// const GEO_TTL = 604800; // 7 days

// class GeoAnalysis {
//   static async analyzeLogin(userId, ipAddress) {
//     try {
//       const geo = geoip.lookup(ipAddress);
//       if (!geo) {
//         LoggerUtil.warn('Geo lookup failed', { ipAddress });
//         return;
//       }

//       const cacheKey = `${GEO_CACHE_PREFIX}${userId}`;
//       const previousGeo = await redis.get(cacheKey);
//       await redis.setex(cacheKey, GEO_TTL, JSON.stringify(geo));

//       if (previousGeo) {
//         const prev = JSON.parse(previousGeo);
//         if (prev.country !== geo.country) {
//           await AuditProducer.connect();
//           await AuditProducer.sendAuditEvent({
//             eventId: require('uuid').v4(),
//             userId,
//             action: 'GEO_ANOMALY',
//             ipAddress,
//             status: 'WARNING',
//             severity: 'MEDIUM',
//             timestamp: new Date().toISOString(),
//             metadata: { currentCountry: geo.country, previousCountry: prev.country },
//           });
//           LoggerUtil.warn('Geo anomaly detected', { userId, currentCountry: geo.country, previousCountry: prev.country });
//         }
//       }

//       LoggerUtil.info('Geo analysis completed', { userId, country: geo.country });
//     } catch (error) {
//       LoggerUtil.error('Geo analysis failed', { userId, ipAddress, error: error.message });
//       throw error;
//     } finally {
//       await AuditProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }
// }

// export default GeoAnalysis;



/**
 * geoAnalysis.js
 * Professional-level geographic analysis for auth-service-phase3-kafka
 * Analyzes login locations for anomalies
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import geoip from 'geoip-lite';
import { v4 as uuidv4 } from 'uuid';

// You can replace this with a persistent store like MongoDB later
const previousGeoMap = new Map(); // TEMP: In-memory store (for demo/dev use only)

class GeoAnalysis {
  static async analyzeLogin(userId, ipAddress) {
    try {
      const geo = geoip.lookup(ipAddress);
      if (!geo) {
        LoggerUtil.warn('Geo lookup failed', { ipAddress });
        return;
      }

      const previousGeo = previousGeoMap.get(userId);
      previousGeoMap.set(userId, geo); // Update local cache

      if (previousGeo && previousGeo.country !== geo.country) {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId,
          action: 'GEO_ANOMALY',
          ipAddress,
          status: 'WARNING',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
          metadata: {
            currentCountry: geo.country,
            previousCountry: previousGeo.country,
          },
        });
        LoggerUtil.warn('Geo anomaly detected', {
          userId,
          currentCountry: geo.country,
          previousCountry: previousGeo.country,
        });
      }

      LoggerUtil.info('Geo analysis completed', {
        userId,
        country: geo.country,
      });
    } catch (error) {
      LoggerUtil.error('Geo analysis failed', {
        userId,
        ipAddress,
        error: error.message,
      });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default GeoAnalysis;
