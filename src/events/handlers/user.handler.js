 
/**
 * user.handler.js
 * Professional-level event handler for user events in auth-service-phase3-kafka
 * Processes user events and triggers actions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import UserEmitter from '../emitters/user.emitter.js';
import NotificationProducer from '../../kafka/producers/notification.producer.js';
import AnalyticsProducer from '../../kafka/producers/analytics.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class UserHandler {
  constructor() {
    this.notificationProducer = NotificationProducer;
    this.analyticsProducer = AnalyticsProducer;
    this.bindHandlers();
  }

  bindHandlers() {
    UserEmitter.on(EVENT_TYPES.USER.PROFILE_UPDATED, this.handleProfileUpdated.bind(this));
    UserEmitter.on(EVENT_TYPES.USER.REGISTRATION_SUCCESS, this.handleRegistrationSuccess.bind(this));
    UserEmitter.on(EVENT_TYPES.USER.ACCOUNT_DELETED, this.handleAccountDeleted.bind(this));
    LoggerUtil.info('User event handlers bound');
  }

  async handleProfileUpdated(event) {
    try {
      await this.notificationProducer.connect();
      await this.notificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId: event.userId,
        channels: ['email'],
        template: 'profile-updated',
        data: { timestamp: event.timestamp, ipAddress: event.ipAddress },
      });

      await this.analyticsProducer.connect();
      await this.analyticsProducer.sendAnalyticsEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'PROFILE_UPDATED',
        ipAddress: event.ipAddress,
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Profile updated event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle profile updated event', { error: error.message, eventId: event.eventId });
    } finally {
      await Promise.all([
        this.notificationProducer.disconnect().catch((err) => LoggerUtil.error('Notification producer disconnect failed', { error: err.message })),
        this.analyticsProducer.disconnect().catch((err) => LoggerUtil.error('Analytics producer disconnect failed', { error: err.message })),
      ]);
    }
  }

  async handleRegistrationSuccess(event) {
    try {
      await this.notificationProducer.connect();
      await this.notificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId: event.userId,
        channels: ['email', 'sms'],
        template: 'welcome',
        data: { timestamp: event.timestamp, ipAddress: event.ipAddress },
      });

      await this.analyticsProducer.connect();
      await this.analyticsProducer.sendAnalyticsEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'REGISTRATION_SUCCESS',
        ipAddress: event.ipAddress,
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Registration success event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle registration success event', { error: error.message, eventId: event.eventId });
    } finally {
      await Promise.all([
        this.notificationProducer.disconnect().catch((err) => LoggerUtil.error('Notification producer disconnect failed', { error: err.message })),
        this.analyticsProducer.disconnect().catch((err) => LoggerUtil.error('Analytics producer disconnect failed', { error: err.message })),
      ]);
    }
  }

  async handleAccountDeleted(event) {
    try {
      await this.analyticsProducer.connect();
      await this.analyticsProducer.sendAnalyticsEvent({
        eventId: uuidv4(),
        userId: event.userId,
        action: 'ACCOUNT_DELETED',
        ipAddress: event.ipAddress,
        timestamp: event.timestamp,
        metadata: event.metadata,
      });

      LoggerUtil.info('Account deleted event handled', { eventId: event.eventId });
    } catch (error) {
      LoggerUtil.error('Failed to handle account deleted event', { error: error.message, eventId: event.eventId });
    } finally {
      await this.analyticsProducer.disconnect().catch((err) =>
        LoggerUtil.error('Analytics producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new UserHandler();
 
