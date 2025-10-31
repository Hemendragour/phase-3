 
/**
 * auth.handler.js
 * Professional-level event handler for authentication events in auth-service-phase3-kafka
 * Processes auth events and triggers actions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import AuthEmitter from '../emitters/auth.emitter.js';
import NotificationProducer from '../../kafka/producers/notification.producer.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class AuthHandler {
  constructor() {
    this.notificationProducer = NotificationProducer;
    this.auditProducer = AuditProducer;
    this.bindHandlers();
  }

  bindHandlers() {
    AuthEmitter.on(EVENT_TYPES.AUTH.LOGIN_SUCCESS, this.handleLoginSuccess.bind(this));
    AuthEmitter.on(EVENT_TYPES.AUTH.LOGIN_FAILED, this.handleLoginFailed.bind(this));
    AuthEmitter.on(EVENT_TYPES.AUTH.LOGOUT_SUCCESS, this.handleLogoutSuccess.bind(this));
    LoggerUtil.info('Auth event handlers bound');
  }

  async handleLoginSuccess(event) {
    try {
      await this.notificationProducer.connect();
      await this.notificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId: event.userId,
        channels: ['email'],
        template: 'login-success',
        data: { timestamp: event.timestamp, ipAddress: event.ipAddress },
      });

      await this.auditProducer.connect();
      await this.auditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'LOGIN_SUCCESS',
        ipAddress: event.ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Login success event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle login success event', { error: error.message, eventId: event.eventId });
    } finally {
      await Promise.all([
        this.notificationProducer.disconnect().catch((err) => LoggerUtil.error('Notification producer disconnect failed', { error: err.message })),
        this.auditProducer.disconnect().catch((err) => LoggerUtil.error('Audit producer disconnect failed', { error: err.message })),
      ]);
    }
  }

  async handleLoginFailed(event) {
    try {
      await this.auditProducer.connect();
      await this.auditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'LOGIN_FAILED',
        ipAddress: event.ipAddress,
        status: 'FAILED',
        severity: 'HIGH',
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Login failed event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle login failed event', { error: error.message, eventId: event.eventId });
    } finally {
      await this.auditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Audit producer disconnect failed', { error: err.message })
      );
    }
  }

  async handleLogoutSuccess(event) {
    try {
      await this.auditProducer.connect();
      await this.auditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'LOGOUT_SUCCESS',
        ipAddress: event.ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Logout success event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle logout success event', { error: error.message, eventId: event.eventId });
    } finally {
      await this.auditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Audit producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new AuthHandler();
 
