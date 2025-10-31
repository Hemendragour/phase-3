 
/**
 * database.config.js
 * Professional-level MongoDB configuration for auth-service-phase3-kafka
 * Configures sharded MongoDB with replica sets
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  uri: process.env.MONGO_URI || 'mongodb://localhost:27017/auth_service',
  options: {
    maxPoolSize: 100,
    minPoolSize: 10,
    maxIdleTimeMS: 30000,
    serverSelectionTimeoutMS: 5000,
    heartbeatFrequencyMS: 10000,
    useNewUrlParser: true,
    useUnifiedTopology: true,
    retryWrites: true,
    w: 'majority',
  },
  sharding: {
    enabled: process.env.MONGO_SHARDING_ENABLED === 'true',
    shardKey: { userId: 'hashed' },
    numShards: 10,
    chunkSize: 64, // MB
  },
  collections: {
    users: { name: 'users', shard: true },
    sessions: { name: 'sessions', shard: true },
    notifications: { name: 'notifications', shard: true },
    auditLogs: { name: 'audit_logs', shard: true },
    loginAttempts: { name: 'login_attempts', shard: true },
    devices: { name: 'devices', shard: true },
    oauthClients: { name: 'oauth_clients', shard: false },
  },
};
 











import mongoose from 'mongoose';
import { v4 as uuidv4, validate as uuidValidate } from 'uuid';
import logger from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { SearchEventService } from '../services/search.services.js';
import { generateSecureId } from '../utils/security.js';
import { cacheHits } from '../utils/metrics.js';
import { config } from '../config/index.js';
import { createHash } from 'crypto';
import { performance } from 'perf_hooks';

// TTL configurations with safe fallbacks
const TTL_CONFIG = {
  USER_INTERACTION: parseInt(config?.ttl?.userInteraction, 10) || 2 * 365 * 24 * 60 * 60, // 2 years
  ANONYMOUS_SESSION: parseInt(config?.ttl?.anonymousSession, 10) || 7 * 24 * 60 * 60, // 7 days
  SECURITY_EVENT: parseInt(config?.ttl?.securityEvent, 10) || 90 * 24 * 60 * 60, // 90 days
  CACHE_HOT: 60, // 1 minute
  CACHE_WARM: 600, // 10 minutes
  CACHE_COLD: 3600, // 1 hour
};

// Rate limiting configuration
const RATE_LIMITS = {
  MAX_ACTIVITIES_PER_HOUR: 200,
  MAX_ACTIVITIES_PER_DAY: 2000,
  MAX_LOGIN_ATTEMPTS_PER_HOUR: 10,
  MAX_SEARCH_PER_HOUR: 50,
  MAX_APPLY_PER_DAY: 30,
};

// Validation helpers
const validUUIDValidator = {
  validator: (v) => !v || uuidValidate(v),
  message: 'Invalid UUID format',
};

const maskIPAddress = (ip) => {
  if (!ip) return null;
  try {
    return createHash('sha256').update(ip).digest('hex').slice(0, 16);
  } catch (error) {
    logger.error('IP masking error:', error);
    return null;
  }
};

// Schema definition
const userInteractionSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      validate: validUUIDValidator,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
      index: true,
    },
    activities: {
      type: [{
        activityId: {
          type: String,
          default: uuidv4,
          validate: validUUIDValidator,
        },
        action: {
          type: String,
          required: true,
          enum: [
            'search', 'view_job', 'apply_job', 'save_job', 'unsave_job', 'update_profile',
            'login', 'logout', 'register', 'share_job', 'filter_search', 'bookmark_company',
            'view_company', 'other', 'COMPANY_PAGE_VIEW', 'EMPLOYEE_REVIEW_SUBMITTED',
            'CULTURE_INFO_VIEW', 'MATCH_CALCULATION', 'INVITATION_SENT', 'IN_APP_MESSAGE_SENT',
            'INTERVIEW_SCHEDULED', 'RECRUITER_CONTACT_INITIATED', 'INTERVIEW_CONFIRMED',
            'NOTIFICATION_SENT', 'NOTIFICATION_CLICKED', 'PRIVACY_UPDATED', 'SECURITY_EVENT',
            'PASSWORD_RESET', 'EMAIL_VERIFIED', 'PROFILE_COMPLETED', 'RESUME_UPLOADED',
          ],
          default: 'other',
          index: true,
        },
        entityType: {
          type: String,
          enum: [
            'job', 'company', 'search', 'review', 'invitation', 'message', 'interview', 
            'contact', 'confirmation', 'notification', 'privacy', 'security', 'profile', 
            'resume', 'application', 'other'
          ],
          index: true,
        },
        details: {
          searchQuery: { type: String, maxlength: 500, trim: true },
          searchFilters: {
            location: { type: String, maxlength: 100, trim: true },
            jobType: { 
              type: String, 
              enum: ['full-time', 'part-time', 'contract', 'internship', 'remote', 'hybrid'] 
            },
            experience: { 
              type: String, 
              enum: ['entry', 'junior', 'mid', 'senior', 'lead', 'executive'] 
            },
            salary: { 
              min: { type: Number, min: 0 }, 
              max: { type: Number, min: 0 },
              currency: { type: String, default: 'USD', maxlength: 3 }
            },
            skills: [{ type: String, maxlength: 50 }],
            industry: { type: String, maxlength: 100 },
          },
          jobTitle: { type: String, maxlength: 200, trim: true },
          companyName: { type: String, maxlength: 100, trim: true },
          applicationStatus: { 
            type: String, 
            enum: ['draft', 'submitted', 'in_review', 'interviewed', 'rejected', 'accepted', 'withdrawn'] 
          },
          sessionId: { type: String, maxlength: 36, trim: true },
          ipAddress: { type: String, maxlength: 64, set: maskIPAddress },
          userAgent: { type: String, maxlength: 500, trim: true },
          pageLoadTime: { type: Number, min: 0, max: 60000 }, // Max 60 seconds
          timeSpent: { type: Number, min: 0, max: 86400 }, // Max 24 hours in seconds
          requestId: { type: String, maxlength: 36, trim: true },
          reviewId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Review', 
            index: { sparse: true } 
          },
          rating: { type: Number, min: 0, max: 5 },
          matchScore: { type: Number, min: 0, max: 100 },
          companySimilarityScore: { type: Number, min: 0, max: 100 },
          invitationId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Invitation', 
            index: { sparse: true } 
          },
          deliveryChannels: { 
            type: [{ type: String, enum: ['email', 'sms', 'push', 'in_app'] }], 
            default: [] 
          },
          conversationId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Conversation', 
            index: { sparse: true } 
          },
          recruiterId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Recruiter', 
            index: { sparse: true } 
          },
          messageId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Message', 
            index: { sparse: true } 
          },
          scheduleId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Schedule', 
            index: { sparse: true } 
          },
          interviewType: { 
            type: String, 
            enum: ['phone', 'video', 'in-person', 'technical', 'behavioral', 'panel', 'other'] 
          },
          contactId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Contact', 
            index: { sparse: true } 
          },
          confirmationId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Confirmation', 
            index: { sparse: true } 
          },
          notificationId: { type: String, validate: validUUIDValidator },
          securityEventType: { 
            type: String, 
            enum: ['login', 'logout', 'password_change', '2fa_enable', '2fa_disable', 'account_lock', 'account_unlock', 'suspicious_activity'] 
          },
          type: { type: String, maxlength: 50, trim: true },
          errorCode: { type: String, maxlength: 50 },
          errorMessage: { type: String, maxlength: 500 },
          metadata: { type: mongoose.Schema.Types.Mixed },
        },
        jobId: { type: String, validate: validUUIDValidator, ref: 'Job', index: true },
        searchId: { type: String, validate: validUUIDValidator, ref: 'Search' },
        companyId: { type: String, validate: validUUIDValidator, ref: 'Company', index: true },
        location: {
          country: { type: String, maxlength: 2, uppercase: true },
          region: { type: String, maxlength: 100, trim: true },
          city: { type: String, maxlength: 100, trim: true },
          timezone: { type: String, maxlength: 50, trim: true },
          coordinates: {
            latitude: { type: Number, min: -90, max: 90 },
            longitude: { type: Number, min: -180, max: 180 },
          },
        },
        platform: {
          device: { type: String, enum: ['desktop', 'mobile', 'tablet', 'other'], default: 'desktop' },
          os: { type: String, maxlength: 50, trim: true },
          browser: { type: String, maxlength: 50, trim: true },
          version: { type: String, maxlength: 20, trim: true },
          appVersion: { type: String, maxlength: 20, trim: true },
        },
        referrer: {
          source: { type: String, maxlength: 100, trim: true },
          medium: { type: String, maxlength: 50, trim: true },
          campaign: { type: String, maxlength: 100, trim: true },
          term: { type: String, maxlength: 100, trim: true },
        },
        createdAt: { type: Date, default: Date.now, index: true },
        expiresAt: { 
          type: Date, 
          default: () => new Date(Date.now() + TTL_CONFIG.USER_INTERACTION * 1000),
          index: true,
        },
      }],
      validate: {
        validator: function (v) { 
          return v.length <= 1000; 
        },
        message: 'Activities array exceeds maximum size of 1000'
      },
    },
    searchBehavior: {
      preferredFilters: [{ type: String, maxlength: 50 }],
      commonKeywords: [{ 
        keyword: { type: String, maxlength: 50 }, 
        count: { type: Number, default: 1 },
        lastUsed: Date,
        _id: false 
      }],
      searchPatterns: [{ 
        timeOfDay: { type: Number, min: 0, max: 23 }, 
        frequency: { type: Number, default: 0, min: 0 },
        dayOfWeek: { type: Number, min: 0, max: 6 },
        _id: false 
      }],
      lastSearchDate: Date,
      totalSearches: { type: Number, default: 0, min: 0 },
      avgSearchesPerDay: { type: Number, default: 0, min: 0 },
    },
    jobInteractions: {
      viewedJobs: [{ 
        jobId: { type: String, validate: validUUIDValidator }, 
        viewedAt: { type: Date, default: Date.now }, 
        timeSpent: { type: Number, min: 0 }, 
        source: { type: String, enum: ['search', 'trending', 'network', 'alumni', 'recommendation', 'email'] },
        viewCount: { type: Number, default: 1, min: 1 },
        _id: false 
      }],
      savedJobs: [{ 
        jobId: { type: String, validate: validUUIDValidator }, 
        savedAt: { type: Date, default: Date.now }, 
        tags: [{ type: String, maxlength: 50 }],
        notes: { type: String, maxlength: 500 },
        priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
        _id: false 
      }],
      appliedJobs: [{ 
        jobId: { type: String, validate: validUUIDValidator }, 
        appliedAt: { type: Date, default: Date.now }, 
        applicationMethod: { type: String, enum: ['quick', 'custom', 'external', 'referral'] },
        status: { 
          type: String, 
          enum: ['submitted', 'in_review', 'interviewed', 'rejected', 'accepted', 'withdrawn'],
          default: 'submitted'
        },
        statusUpdatedAt: Date,
        _id: false 
      }],
      totalViews: { type: Number, default: 0, min: 0 },
      totalSaved: { type: Number, default: 0, min: 0 },
      totalApplied: { type: Number, default: 0, min: 0 },
    },
    connections: {
      type: [{
        connectionId: { type: String, default: generateSecureId, validate: validUUIDValidator },
        connectionType: { 
          type: String, 
          enum: ['friend', 'colleague', 'referral', 'recruiter', 'mentor', 'other'], 
          required: true 
        },
        name: { type: String, maxlength: 100, required: true, trim: true },
        email: { type: String, maxlength: 100, lowercase: true, trim: true },
        phone: { type: String, maxlength: 20, trim: true },
        company: { type: String, maxlength: 100, trim: true },
        companyId: { type: String, validate: validUUIDValidator },
        position: { type: String, maxlength: 100, trim: true },
        linkedInUrl: { type: String, maxlength: 200, trim: true },
        canRefer: { type: Boolean, default: false },
        hasReferred: { type: Boolean, default: false },
        referralCount: { type: Number, default: 0, min: 0 },
        isActive: { type: Boolean, default: true },
        connectedAt: { type: Date, default: Date.now },
        lastContactedAt: Date,
        notes: { type: String, maxlength: 500 },
      }],
      validate: {
        validator: function (v) { 
          return v.length <= 500; 
        },
        message: 'Connections array exceeds maximum size of 500'
      },
    },
    notificationSettings: {
      smartTiming: {
        enabled: { type: Boolean, default: true },
        timezone: { type: String, default: 'UTC', maxlength: 50 },
        preferredTimes: {
          morning: { 
            enabled: { type: Boolean, default: true }, 
            startTime: { type: String, default: '09:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, 
            endTime: { type: String, default: '11:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ } 
          },
          afternoon: { 
            enabled: { type: Boolean, default: true }, 
            startTime: { type: String, default: '13:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, 
            endTime: { type: String, default: '15:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ } 
          },
          evening: { 
            enabled: { type: Boolean, default: false }, 
            startTime: { type: String, default: '18:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, 
            endTime: { type: String, default: '20:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ } 
          },
        },
        weekdayPreferences: [{ 
          type: String, 
          enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] 
        }],
        smartOptimization: { type: Boolean, default: true },
        engagementPattern: {
          bestHour: { type: Number, min: 0, max: 23 },
          bestDay: { 
            type: String, 
            enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] 
          },
          avgResponseTime: { type: Number, min: 0 }, // in minutes
          engagementScore: { type: Number, min: 0, max: 100 },
          lastAnalyzed: Date,
        },
        maxNotificationsPerHour: { type: Number, default: 3, min: 1, max: 10 },
      },
      doNotDisturb: {
        enabled: { type: Boolean, default: false },
        schedules: [{ 
          name: { type: String, maxlength: 50 },
          days: [{ 
            type: String, 
            enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] 
          }], 
          startTime: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, 
          endTime: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, 
          enabled: { type: Boolean, default: true },
          priority: { type: Number, default: 0 },
        }],
        allowEmergencyNotifications: { type: Boolean, default: false },
        emergencyKeywords: [{ type: String, maxlength: 50 }],
        vipBypass: { type: Boolean, default: false },
        currentStatus: { 
          isActive: { type: Boolean, default: false }, 
          activeUntil: Date, 
          reason: { type: String, maxlength: 200 } 
        },
      },
      vipCompanies: [{
        companyId: { type: String, validate: validUUIDValidator, required: true },
        companyName: { type: String, maxlength: 100, trim: true },
        alertTypes: [{ 
          type: String, 
          enum: ['new_jobs', 'company_news', 'hiring_events', 'salary_updates', 'culture_updates', 'all'] 
        }],
        priority: { type: String, enum: ['high', 'medium', 'low'], default: 'high' },
        instantNotifications: { type: Boolean, default: true },
        jobRoleFilters: [{ type: String, maxlength: 100 }],
        locationFilters: [{ type: String, maxlength: 100 }],
        salaryRange: {
          min: { type: Number, min: 0 },
          max: { type: Number, min: 0 },
        },
        addedAt: { type: Date, default: Date.now },
        lastAlertSent: Date,
        alertCount: { type: Number, default: 0, min: 0 },
        isActive: { type: Boolean, default: true },
      }],
      alertFrequency: {
        globalFrequency: { 
          type: String, 
          enum: ['instant', 'hourly', 'daily', 'weekly', 'monthly', 'disabled'], 
          default: 'daily' 
        },
        categoryFrequencies: {
          newJobs: { 
            type: String, 
            enum: ['instant', 'hourly', 'daily', 'weekly', 'disabled'], 
            default: 'daily' 
          },
          jobRecommendations: { 
            type: String, 
            enum: ['daily', 'weekly', 'monthly', 'disabled'], 
            default: 'weekly' 
          },
          applicationUpdates: { 
            type: String, 
            enum: ['instant', 'daily', 'weekly', 'disabled'], 
            default: 'instant' 
          },
          companyUpdates: { 
            type: String, 
            enum: ['daily', 'weekly', 'monthly', 'disabled'], 
            default: 'weekly' 
          },
          networkActivity: { 
            type: String, 
            enum: ['daily', 'weekly', 'disabled'], 
            default: 'weekly' 
          },
          marketInsights: { 
            type: String, 
            enum: ['weekly', 'monthly', 'disabled'], 
            default: 'monthly' 
          },
          learningOpportunities: { 
            type: String, 
            enum: ['weekly', 'monthly', 'disabled'], 
            default: 'monthly' 
          },
        },
        quietHours: {
          enabled: { type: Boolean, default: true },
          startTime: { type: String, default: '22:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ },
          endTime: { type: String, default: '08:00', match: /^([01]\d|2[0-3]):([0-5]\d)$/ },
        },
        weekendDelivery: { type: Boolean, default: false },
        maxAlertsPerDay: { type: Number, default: 10, min: 1, max: 50 },
        lastAlertSent: Date,
      },
      deadlineReminders: {
        type: [{
          reminderId: { type: String, default: uuidv4, validate: validUUIDValidator },
          jobId: { type: String, validate: validUUIDValidator, required: true },
          jobTitle: { type: String, maxlength: 200, trim: true },
          companyName: { type: String, maxlength: 100, trim: true },
          applicationDeadline: { type: Date, required: true },
          reminderSettings: {
            firstReminder: { type: Number, enum: [1, 2, 3, 7, 14, 30], default: 7 }, // days before
            secondReminder: { type: Number, enum: [1, 2, 3], default: 2 }, // days before
            finalReminder: { type: Number, enum: [1, 6, 12, 24], default: 24 }, // hours before
            customMessage: { type: String, maxlength: 500 },
          },
          priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
          notificationChannels: [{ type: String, enum: ['push', 'email', 'sms', 'in_app'] }],
          status: { 
            type: String, 
            enum: ['active', 'completed', 'expired', 'cancelled', 'snoozed'], 
            default: 'active',
            index: true,
          },
          remindersSent: [{ 
            sentAt: Date, 
            type: { type: String, enum: ['first', 'second', 'final', 'custom'] }, 
            channel: { type: String, enum: ['push', 'email', 'sms', 'in_app'] }, 
            success: Boolean,
            errorMessage: String,
          }],
          snoozedUntil: Date,
          createdAt: { type: Date, default: Date.now },
          updatedAt: { type: Date, default: Date.now },
        }],
        validate: {
          validator: function (v) { 
            return v.length <= 100; 
          },
          message: 'Deadline reminders array exceeds maximum size of 100'
        },
      },
      notificationHistory: [{
        notificationId: { type: String, validate: validUUIDValidator },
        type: { type: String, maxlength: 50 },
        channel: { type: String, enum: ['push', 'email', 'sms', 'in_app'] },
        sentAt: Date,
        opened: { type: Boolean, default: false },
        openedAt: Date,
        clicked: { type: Boolean, default: false },
        clickedAt: Date,
      }],
    },
    privacySecurity: {
      profileVisibility: {
        profileVisibility: { 
          type: String, 
          enum: ['public', 'private', 'network_only', 'recruiters_only'], 
          default: 'public' 
        },
        searchableByRecruiters: { type: Boolean, default: true },
        showInCompanySearch: { type: Boolean, default: true },
        allowDirectMessages: { type: Boolean, default: true },
        showActivityStatus: { type: Boolean, default: false },
        showLastActive: { type: Boolean, default: false },
        hideFromCurrentEmployer: { type: Boolean, default: false },
        currentEmployerDomains: [{ type: String, lowercase: true, trim: true }],
        blockedCompanies: [{ type: String, validate: validUUIDValidator }],
        blockedUsers: [{ type: String, validate: validUUIDValidator }],
        visibleFields: {
          email: { type: Boolean, default: false },
          phone: { type: Boolean, default: false },
          currentSalary: { type: Boolean, default: false },
          expectedSalary: { type: Boolean, default: false },
          workHistory: { type: Boolean, default: true },
          education: { type: Boolean, default: true },
          skills: { type: Boolean, default: true },
          certifications: { type: Boolean, default: true },
          portfolio: { type: Boolean, default: true },
          recommendations: { type: Boolean, default: true },
          socialLinks: { type: Boolean, default: true },
        },
        lastUpdated: Date,
      },
      anonymousBrowsing: {
        enabled: { type: Boolean, default: false },
        currentSession: {
          sessionId: { type: String, validate: validUUIDValidator },
          startTime: Date,
          expiresAt: { 
            type: Date, 
            default: () => new Date(Date.now() + TTL_CONFIG.ANONYMOUS_SESSION * 1000),
            index: true,
          },
          isActive: { type: Boolean, default: false },
          lastActivity: Date,
        },
        sessionDuration: { type: Number, default: 60, min: 15, max: 480 }, // minutes
        trackingPreferences: {
          saveSearchHistory: { type: Boolean, default: false },
          saveViewHistory: { type: Boolean, default: false },
          allowAnalytics: { type: Boolean, default: false },
          allowCookies: { type: Boolean, default: false },
        },
        autoExpire: { type: Boolean, default: true },
        sessionsHistory: [{
          sessionId: { type: String, validate: validUUIDValidator },
          startTime: Date,
          endTime: Date,
          duration: { type: Number, min: 0 }, // minutes
          activitiesCount: { type: Number, default: 0, min: 0 },
        }],
        totalAnonymousSessions: { type: Number, default: 0, min: 0 },
      },
      emailPreferences: {
        emailAddress: { type: String, lowercase: true, trim: true },
        globalEmailEnabled: { type: Boolean, default: true },
        subscriptions: {
          jobAlerts: { type: Boolean, default: true },
          applicationUpdates: { type: Boolean, default: true },
          companyNews: { type: Boolean, default: true },
          weeklyDigest: { type: Boolean, default: true },
          monthlyReport: { type: Boolean, default: true },
          marketingEmails: { type: Boolean, default: false },
          partnerOffers: { type: Boolean, default: false },
          surveyInvitations: { type: Boolean, default: false },
          productUpdates: { type: Boolean, default: true },
          securityAlerts: { type: Boolean, default: true },
          newsletterUpdates: { type: Boolean, default: false },
        },
        emailFormat: { type: String, enum: ['html', 'text', 'both'], default: 'html' },
        frequency: {
          immediate: [{ type: String, maxlength: 50 }],
          daily: [{ type: String, maxlength: 50 }],
          weekly: [{ type: String, maxlength: 50 }],
          monthly: [{ type: String, maxlength: 50 }],
        },
        unsubscribeTokens: [{ 
          token: { type: String, maxlength: 100 }, 
          category: { type: String, maxlength: 50 }, 
          createdAt: { type: Date, default: Date.now }, 
          expiresAt: Date 
        }],
        bounceHistory: [{ 
          timestamp: Date, 
          reason: { type: String, maxlength: 200 }, 
          type: { type: String, enum: ['hard', 'soft', 'complaint'] } 
        }],
        lastEmailSent: Date,
        emailVerified: { type: Boolean, default: false },
        emailVerifiedAt: Date,
        totalEmailsSent: { type: Number, default: 0, min: 0 },
        totalEmailsOpened: { type: Number, default: 0, min: 0 },
      },
      accountSecurity: {
        passwordLastChanged: Date,
        passwordHistory: [{ 
          hash: { type: String, select: false }, 
          changedAt: Date 
        }],
        twoFactorAuth: {
          enabled: { type: Boolean, default: false },
          method: { type: String, enum: ['sms', 'email', 'authenticator', 'hardware_key'] },
          phoneNumber: { type: String, maxlength: 20 },
          secret: { type: String, select: false },
          backupCodes: [{ 
            code: { type: String, select: false }, 
            used: { type: Boolean, default: false }, 
            usedAt: Date 
          }],
          enabledAt: Date,
          lastUsed: Date,
          failedAttempts: { type: Number, default: 0, min: 0 },
        },
        loginNotifications: { type: Boolean, default: true },
        sessionTimeout: { type: Number, default: 480, min: 15, max: 1440 }, // minutes
        allowMultipleSessions: { type: Boolean, default: true },
        maxConcurrentSessions: { type: Number, default: 5, min: 1, max: 10 },
        ipWhitelist: [{ type: String, maxlength: 45 }],
        deviceTrust: { type: Boolean, default: true },
        trustedDevices: [{
          deviceId: { type: String, validate: validUUIDValidator, required: true },
          deviceName: { type: String, maxlength: 100 },
          platform: { type: String, maxlength: 50 },
          browser: { type: String, maxlength: 50 },
          ipAddress   : { type: String, maxlength: 64, set: maskIPAddress },
          location: { type: String, maxlength: 100 },
          trustGrantedAt: { type: Date, default: Date.now },
          lastUsed: Date,
          isActive: { type: Boolean, default: true },
          trustLevel: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
          expiresAt: Date,
        }],
        securityEvents: [{
          eventId: { type: String, default: uuidv4, validate: validUUIDValidator },
          eventType: { 
            type: String, 
            enum: [
              'login', 'logout', 'login_failed', 'password_change', 'password_reset_requested',
              'password_reset_completed', '2fa_enable', '2fa_disable', 'account_lock', 
              'account_unlock', 'suspicious_activity', 'device_trusted', 'device_removed',
              'email_changed', 'phone_changed', 'security_question_updated'
            ],
            required: true,
          },
          timestamp: { type: Date, default: Date.now, index: true },
          ipAddress: { type: String, maxlength: 64, set: maskIPAddress },
          userAgent: { type: String, maxlength: 500 },
          location: { type: String, maxlength: 100 },
          success: { type: Boolean, default: true },
          failureReason: { type: String, maxlength: 200 },
          details: mongoose.Schema.Types.Mixed,
          riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low' },
          resolved: { type: Boolean, default: false },
          resolvedAt: Date,
          expiresAt: { 
            type: Date, 
            default: () => new Date(Date.now() + TTL_CONFIG.SECURITY_EVENT * 1000),
            index: true,
          },
        }],
        accountLocks: [{
          lockId: { type: String, default: uuidv4, validate: validUUIDValidator },
          reason: { type: String, maxlength: 500, required: true },
          lockedAt: { type: Date, default: Date.now },
          lockDuration: { type: Number, min: 0 }, // minutes
          unlockAt: Date,
          isActive: { type: Boolean, default: true },
          lockedBy: { type: String, enum: ['system', 'admin', 'user'], default: 'system' },
          unlockedAt: Date,
          unlockedBy: { type: String, enum: ['system', 'admin', 'user'] },
        }],
        loginAttempts: {
          failedCount: { type: Number, default: 0, min: 0 },
          lastFailedAt: Date,
          lastSuccessAt: Date,
          totalLogins: { type: Number, default: 0, min: 0 },
        },
        suspiciousActivityFlags: [{
          flagId: { type: String, default: uuidv4, validate: validUUIDValidator },
          flagType: { 
            type: String, 
            enum: ['multiple_failed_logins', 'unusual_location', 'rapid_actions', 'multiple_ips', 'bot_detection', 'other'] 
          },
          description: { type: String, maxlength: 500 },
          severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
          detectedAt: { type: Date, default: Date.now },
          resolved: { type: Boolean, default: false },
          resolvedAt: Date,
          resolvedBy: String,
          resolutionNotes: { type: String, maxlength: 1000 },
        }],
        lastSecurityAudit: Date,
        securityScore: { type: Number, min: 0, max: 100, default: 50 },
      },
    },
    preferences: {
      language: { type: String, default: 'en', maxlength: 5 },
      currency: { type: String, default: 'USD', maxlength: 3 },
      dateFormat: { type: String, enum: ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'], default: 'MM/DD/YYYY' },
      timeFormat: { type: String, enum: ['12h', '24h'], default: '12h' },
      theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'light' },
      accessibility: {
        screenReader: { type: Boolean, default: false },
        highContrast: { type: Boolean, default: false },
        largeText: { type: Boolean, default: false },
        reducedMotion: { type: Boolean, default: false },
      },
    },
    engagementScore: { type: Number, default: 0, min: 0, max: 1000, index: true },
    engagementMetrics: {
      lastCalculated: Date,
      weeklyScore: { type: Number, default: 0, min: 0, max: 1000 },
      monthlyScore: { type: Number, default: 0, min: 0, max: 1000 },
      trend: { type: String, enum: ['increasing', 'stable', 'decreasing'], default: 'stable' },
    },
    activitySummary: {
      last7Days: {
        totalActivities: { type: Number, default: 0, min: 0 },
        searches: { type: Number, default: 0, min: 0 },
        jobViews: { type: Number, default: 0, min: 0 },
        applications: { type: Number, default: 0, min: 0 },
        saves: { type: Number, default: 0, min: 0 },
      },
      last30Days: {
        totalActivities: { type: Number, default: 0, min: 0 },
        searches: { type: Number, default: 0, min: 0 },
        jobViews: { type: Number, default: 0, min: 0 },
        applications: { type: Number, default: 0, min: 0 },
        saves: { type: Number, default: 0, min: 0 },
      },
      allTime: {
        totalActivities: { type: Number, default: 0, min: 0 },
        searches: { type: Number, default: 0, min: 0 },
        jobViews: { type: Number, default: 0, min: 0 },
        applications: { type: Number, default: 0, min: 0 },
        saves: { type: Number, default: 0, min: 0 },
      },
      lastUpdated: Date,
    },
    lastActiveAt: { type: Date, default: Date.now, index: true },
    createdAtMonth: {
      type: String,
      default: () => {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      },
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: Date,
    deletionReason: { type: String, maxlength: 500 },
  },
  {
    collection: 'user_interactions',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    versionKey: false,
    minimize: false,
    strict: true,
    collation: { locale: 'en', strength: 1 },
    shardKey: { userId: 1 },
    autoIndex: process.env.NODE_ENV !== 'production',
  }
);

// ==================== INDEXES ====================

// Core indexes
userInteractionSchema.index({ userId: 1, isActive: 1, isDeleted: 1 });
userInteractionSchema.index({ userId: 1, 'activities.createdAt': -1 });
userInteractionSchema.index({ userId: 1, lastActiveAt: -1 });

// Activity indexes
userInteractionSchema.index({ 
  'activities.action': 1, 
  'activities.entityType': 1, 
  'activities.createdAt': -1 
});
userInteractionSchema.index({ 'activities.jobId': 1, 'activities.action': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.companyId': 1, 'activities.action': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.activityId': 1 }, { sparse: true });

// Date and analytics indexes
userInteractionSchema.index({ createdAtMonth: 1, 'activities.action': 1 });
userInteractionSchema.index({ engagementScore: -1, isActive: 1 });

// Location and platform indexes
userInteractionSchema.index({ 'activities.location.country': 1, 'activities.action': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.platform.device': 1, 'activities.action': 1 });

// Connection indexes
userInteractionSchema.index({ 'connections.companyId': 1 }, { sparse: true });
userInteractionSchema.index({ 'connections.connectionId': 1 }, { sparse: true });

// Notification indexes
userInteractionSchema.index({ 'notificationSettings.vipCompanies.companyId': 1 }, { sparse: true });
userInteractionSchema.index({ 
  'notificationSettings.deadlineReminders.applicationDeadline': 1,
  'notificationSettings.deadlineReminders.status': 1 
});
userInteractionSchema.index({ 'notificationSettings.deadlineReminders.reminderId': 1 }, { sparse: true });

// Privacy and security indexes
userInteractionSchema.index({ 'privacySecurity.anonymousBrowsing.currentSession.sessionId': 1 }, { sparse: true });
userInteractionSchema.index({ 'privacySecurity.accountSecurity.securityEvents.timestamp': -1 });
userInteractionSchema.index({ 'privacySecurity.accountSecurity.trustedDevices.deviceId': 1 }, { sparse: true });
userInteractionSchema.index({ 'privacySecurity.accountSecurity.securityEvents.eventId': 1 }, { sparse: true });

// Reference indexes
userInteractionSchema.index({ 'activities.details.reviewId': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.details.invitationId': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.details.scheduleId': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.details.conversationId': 1 }, { sparse: true });
userInteractionSchema.index({ 'activities.details.recruiterId': 1 }, { sparse: true });

// Text search index
userInteractionSchema.index(
  { 
    'activities.details.searchQuery': 'text', 
    'activities.details.jobTitle': 'text', 
    'activities.details.companyName': 'text' 
  }, 
  { 
    name: 'interaction_text_index',
    weights: {
      'activities.details.searchQuery': 10,
      'activities.details.jobTitle': 5,
      'activities.details.companyName': 3,
    }
  }
);

// Partial indexes for active users
userInteractionSchema.index(
  { userId: 1, isActive: 1 }, 
  { partialFilterExpression: { isActive: true, isDeleted: false } }
);

// TTL indexes for automatic cleanup
userInteractionSchema.index({ 'activities.expiresAt': 1 }, { expireAfterSeconds: 0 });
userInteractionSchema.index(
  { 'privacySecurity.anonymousBrowsing.currentSession.expiresAt': 1 }, 
  { expireAfterSeconds: 0 }
);
userInteractionSchema.index(
  { 'privacySecurity.accountSecurity.securityEvents.expiresAt': 1 }, 
  { expireAfterSeconds: 0 }
);
userInteractionSchema.index(
  { deletedAt: 1 }, 
  { 
    expireAfterSeconds: 90 * 24 * 60 * 60, 
    partialFilterExpression: { isDeleted: true } 
  }
);

// ==================== PRE-SAVE MIDDLEWARE ====================

userInteractionSchema.pre('save', async function (next) {
  const startTime = performance.now();
  
  try {
    // Update timestamp
    this.updatedAt = new Date();
    
    // Set createdAtMonth if not exists
    if (!this.createdAtMonth) {
      const date = new Date();
      this.createdAtMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }
    
    // Handle anonymous users
    if (!this.userId) {
      this.isAnonymous = true;
    }
    
    // Validate and process activities
    if (this.isModified('activities')) {
      // Enforce array size limit
      if (this.activities && this.activities.length > 1000) {
        return next(new Error('Activities array exceeds maximum limit of 1000'));
      }
      
      // Validate each activity
      for (const activity of this.activities) {
        if (activity.action === 'search' && !activity.details?.searchQuery) {
          return next(new Error('Search action requires searchQuery in details'));
        }
        
        if (!activity.createdAt) {
          activity.createdAt = new Date();
        }
        
        if (!activity.activityId) {
          activity.activityId = uuidv4();
        }
        
        // Set default expiresAt if not present
        if (!activity.expiresAt) {
          activity.expiresAt = new Date(Date.now() + TTL_CONFIG.USER_INTERACTION * 1000);
        }
      }
      
      // Update activity summary
      this.updateActivitySummary();
    }
    
    // Enforce connections limit
    if (this.connections && this.connections.length > 500) {
      return next(new Error('Connections array exceeds maximum limit of 500'));
    }
    
    // Enforce deadline reminders limit
    if (this.notificationSettings?.deadlineReminders && 
        this.notificationSettings.deadlineReminders.length > 100) {
      return next(new Error('Deadline reminders array exceeds maximum limit of 100'));
    }
    
    // Calculate engagement score if activities changed
    if (this.isModified('activities')) {
      this.engagementScore = this.calculateEngagementScore();
    }
    
    // Update last active timestamp
    if (this.isModified('activities') || this.isModified('jobInteractions')) {
      this.lastActiveAt = new Date();
    }
    
    // Emit analytics event
    if (this.isNew || this.isModified('activities') || this.isModified('connections') || 
        this.isModified('notificationSettings') || this.isModified('privacySecurity')) {
      try {
        await SearchEventService.emit('analytics:interaction_updated', {
          userId: this.userId,
          timestamp: new Date(),
          isNew: this.isNew,
          changes: {
            activities: this.isModified('activities'),
            connections: this.isModified('connections'),
            notificationSettings: this.isModified('notificationSettings'),
            privacySecurity: this.isModified('privacySecurity'),
          },
          actions: this.activities.slice(-10).map(a => a.action),
          connectionIds: this.connections.map(c => c.connectionId),
          engagementScore: this.engagementScore,
        });
      } catch (eventError) {
        logger.warn('SearchEventService failed, continuing save:', { 
          userId: this.userId, 
          error: eventError.message 
        });
      }
      
      // Invalidate cache
      await CacheManager.invalidateUserCache(this.userId);
    }
    
    logger.debug('Pre-save middleware completed', { 
      userId: this.userId, 
      duration: performance.now() - startTime 
    });
    
    next();
  } catch (error) {
    logger.error('UserInteraction pre-save error:', { 
      userId: this.userId, 
      error: error.message, 
      stack: error.stack 
    });
    next(error);
  }
});

// ==================== POST-SAVE MIDDLEWARE ====================

userInteractionSchema.post('save', async function (doc) {
  try {
    await CacheManager.invalidateUserCache(doc.userId);
    logger.debug('Post-save cache invalidation completed', { userId: doc.userId });
  } catch (error) {
    logger.error('Post-save cache invalidation error:', { 
      userId: doc.userId, 
      error: error.message 
    });
  }
});

// ==================== PRE-UPDATE MIDDLEWARE ====================

userInteractionSchema.pre(['updateOne', 'findOneAndUpdate'], async function (next) {
  try {
    this.set({ updatedAt: new Date() });
    next();
  } catch (error) {
    logger.error('Pre-update error:', error);
    next(error);
  }
});

// ==================== POST-UPDATE MIDDLEWARE ====================

userInteractionSchema.post(['updateOne', 'findOneAndUpdate'], async function (doc) {
  try {
    if (doc && doc.userId) {
      await CacheManager.invalidateUserCache(doc.userId);
    }
  } catch (error) {
    logger.error('Post-update cache invalidation error:', error);
  }
});

// ==================== INSTANCE METHODS ====================

/**
 * Calculate engagement score based on user activities
 */
userInteractionSchema.methods.calculateEngagementScore = function () {
  const weights = {
    search: 1,
    view_job: 2,
    apply_job: 10,
    save_job: 5,
    share_job: 3,
    login: 1,
    update_profile: 5,
    view_company: 2,
    bookmark_company: 4,
    EMPLOYEE_REVIEW_SUBMITTED: 15,
    INTERVIEW_SCHEDULED: 20,
    NOTIFICATION_CLICKED: 1,
  };
  
  let score = 0;
  const recentActivities = this.activities.slice(-100); // Last 100 activities
  
  recentActivities.forEach(activity => {
    const weight = weights[activity.action] || 1;
    score += weight;
    
    // Bonus for recent activities (last 7 days)
    const daysSinceActivity = (Date.now() - new Date(activity.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceActivity <= 7) {
      score += weight * 0.5;
    }
  });
  
  // Bonus for connections
  score += this.connections.filter(c => c.isActive).length * 2;
  
  // Bonus for saved jobs
  score += this.jobInteractions.savedJobs.length * 3;
  
  // Cap at 1000
  return Math.min(Math.round(score), 1000);
};

/**
 * Update activity summary statistics
 */
userInteractionSchema.methods.updateActivitySummary = function () {
  const now = Date.now();
  const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);
  
  const activityCounters = {
    last7Days: { totalActivities: 0, searches: 0, jobViews: 0, applications: 0, saves: 0 },
    last30Days: { totalActivities: 0, searches: 0, jobViews: 0, applications: 0, saves: 0 },
    allTime: { totalActivities: 0, searches: 0, jobViews: 0, applications: 0, saves: 0 },
  };
  
  this.activities.forEach(activity => {
    const activityTime = new Date(activity.createdAt).getTime();
    
    // All time
    activityCounters.allTime.totalActivities++;
    if (activity.action === 'search') activityCounters.allTime.searches++;
    if (activity.action === 'view_job') activityCounters.allTime.jobViews++;
    if (activity.action === 'apply_job') activityCounters.allTime.applications++;
    if (activity.action === 'save_job') activityCounters.allTime.saves++;
    
    // Last 30 days
    if (activityTime >= thirtyDaysAgo) {
      activityCounters.last30Days.totalActivities++;
      if (activity.action === 'search') activityCounters.last30Days.searches++;
      if (activity.action === 'view_job') activityCounters.last30Days.jobViews++;
      if (activity.action === 'apply_job') activityCounters.last30Days.applications++;
      if (activity.action === 'save_job') activityCounters.last30Days.saves++;
    }
    
    // Last 7 days
    if (activityTime >= sevenDaysAgo) {
      activityCounters.last7Days.totalActivities++;
      if (activity.action === 'search') activityCounters.last7Days.searches++;
      if (activity.action === 'view_job') activityCounters.last7Days.jobViews++;
      if (activity.action === 'apply_job') activityCounters.last7Days.applications++;
      if (activity.action === 'save_job') activityCounters.last7Days.saves++;
    }
  });
  
  this.activitySummary = {
    ...activityCounters,
    lastUpdated: new Date(),
  };
};

/**
 * Check rate limit for a specific action
 */
userInteractionSchema.methods.checkRateLimit = function (action, timeWindowMinutes = 60, maxActions = null) {
  const limit = maxActions || RATE_LIMITS[`MAX_${action.toUpperCase()}_PER_HOUR`] || 100;
  const cutoffTime = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
  
  const recentActions = this.activities.filter(
    a => a.action === action && new Date(a.createdAt) > cutoffTime
  );
  
  return {
    allowed: recentActions.length < limit,
    count: recentActions.length,
    limit,
    remaining: Math.max(0, limit - recentActions.length),
    resetAt: new Date(Date.now() + timeWindowMinutes * 60 * 1000),
  };
};

/**
 * Detect suspicious activity patterns
 */
userInteractionSchema.methods.detectSuspiciousActivity = function () {
  const lastHour = new Date(Date.now() - 60 * 60 * 1000);
  const lastHourActivities = this.activities.filter(
    a => new Date(a.createdAt) > lastHour
  );
  
  const flags = [];
  
  // Too many activities in short time
  if (lastHourActivities.length > RATE_LIMITS.MAX_ACTIVITIES_PER_HOUR) {
    flags.push({
      type: 'excessive_activity_rate',
      severity: 'high',
      description: `${lastHourActivities.length} activities in last hour (limit: ${RATE_LIMITS.MAX_ACTIVITIES_PER_HOUR})`,
    });
  }
  
  // Multiple failed logins
  const failedLogins = lastHourActivities.filter(
    a => a.action === 'login' && a.details?.errorCode
  );
  if (failedLogins.length >= RATE_LIMITS.MAX_LOGIN_ATTEMPTS_PER_HOUR) {
    flags.push({
      type: 'multiple_failed_logins',
      severity: 'critical',
      description: `${failedLogins.length} failed login attempts in last hour`,
    });
  }
  
  // Multiple unique IPs
  const uniqueIPs = new Set(
    lastHourActivities
      .map(a => a.details?.ipAddress)
      .filter(Boolean)
  );
  if (uniqueIPs.size > 5) {
    flags.push({
      type: 'multiple_ip_logins',
      severity: 'medium',
      description: `Activities from ${uniqueIPs.size} different IP addresses`,
    });
  }
  
  // Rapid job applications
  const recentApplications = lastHourActivities.filter(a => a.action === 'apply_job');
  if (recentApplications.length > 10) {
    flags.push({
      type: 'rapid_applications',
      severity: 'medium',
      description: `${recentApplications.length} job applications in last hour`,
    });
  }
  
  // Unusual activity hours (between 2 AM and 5 AM local time)
  const unusualHourActivities = lastHourActivities.filter(a => {
    const hour = new Date(a.createdAt).getHours();
    return hour >= 2 && hour < 5;
  });
  if (unusualHourActivities.length > 20) {
    flags.push({
      type: 'unusual_activity_hours',
      severity: 'low',
      description: `${unusualHourActivities.length} activities during unusual hours (2-5 AM)`,
    });
  }
  
  return {
    isSuspicious: flags.length > 0,
    flags,
    activityCount: lastHourActivities.length,
    riskScore: flags.reduce((score, flag) => {
      const severityScores = { low: 10, medium: 30, high: 50, critical: 100 };
      return score + (severityScores[flag.severity] || 0);
    }, 0),
  };
};

/**
 * Check if user can perform an action based on rate limits
 */
userInteractionSchema.methods.canPerformAction = function (action) {
  const dailyLimit = RATE_LIMITS[`MAX_${action.toUpperCase()}_PER_DAY`];
  const hourlyLimit = RATE_LIMITS[`MAX_${action.toUpperCase()}_PER_HOUR`];
  
  if (hourlyLimit) {
    const hourlyCheck = this.checkRateLimit(action, 60, hourlyLimit);
    if (!hourlyCheck.allowed) {
      return { allowed: false, reason: 'hourly_limit_exceeded', ...hourlyCheck };
    }
  }
  
  if (dailyLimit) {
    const dailyCheck = this.checkRateLimit(action, 1440, dailyLimit);
    if (!dailyCheck.allowed) {
      return { allowed: false, reason: 'daily_limit_exceeded', ...dailyCheck };
    }
  }
  
  return { allowed: true };
};

/**
 * Get user's active VIP companies
 */
userInteractionSchema.methods.getActiveVIPCompanies = function () {
  return this.notificationSettings.vipCompanies.filter(v => v.isActive);
};

/**
 * Check if user is in Do Not Disturb mode
 */
userInteractionSchema.methods.isInDoNotDisturb = function () {
  if (!this.notificationSettings.doNotDisturb.enabled) {
    return false;
  }
  
  const now = new Date();
  const currentDay = now.toLocaleLowerCase().split(' ')[0]; // 'monday', 'tuesday', etc.
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  
  for (const schedule of this.notificationSettings.doNotDisturb.schedules) {
    if (!schedule.enabled) continue;
    
    if (schedule.days.includes(currentDay) &&
        currentTime >= schedule.startTime &&
        currentTime <= schedule.endTime) {
      return true;
    }
  }
  
  return false;
};

// ==================== STATIC METHODS ====================

/**
 * Find user's recent activities with caching
 */
userInteractionSchema.statics.findUserRecentActivities = async function (userId, options = {}) {
  const startTime = performance.now();
  const { limit = 50, page = 1, action = null } = options;
  
  try {
    const cacheKey = `recent_activities:${userId}:${limit}:${page}:${action || 'all'}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('findUserRecentActivities cache hit', { 
        userId, 
        limit, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const query = { userId, isActive: true, isDeleted: false };
    
    result = await this.findOne(query)
      .select('activities searchBehavior jobInteractions connections notificationSettings privacySecurity engagementScore lastActiveAt activitySummary')
      .slice('activities', [(page - 1) * limit, limit])
      .lean();

    if (result && action) {
      result.activities = result.activities.filter(a => a.action === action);
    }

    if (result) {
      await CacheManager.setMultiLevel(cacheKey, result, userId);
    }
    
    logger.info('findUserRecentActivities success', { 
      userId, 
      limit, 
      count: result?.activities?.length || 0,
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('findUserRecentActivities error:', { 
      error: error.message, 
      userId, 
      limit, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to fetch recent activities');
  }
};

/**
 * Get action count for a user over a time period
 */
userInteractionSchema.statics.getUserActionCount = async function (userId, action, days = 30) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `action_count:${userId}:${action}:${days}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result !== null) {
      logger.info('getUserActionCount cache hit', { 
        userId, 
        action, 
        days, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [aggResult] = await this.aggregate([
      { $match: { userId, isActive: true, isDeleted: false } },
      { $unwind: '$activities' },
      { $match: { 
        'activities.action': action, 
        'activities.createdAt': { $gte: fromDate } 
      } },
      { $count: 'count' },
    ]).allowDiskUse(true);
    
    result = aggResult?.count || 0;

    await CacheManager.setMulti  Level(cacheKey, result, userId);
    
    logger.info('getUserActionCount success', { 
      userId, 
      action, 
      days, 
      count: result, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getUserActionCount error:', { 
      error: error.message, 
      userId, 
      action, 
      days, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get user action count');
  }
};

/**
 * Get popular jobs based on interactions
 */
userInteractionSchema.statics.getPopularJobs = async function (options = {}) {
  const startTime = performance.now();
  const { days = 7, limit = 20, page = 1 } = options;
  
  try {
    const cacheKey = `popular_jobs:${days}:${limit}:${page}`;
    let result = await CacheManager.getMultiLevel(cacheKey);
    
    if (result) {
      logger.info('getPopularJobs cache hit', { 
        days, 
        limit, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const skip = (page - 1) * limit;
    
    result = await this.aggregate([
      { $match: { isActive: true, isDeleted: false } },
      { $unwind: '$activities' },
      { $match: {
        'activities.action': { $in: ['view_job', 'apply_job', 'save_job'] },
        'activities.jobId': { $exists: true, $ne: null },
        'activities.createdAt': { $gte: fromDate },
      } },
      {
        $group: {
          _id: '$activities.jobId',
          viewCount: { $sum: { $cond: [{ $eq: ['$activities.action', 'view_job'] }, 1, 0] } },
          applyCount: { $sum: { $cond: [{ $eq: ['$activities.action', 'apply_job'] }, 1, 0] } },
          saveCount: { $sum: { $cond: [{ $eq: ['$activities.action', 'save_job'] }, 1, 0] } },
          totalInteractions: { $sum: 1 },
          uniqueUsers: { $addToSet: '$userId' },
          lastActivity: { $max: '$activities.createdAt' },
          avgTimeSpent: { $avg: '$activities.details.timeSpent' },
        },
      },
      {
        $addFields: {
          uniqueUserCount: { $size: '$uniqueUsers' },
          popularityScore: {
            $add: [
              { $multiply: ['$viewCount', 1] },
              { $multiply: ['$applyCount', 10] },
              { $multiply: ['$saveCount', 5] },
            ]
          }
        }
      },
      { $sort: { popularityScore: -1, totalInteractions: -1 } },
      { $skip: skip },
      { $limit: Math.min(limit, 100) },
      {
        $project: {
          jobId: '$_id',
          viewCount: 1,
          applyCount: 1,
          saveCount: 1,
          totalInteractions: 1,
          uniqueUserCount: 1,
          lastActivity: 1,
          avgTimeSpent: 1,
          popularityScore: 1,
          _id: 0,
        }
      }
    ]).allowDiskUse(true);

    await CacheManager.setMultiLevel(cacheKey, result);
    
    logger.info('getPopularJobs success', { 
      days, 
      limit, 
      resultCount: result.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getPopularJobs error:', { 
      error: error.message, 
      days, 
      limit, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to fetch popular jobs');
  }
};

/**
 * Check if specific activity exists
 */
userInteractionSchema.statics.checkActivityExists = async function (userId, action, entityType) {
  const startTime = performance.now();
  
  try {
    const result = await this.exists({ 
      userId, 
      'activities.action': action, 
      'activities.entityType': entityType, 
      isActive: true,
      isDeleted: false,
    });
    
    logger.info('checkActivityExists success', { 
      userId, 
      action, 
      entityType, 
      exists: !!result, 
      duration: performance.now() - startTime 
    });
    
    return !!result;
  } catch (error) {
    logger.error('checkActivityExists error:', { 
      error: error.message, 
      userId, 
      action, 
      entityType, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to check activity existence');
  }
};

/**
 * Get network companies for a user
 */
userInteractionSchema.statics.getNetworkCompanies = async function (userId) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `network_companies:${userId}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getNetworkCompanies cache hit', { 
        userId, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const doc = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('connections')
      .lean();
      
    result = doc ? doc.connections
      .filter(c => c.isActive && c.companyId)
      .map(c => ({
        companyId: c.companyId,
        companyName: c.company,
        connectionType: c.connectionType,
        canRefer: c.canRefer,
      })) : [];

    await CacheManager.setMultiLevel(cacheKey, result, userId);
    
    logger.info('getNetworkCompanies success', { 
      userId, 
      count: result.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getNetworkCompanies error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get network companies');
  }
};

/**
 * Get notification settings for a user
 */
userInteractionSchema.statics.getNotificationSettings = async function (userId) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `notification_settings:${userId}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getNotificationSettings cache hit', { 
        userId, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    result = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('notificationSettings')
      .lean();

    if (result) {
      await CacheManager.setMultiLevel(cacheKey, result, userId);
    }
    
    logger.info('getNotificationSettings success', { 
      userId, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getNotificationSettings error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get notification settings');
  }
};

/**
 * Get active deadline reminders
 */
userInteractionSchema.statics.getActiveDeadlineReminders = async function (userId, limit = 20) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `active_deadline_reminders:${userId}:${limit}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getActiveDeadlineReminders cache hit', { 
        userId, 
        limit, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const doc = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('notificationSettings.deadlineReminders')
      .lean();

    if (doc && doc.notificationSettings?.deadlineReminders) {
      const activeReminders = doc.notificationSettings.deadlineReminders
        .filter(r => r.status === 'active')
        .sort((a, b) => new Date(a.applicationDeadline) - new Date(b.applicationDeadline))
        .slice(0, limit);
      
      result = { deadlineReminders: activeReminders };
    } else {
      result = { deadlineReminders: [] };
    }

    await CacheManager.setMultiLevel(cacheKey, result, userId);
    
    logger.info('getActiveDeadlineReminders success', { 
      userId, 
      limit, 
      count: result.deadlineReminders.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getActiveDeadlineReminders error:', { 
      error: error.message, 
      userId, 
      limit, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get active deadline reminders');
  }
};

/**
 * Get privacy and security settings
 */
userInteractionSchema.statics.getPrivacySecuritySettings = async function (userId) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `privacy_security_settings:${userId}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getPrivacySecuritySettings cache hit', { 
        userId, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    result = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('privacySecurity')
      .lean();

    if (result) {
      // Remove sensitive data
      if (result.privacySecurity?.accountSecurity?.passwordHistory) {
        delete result.privacySecurity.accountSecurity.passwordHistory;
      }
      if (result.privacySecurity?.accountSecurity?.twoFactorAuth?.secret) {
        delete result.privacySecurity.accountSecurity.twoFactorAuth.secret;
      }
      if (result.privacySecurity?.accountSecurity?.twoFactorAuth?.backupCodes) {
        delete result.privacySecurity.accountSecurity.twoFactorAuth.backupCodes;
      }
      
      await CacheManager.setMultiLevel(cacheKey, result, userId);
    }
    
    logger.info('getPrivacySecuritySettings success', { 
      userId, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getPrivacySecuritySettings error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get privacy security settings');
  }
};

/**
 * Get recent security events
 */
userInteractionSchema.statics.getSecurityEvents = async function (userId, options = {}) {
  const startTime = performance.now();
  const { limit = 20, eventType = null } = options;
  
  try {
    const cacheKey = `security_events:${userId}:${limit}:${eventType || 'all'}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getSecurityEvents cache hit', { 
        userId, 
        limit, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const doc = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('privacySecurity.accountSecurity.securityEvents')
      .lean();

    if (doc && doc.privacySecurity?.accountSecurity?.securityEvents) {
      let events = doc.privacySecurity.accountSecurity.securityEvents;
      
      if (eventType) {
        events = events.filter(e => e.eventType === eventType);
      }
      
      events = events
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit);
      
      result = { securityEvents: events };
    } else {
      result = { securityEvents: [] };
    }

    await CacheManager.setMultiLevel(cacheKey, result, userId);
    
    logger.info('getSecurityEvents success', { 
      userId, 
      limit, 
      count: result.securityEvents.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getSecurityEvents error:', { 
      error: error.message, 
      userId, 
      limit, 
      duration: performance.now() - startTime 
    });
    throw new Error('Failed to get security events');
  }
};

/**
 * Bulk log activities for a user
 */
userInteractionSchema.statics.bulkLogActivities = async function (userId, activities) {
  const startTime = performance.now();
  
  try {
    if (!activities || activities.length === 0) {
      return null;
    }
    
    // Add IDs and timestamps to activities
    const processedActivities = activities.map(activity => ({
      ...activity,
      activityId: activity.activityId || uuidv4(),
      createdAt: activity.createdAt || new Date(),
      expiresAt: activity.expiresAt || new Date(Date.now() + TTL_CONFIG.USER_INTERACTION * 1000),
    }));
    
    const result = await this.findOneAndUpdate(
      { userId, isActive: true },
      { 
        $push: { 
          activities: { 
            $each: processedActivities,
            $slice: -1000 // Keep only last 1000
          } 
        },
        $set: { 
          lastActiveAt: new Date(),
          updatedAt: new Date() 
        }
      },
      { new: true, upsert: true, runValidators: true }
    );
    
    await CacheManager.invalidateUserCache(userId);
    
    logger.info('bulkLogActivities success', { 
      userId, 
      activitiesCount: activities.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('bulkLogActivities error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Add a single activity
 */
userInteractionSchema.statics.addActivity = async function (userId, activity) {
  const startTime = performance.now();
  
  try {
    const processedActivity = {
      ...activity,
      activityId: activity.activityId || uuidv4(),
      createdAt: activity.createdAt || new Date(),
      expiresAt: activity.expiresAt || new Date(Date.now() + TTL_CONFIG.USER_INTERACTION * 1000),
    };
    
    const result = await this.findOneAndUpdate(
      { userId, isActive: true },
      { 
        $push: { 
          activities: {
            $each: [processedActivity],
            $slice: -1000
          }
        },
        $set: { 
          lastActiveAt: new Date(),
          updatedAt: new Date() 
        }
      },
      { new: true, upsert: true, runValidators: true }
    );
    
    await CacheManager.invalidateUserCache(userId);
    
    logger.info('addActivity success', { 
      userId, 
      action: activity.action, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('addActivity error:', { 
      error: error.message, 
      userId, 
      action: activity.action, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Update user engagement score
 */
userInteractionSchema.statics.updateEngagementScore = async function (userId) {
  const startTime = performance.now();
  
  try {
    const doc = await this.findOne({ userId, isActive: true, isDeleted: false });
    
    if (!doc) {
      return null;
    }
    
    const newScore = doc.calculateEngagementScore();
    
    doc.engagementScore = newScore;
    doc.engagementMetrics = {
      lastCalculated: new Date(),
      weeklyScore: newScore, // Can be calculated separately for weekly
      monthlyScore: newScore, // Can be calculated separately for monthly
      trend: doc.engagementMetrics?.weeklyScore 
        ? (newScore > doc.engagementMetrics.weeklyScore ? 'increasing' : newScore < doc.engagementMetrics.weeklyScore ? 'decreasing' : 'stable')
        : 'stable',
    };
    
    await doc.save();
    
    logger.info('updateEngagementScore success', { 
      userId, 
      newScore, 
      duration: performance.now() - startTime 
    });
    
    return doc;
  } catch (error) {
    logger.error('updateEngagementScore error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Batch update engagement scores
 */
userInteractionSchema.statics.batchUpdateEngagementScores = async function (userIds) {
  const startTime = performance.now();
  
  try {
    const bulkOps = [];
    
    for (const userId of userIds) {
      const doc = await this.findOne({ userId, isActive: true, isDeleted: false });
      
      if (doc) {
        const engagementScore = doc.calculateEngagementScore();
        
        bulkOps.push({
          updateOne: {
            filter: { userId },
            update: { 
              $set: { 
                engagementScore, 
                'engagementMetrics.lastCalculated': new Date(),
                updatedAt: new Date() 
              } 
            }
          }
        });
      }
    }
    
    if (bulkOps.length > 0) {
      const result = await this.bulkWrite(bulkOps, { ordered: false });
      
      logger.info('batchUpdateEngagementScores completed', { 
        userCount: userIds.length,
        modifiedCount: result.modifiedCount, 
        duration: performance.now() - startTime 
      });
      
      return result;
    }
    
    return null;
  } catch (error) {
    logger.error('batchUpdateEngagementScores error:', { 
      error: error.message, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Soft delete user interaction
 */
userInteractionSchema.statics.softDelete = async function (userId, reason = null) {
  const startTime = performance.now();
  
  try {
    const result = await this.findOneAndUpdate(
      { userId },
      { 
        $set: { 
          isDeleted: true,
          isActive: false,
          deletedAt: new Date(),
          deletionReason: reason,
          updatedAt: new Date() 
        }
      },
      { new: true }
    );
    
    await CacheManager.invalidateUserCache(userId);
    
    // Emit deletion event
    try {
      await SearchEventService.emit('analytics:interaction_deleted', {
        userId,
        deletedAt: new Date(),
        reason,
      });
    } catch (eventError) {
      logger.warn('Event emission failed during soft delete:', eventError);
    }
    
    logger.info('softDelete success', { 
      userId, 
      reason, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('softDelete error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Restore soft deleted user interaction
 */
userInteractionSchema.statics.restore = async function (userId) {
  const startTime = performance.now();
  
  try {
    const result = await this.findOneAndUpdate(
      { userId, isDeleted: true },
      { 
        $set: { 
          isDeleted: false,
          isActive: true,
          updatedAt: new Date() 
        },
        $unset: {
          deletedAt: 1,
          deletionReason: 1,
        }
      },
      { new: true }
    );
    
    await CacheManager.invalidateUserCache(userId);
    
    // Emit restoration event
    try {
      await SearchEventService.emit('analytics:interaction_restored', {
        userId,
        restoredAt: new Date(),
      });
    } catch (eventError) {
      logger.warn('Event emission failed during restore:', eventError);
    }
    
    logger.info('restore success', { 
      userId, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('restore error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Cleanup old activities
 */
userInteractionSchema.statics.cleanupOldActivities = async function (daysToKeep = 730) {
  const startTime = performance.now();
  
  try {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);
    
    const result = await this.updateMany(
      { 'activities.createdAt': { $lt: cutoffDate } },
      { 
        $pull: { 
          activities: { 
            createdAt: { $lt: cutoffDate } 
          } 
        },
        $set: { updatedAt: new Date() }
      }
    );
    
    logger.info('cleanupOldActivities completed', { 
      daysToKeep,
      modifiedCount: result.modifiedCount, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('cleanupOldActivities error:', { 
      error: error.message, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Get user analytics summary
 */
userInteractionSchema.statics.getUserAnalytics = async function (userId) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `user_analytics:${userId}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getUserAnalytics cache hit', { 
        userId, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const doc = await this.findOne({ userId, isActive: true, isDeleted: false })
      .select('activitySummary engagementScore engagementMetrics jobInteractions searchBehavior lastActiveAt')
      .lean();

    if (doc) {
      result = {
        userId,
        activitySummary: doc.activitySummary,
        engagementScore: doc.engagementScore,
        engagementMetrics: doc.engagementMetrics,
        jobInteractions: {
          totalViews: doc.jobInteractions.totalViews || 0,
          totalSaved: doc.jobInteractions.totalSaved || 0,
          totalApplied: doc.jobInteractions.totalApplied || 0,
        },
        searchBehavior: {
          totalSearches: doc.searchBehavior.totalSearches || 0,
          avgSearchesPerDay: doc.searchBehavior.avgSearchesPerDay || 0,
        },
        lastActiveAt: doc.lastActiveAt,
      };
      
      await CacheManager.setMultiLevel(cacheKey, result, userId);
    }
    
    logger.info('getUserAnalytics success', { 
      userId, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getUserAnalytics error:', { 
      error: error.message, 
      userId, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Get trending searches
 */
userInteractionSchema.statics.getTrendingSearches = async function (options = {}) {
  const startTime = performance.now();
  const { days = 7, limit = 20 } = options;
  
  try {
    const cacheKey = `trending_searches:${days}:${limit}`;
    let result = await CacheManager.getMultiLevel(cacheKey);
    
    if (result) {
      logger.info('getTrendingSearches cache hit', { 
        days, 
        limit, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    result = await this.aggregate([
      { $match: { isActive: true, isDeleted: false } },
      { $unwind: '$activities' },
      { $match: {
        'activities.action': 'search',
        'activities.details.searchQuery': { $exists: true, $ne: null, $ne: '' },
        'activities.createdAt': { $gte: fromDate },
      } },
      {
        $group: {
          _id: { $toLower: '$activities.details.searchQuery' },
          count: { $sum: 1 },
          uniqueUsers: { $addToSet: '$userId' },
          lastSearched: { $max: '$activities.createdAt' },
        },
      },
      {
        $addFields: {
          uniqueUserCount: { $size: '$uniqueUsers' },
        }
      },
      { $sort: { count: -1, uniqueUserCount: -1 } },
      { $limit: Math.min(limit, 100) },
      {
        $project: {
          searchQuery: '$_id',
          count: 1,
          uniqueUserCount: 1,
          lastSearched: 1,
          _id: 0,
        }
      }
    ]).allowDiskUse(true);

    await CacheManager.setMultiLevel(cacheKey, result);
    
    logger.info('getTrendingSearches success', { 
      days, 
      limit, 
      resultCount: result.length, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getTrendingSearches error:', { 
      error: error.message, 
      days, 
      limit, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

/**
 * Get user activity heatmap
 */
userInteractionSchema.statics.getUserActivityHeatmap = async function (userId, days = 30) {
  const startTime = performance.now();
  
  try {
    const cacheKey = `activity_heatmap:${userId}:${days}`;
    let result = await CacheManager.getMultiLevel(cacheKey, userId);
    
    if (result) {
      logger.info('getUserActivityHeatmap cache hit', { 
        userId, 
        days, 
        duration: performance.now() - startTime 
      });
      return result;
    }

    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const [aggResult] = await this.aggregate([
      { $match: { userId, isActive: true, isDeleted: false } },
      { $unwind: '$activities' },
      { $match: { 'activities.createdAt': { $gte: fromDate } } },
      {
        $group: {
          _id: {
            hour: { $hour: '$activities.createdAt' },
            dayOfWeek: { $dayOfWeek: '$activities.createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: null,
          heatmap: {
            $push: {
              hour: '$_id.hour',
              dayOfWeek: '$_id.dayOfWeek',
              count: '$count',
            }
          }
        }
      }
    ]).allowDiskUse(true);
    
    result = aggResult ? { heatmap: aggResult.heatmap } : { heatmap: [] };

    await CacheManager.setMultiLevel(cacheKey, result, userId);
    
    logger.info('getUserActivityHeatmap success', { 
      userId, 
      days, 
      duration: performance.now() - startTime 
    });
    
    return result;
  } catch (error) {
    logger.error('getUserActivityHeatmap error:', { 
      error: error.message, 
      userId, 
      days, 
      duration: performance.now() - startTime 
    });
    throw error;
  }
};

// ==================== CACHE MANAGER ====================

class CacheManager {
  static async getMultiLevel(key, userId = null) {
    const userKey = userId ? `${key}:${userId}` : key;
    
    try {
      let result = await redisClient.get(`hot:${userKey}`);
      if (result) {
        cacheHits.inc({ cache_type: 'hot', key });
        return JSON.parse(result);
      }

      result = await redisClient.get(`warm:${userKey}`);
      if (result) {
        cacheHits.inc({ cache_type: 'warm', key });
        await redisClient.setEx(`hot:${userKey}`, TTL_CONFIG.CACHE_HOT, result);
        return JSON.parse(result);
      }

      result = await redisClient.get(`cold:${key}`);
      if (result) {
        cacheHits.inc({ cache_type: 'cold', key });
        await redisClient.setEx(`warm:${userKey}`, TTL_CONFIG.CACHE_WARM, result);
        return JSON.parse(result);
      }
    } catch (error) {
      logger.error('Cache get error:', { key, userId, error: error.message });
    }
    
    return null;
  }

  /**
   * Set value in all cache levels
   */
  static async setMultiLevel(key, data, userId = null) {
    const userKey = userId ? `${key}:${userId}` : key;
    
    try {
      const dataStr = JSON.stringify(data);
      
      await Promise.allSettled([
        redisClient.setEx(`hot:${userKey}`, TTL_CONFIG.CACHE_HOT, dataStr),
        redisClient.setEx(`warm:${userKey}`, TTL_CONFIG.CACHE_WARM, dataStr),
        redisClient.setEx(`cold:${key}`, TTL_CONFIG.CACHE_COLD, dataStr),
      ]);
      
      logger.debug('Cache set successful', { key, userId });
    } catch (error) {
      logger.error('Cache set error:', { key, userId, error: error.message });
    }
  }

  /**
   * Invalidate all cache levels for a user
   */
  static async invalidateUserCache(userId) {
    if (!userId) return;

    try {
      const patterns = [
        `recent_activities:${userId}*`,
        `action_count:${userId}*`,
        `network_companies:${userId}*`,
        `notification_settings:${userId}*`,
        `active_deadline_reminders:${userId}*`,
        `privacy_security_settings:${userId}*`,
        `security_events:${userId}*`,
        `user_analytics:${userId}*`,
        `activity_heatmap:${userId}*`,
      ];

      const deletePromises = [];
      
      for (const pattern of patterns) {
        deletePromises.push(
          Promise.allSettled([
            redisClient.del(`hot:${pattern}`),
            redisClient.del(`warm:${pattern}`),
            redisClient.del(`cold:${pattern}`),
          ])
        );
      }

      await Promise.all(deletePromises);
      
      logger.info('User cache invalidated', { userId, patternsCount: patterns.length });
    } catch (error) {
      logger.error('Cache invalidation error:', { userId, error: error.message });
    }
  }

  /**
   * Invalidate cache by pattern
   */
  static async invalidatePattern(pattern) {
    try {
      const levels = ['hot', 'warm', 'cold'];
      
      for (const level of levels) {
        const keys = await redisClient.keys(`${level}:${pattern}`);
        if (keys && keys.length > 0) {
          await redisClient.del(...keys);
          logger.debug('Cache pattern invalidated', { level, pattern, count: keys.length });
        }
      }
      
      logger.info('Cache pattern invalidated', { pattern });
    } catch (error) {
      logger.error('Cache pattern invalidation error:', { pattern, error: error.message });
    }
  }

  /**
   * Clear all cache
   */
  static async clearAll() {
    try {
      await redisClient.flushDb();
      logger.warn('All cache cleared');
    } catch (error) {
      logger.error('Cache clear all error:', error);
    }
  }

  /**
   * Get cache statistics
   */
  static async getStats() {
    try {
      const info = await redisClient.info('stats');
      const keyspace = await redisClient.info('keyspace');
      
      return {
        info,
        keyspace,
        timestamp: new Date(),
      };
    } catch (error) {
      logger.error('Cache stats error:', error);
      return null;
    }
  }

  /**
   * Health check
   */
  static async healthCheck() {
    try {
      const start = performance.now();
      await redisClient.ping();
      const latency = performance.now() - start;
      
      return { 
        status: 'healthy', 
        latency: `${latency.toFixed(2)}ms`,
        timestamp: new Date() 
      };
    } catch (error) {
      logger.error('Cache health check failed:', error);
      return { 
        status: 'unhealthy', 
        error: error.message, 
        timestamp: new Date() 
      };
    }
  }

  /**
   * Get cache size for a specific user
   */
  static async getUserCacheSize(userId) {
    try {
      const patterns = [
        `hot:*:${userId}*`,
        `warm:*:${userId}*`,
        `cold:*:${userId}*`,
      ];

      let totalKeys = 0;
      let totalSize = 0;

      for (const pattern of patterns) {
        const keys = await redisClient.keys(pattern);
        totalKeys += keys.length;

        for (const key of keys) {
          const value = await redisClient.get(key);
          if (value) {
            totalSize += Buffer.byteLength(value, 'utf8');
          }
        }
      }

      return {
        userId,
        totalKeys,
        totalSize,
        totalSizeKB: (totalSize / 1024).toFixed(2),
        totalSizeMB: (totalSize / (1024 * 1024)).toFixed(2),
      };
    } catch (error) {
      logger.error('Get user cache size error:', { userId, error: error.message });
      return null;
    }
  }

  /**
   * Warm up cache for a user
   */
  static async warmUpUserCache(userId) {
    try {
      const startTime = performance.now();
      
      // Preload commonly accessed data
      const promises = [
        UserInteractionModel.findUserRecentActivities(userId, 50),
        UserInteractionModel.getNotificationSettings(userId),
        UserInteractionModel.getNetworkCompanies(userId),
        UserInteractionModel.getUserAnalytics(userId),
      ];

      await Promise.allSettled(promises);

      logger.info('User cache warmed up', { 
        userId, 
        duration: performance.now() - startTime 
      });

      return { success: true, userId, duration: performance.now() - startTime };
    } catch (error) {
      logger.error('Cache warm up error:', { userId, error: error.message });
      return { success: false, userId, error: error.message };
    }
  }
}

// ==================== MODEL EXPORT ====================

const UserInteractionModel = mongoose.model('UserInteraction', userInteractionSchema);

// Create indexes in development
if (process.env.NODE_ENV === 'development') {
  UserInteractionModel.createIndexes()
    .then(() => logger.info('UserInteraction indexes created'))
    .catch(err => logger.error('Error creating UserInteraction indexes:', err));
}

// ==================== UTILITY EXPORTS ====================

export { 
  CacheManager, 
  TTL_CONFIG, 
  RATE_LIMITS,
  maskIPAddress 
};
 ye
export default UserInteractionModel;   
