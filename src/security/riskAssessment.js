 /**
 * riskAssessment.js
 * Professional-level risk scoring for auth-service-phase3-kafka
 * Calculates risk scores for login attempts
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import GeoAnalysis from './geoAnalysis.js';
import DeviceTracking from './deviceTracking.js';
import PatternAnalysis from './patternAnalysis.js';

class RiskAssessment {
  static async assessRisk(userId, ipAddress, userAgent, timestamp) {
    try {
      let riskScore = 0;

      // Geo analysis
      await GeoAnalysis.analyzeLogin(userId, ipAddress);
      const geoCache = await redis.get(`geo:${userId}`);
      if (geoCache && JSON.parse(geoCache).country !== 'expected_country') {
        riskScore += 30;
      }

      // Device tracking
      await DeviceTracking.trackDevice(userId, userAgent, ipAddress);
      if (!(await redis.get(`device:${userId}:${CryptoUtil.hash(`${userAgent}${ipAddress}`)}`))) {
        riskScore += 40;
      }

      // Pattern analysis
      await PatternAnalysis.analyzeLoginPattern(userId, timestamp, ipAddress);
      const patternCache = JSON.parse(await redis.get(`pattern:${userId}`) || '[]');
      if (patternCache.length >= 3 && new Date(timestamp) - new Date(patternCache[0].timestamp) < 5 * 60 * 1000) {
        riskScore += 30;
      }

      LoggerUtil.info('Risk assessment completed', { userId, riskScore });
      return { riskScore, requiresMFA: riskScore >= 50 };
    } catch (error) {
      LoggerUtil.error('Risk assessment failed', { userId, error: error.message });
      throw error;
    }
  }
}

export default RiskAssessment;
 
