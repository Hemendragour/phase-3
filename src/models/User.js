 




// src/models/User.js
import mongoose from 'mongoose';
import validator from 'validator';
import { v4 as uuidv4 } from 'uuid';
import userEmitter from '../events/emitters/user.emitter.js'; // For Kafka events

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      default: () => uuidv4(), // Unique identifier for sharding
      unique: true,
      required: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, 'Invalid email format'],
      // Removed index: true from here - handled by explicit index below
    },
    password: {
      type: String, // Hashed password (bcrypt)
      required: [true, 'Password is required'],
      select: false, // Exclude from queries by default
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      uppercase: true, // ISO 3166-1 alpha-2 code (e.g., US, IN)
      maxlength: [2, 'Country code must be 2 characters'],
      index: true, // Part of shard key
    },
    mfa: {
      enabled: { type: Boolean, default: false },
      method: {
        type: String,
        enum: ['SMS', 'EMAIL', 'TOTP', null],
        default: null,
      },
      secret: { type: String, select: false }, // TOTP secret
      phoneNumber: {
        type: String,
        default: null,
        validate: {
          validator: (v) => !v || /^(\+\d{1,3}[- ]?)?\d{10}$/.test(v), // Basic phone validation
          message: 'Invalid phone number',
        },
      },
    },
    oauth: {
      googleId: { type: String }, // Removed sparse: true from here
      facebookId: { type: String }, // Removed sparse: true from here
      githubId: { type: String }, // Removed sparse: true from here
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    lastLogin: {
      timestamp: { type: Date },
      deviceId: { type: String }, // Reference to Device.js
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    failedLoginAttempts: {
      count: { type: Number, default: 0 },
      lockedUntil: { type: Date, index: { expires: '1h' } }, // TTL index
    },
  },
  {
    timestamps: true, // Auto-manage createdAt/updatedAt
    collection: 'users',
    shardKey: {
      country: 1,
      userId: 1,
    },
  }
);

// Core indexes for authentication and sharding
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ 'oauth.googleId': 1 }, { sparse: true }); // Keep sparse here
userSchema.index({ 'oauth.facebookId': 1 }, { sparse: true }); // Keep sparse here
userSchema.index({ 'oauth.githubId': 1 }, { sparse: true }); // Keep sparse here
userSchema.index({ 'mfa.phoneNumber': 1 }, { sparse: true });

// Pre-save hook for updating timestamps
userSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

// Static method for login query
userSchema.statics.findByCredentials = async function (email) {
  return this.findOne({ email }).select('+password').lean();
};

// Instance methods
userSchema.methods.isLocked = function () {
  return this.failedLoginAttempts.lockedUntil && this.failedLoginAttempts.lockedUntil > Date.now();
};

userSchema.methods.recordLogin = async function (deviceId) {
  this.lastLogin = { timestamp: new Date(), deviceId };
  this.failedLoginAttempts.count = 0;
  this.failedLoginAttempts.lockedUntil = undefined;
  await this.save();
  userEmitter.emit('user:login', { userId: this.userId, deviceId, timestamp: new Date() });
  return this;
};

userSchema.methods.recordFailedLogin = async function () {
  this.failedLoginAttempts.count += 1;
  if (this.failedLoginAttempts.count >= 5) {
    this.failedLoginAttempts.lockedUntil = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    userEmitter.emit('user:failedLogin', { userId: this.userId, count: this.failedLoginAttempts.count });
  }
  return this.save();
};

const User = mongoose.model('User', userSchema);

export default User;
