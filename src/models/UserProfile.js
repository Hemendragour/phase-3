// // src/models/UserProfile.js
// import mongoose from 'mongoose';
// import validator from 'validator';
// import sharp from 'sharp';
// import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import s3Config from '../config/security/s3.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';

// // Redis client
// const redisClient = new Redis(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     maxRetriesPerRequest: 10,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
//       if (times > 10) {
//         logger.error('Redis retry time exhausted');
//         return null;
//       }
//       return delay;
//     },
//   },
// });

// // S3 client
// const s3Client = new S3Client({
//   region: s3Config.region,
//   credentials: {
//     accessKeyId: s3Config.accessKeyId,
//     secretAccessKey: s3Config.secretAccessKey,
//   },
// });

// // UserProfile Schema
// const userProfileSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: true,
//       unique: true,
//       index: true,
//     },
//     username: {
//       type: String,
//       required: true,
//       unique: true,
//       lowercase: true,
//       trim: true,
//       minlength: [3, 'Username must be at least 3 characters'],
//       maxlength: [30, 'Username cannot exceed 30 characters'],
//       match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'],
//       index: true,
//     },
//     displayName: {
//       type: String,
//       required: true,
//       trim: true,
//       maxlength: [50, 'Display name cannot exceed 50 characters'],
//     },
//     bio: {
//       type: String,
//       trim: true,
//       maxlength: [500, 'Bio cannot exceed 500 characters'],
//       default: '',
//     },
//     avatar: {
//       url: String,
//       thumbnails: {
//         small: String, // 64x64
//         medium: String, // 128x128
//         large: String, // 256x256
//       },
//       uploadedAt: Date,
//       size: Number,
//       format: String,
//     },
//     contact: {
//       email: {
//         type: String,
//         lowercase: true,
//         trim: true,
//         validate: [validator.isEmail, 'Invalid email format'],
//       },
//       phone: {
//         number: String,
//         countryCode: String,
//         verified: { type: Boolean, default: false },
//       },
//     },
//     location: {
//       country: String,
//       city: String,
//       timezone: { type: String, default: 'UTC' },
//     },
//     social: {
//       website: String,
//       twitter: String,
//       github: String,
//     },
//     preferences: {
//       language: {
//         type: String,
//         default: 'en',
//         enum: ['en', 'es', 'fr', 'de', 'hi'],
//       },
//       notifications: {
//         email: { type: Boolean, default: true },
//         push: { type: Boolean, default: true },
//       },
//     },
//     stats: {
//       followers: { type: Number, default: 0, min: 0 },
//       following: { type: Number, default: 0, min: 0 },
//       posts: { type: Number, default: 0, min: 0 },
//     },
//     flags: {
//       isActive: { type: Boolean, default: true, index: true },
//       isSuspended: { type: Boolean, default: false },
//     },
//     metadata: {
//       lastProfileUpdate: { type: Date, default: Date.now },
//       profileCompleteness: { type: Number, default: 0, min: 0, max: 100 },
//       searchableText: String,
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'user_profiles',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for 400M users
//     toJSON: { virtuals: true },
//     toObject: { virtuals: true },
//   }
// );

// // Optimized indexes
// userProfileSchema.index({ username: 1, 'flags.isActive': 1 });
// userProfileSchema.index({ 'metadata.searchableText': 'text' });
// userProfileSchema.index({ 'stats.followers': -1, 'flags.isActive': 1 });

// // Virtuals
// userProfileSchema.virtual('publicProfile').get(function () {
//   const profile = {
//     userId: this.userId,
//     username: this.username,
//     displayName: this.displayName,
//     bio: this.bio,
//     avatar: this.avatar,
//     stats: this.stats,
//   };
//   if (this.preferences.notifications.email) profile.contact = { email: this.contact.email };
//   return profile;
// });

// // Cache key generators
// userProfileSchema.statics.getCacheKey = function (userId) {
//   return `profile:${userId}`;
// };

// userProfileSchema.statics.getUsernameCacheKey = function (username) {
//   return `profile:username:${username}`;
// };

// // Profile creation
// userProfileSchema.statics.createProfile = async function (data) {
//   try {
//     data.username = data.username || (await this.generateUniqueUsername(data.displayName || 'user'));
//     data.metadata = {
//       profileCompleteness: this.calculateCompleteness(data),
//       searchableText: this.generateSearchableText(data),
//     };

//     const profile = new this(data);
//     await profile.save();

//     await this.cacheProfile(profile);
//     userEmitter.emit('profile:created', { userId: profile.userId, username: profile.username });

//     return profile;
//   } catch (error) {
//     logger.error('Profile creation failed', { error: error.message });
//     throw error;
//   }
// };

// // Cached profile retrieval
// userProfileSchema.statics.findByUserIdCached = async function (userId, { skipCache = false } = {}) {
//   try {
//     if (!skipCache) {
//       const cached = await redisClient.get(this.getCacheKey(userId));
//       if (cached) return JSON.parse(cached);
//     }

//     const profile = await this.findOne({ userId }).lean();
//     if (!profile) return null;

//     await redisClient.setex(this.getCacheKey(userId), 3600, JSON.stringify(profile));
//     return profile;
//   } catch (error) {
//     logger.error('Profile retrieval failed', { error: error.message });
//     throw error;
//   }
// };

// // Search profiles
// userProfileSchema.statics.searchProfiles = async function (query, { page = 1, limit = 20 } = {}) {
//   try {
//     const cacheKey = `search:${query}:${page}:${limit}`;
//     const cached = await redisClient.get(cacheKey);
//     if (cached) return JSON.parse(cached);

//     const searchQuery = {
//       'flags.isActive': true,
//       $or: [
//         { username: new RegExp(query, 'i') },
//         { displayName: new RegExp(query, 'i') },
//         { 'metadata.searchableText': new RegExp(query, 'i') },
//       ],
//     };

//     const skip = (page - 1) * limit;
//     const [profiles, total] = await Promise.all([
//       this.find(searchQuery).sort({ 'stats.followers': -1 }).skip(skip).limit(limit).lean(),
//       this.countDocuments(searchQuery),
//     ]);

//     const result = { profiles, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
//     await redisClient.setex(cacheKey, 300, JSON.stringify(result));

//     return result;
//   } catch (error) {
//     logger.error('Profile search failed', { error: error.message });
//     throw error;
//   }
// };

// // Avatar upload
// userProfileSchema.methods.uploadAvatar = async function (imageBuffer, mimetype) {
//   try {
//     const userId = this.userId;
//     const timestamp = Date.now();
//     const sizes = [
//       { name: 'small', width: 64 },
//       { name: 'medium', width: 128 },
//       { name: 'large', width: 256 },
//       { name: 'original', width: 512 },
//     ];

//     const uploads = await Promise.all(
//       sizes.map(async ({ name, width }) => {
//         const processed = await sharp(imageBuffer)
//           .resize(width, width, { fit: 'cover' })
//           .jpeg({ quality: 85 })
//           .toBuffer();

//         const key = `avatars/${userId}/${timestamp}_${name}.jpg`;
//         await s3Client.send(
//           new PutObjectCommand({
//             Bucket: s3Config.bucket,
//             Key: key,
//             Body: processed,
//             ContentType: 'image/jpeg',
//             CacheControl: 'max-age=31536000',
//             Metadata: { userId, uploadedAt: new Date().toISOString() },
//           })
//         );

//         return { name, url: `https://${s3Config.cdnDomain}/${key}` };
//       })
//     );

//     this.avatar = {
//       url: uploads.find((u) => u.name === 'original').url,
//       thumbnails: {
//         small: uploads.find((u) => u.name === 'small').url,
//         medium: uploads.find((u) => u.name === 'medium').url,
//         large: uploads.find((u) => u.name === 'large').url,
//       },
//       uploadedAt: new Date(),
//       size: imageBuffer.length,
//       format: 'jpeg',
//     };

//     await this.save();
//     await this.updateCache();

//     userEmitter.emit('profile:avatar_updated', { userId, avatarUrl: this.avatar.url });
//     return this.avatar;
//   } catch (error) {
//     logger.error('Avatar upload failed', { error: error.message });
//     throw error;
//   }
// };

// // Stats update
// userProfileSchema.methods.updateStats = async function (field, increment = 1) {
//   try {
//     await this.constructor.updateOne(
//       { _id: this._id },
//       { $inc: { [`stats.${field}`]: increment } }
//     );

//     const cached = await redisClient.get(this.constructor.getCacheKey(this.userId));
//     if (cached) {
//       const profile = JSON.parse(cached);
//       profile.stats[field] = (profile.stats[field] || 0) + increment;
//       await redisClient.setex(this.constructor.getCacheKey(this.userId), 3600, JSON.stringify(profile));
//     }

//     userEmitter.emit('profile:stats_updated', { userId: this.userId, field, value: increment });
//     return true;
//   } catch (error) {
//     logger.error('Stats update failed', { error: error.message });
//     throw error;
//   }
// };

// // Profile completeness
// userProfileSchema.statics.calculateCompleteness = function (data) {
//   let score = 0;
//   if (data.avatar?.url) score += 20;
//   if (data.bio && data.bio.length > 20) score += 15;
//   if (data.contact?.email) score += 20;
//   if (data.location?.country && data.location?.city) score += 15;
//   if (Object.values(data.social || {}).filter(Boolean).length) score += 15;
//   if (data.preferences?.language) score += 10;
//   return Math.min(score, 100);
// };

// // Searchable text
// userProfileSchema.statics.generateSearchableText = function (data) {
//   return [data.username, data.displayName, data.bio, data.location?.country, data.location?.city]
//     .filter(Boolean)
//     .join(' ')
//     .toLowerCase();
// };

// // Cache management
// userProfileSchema.methods.updateCache = async function () {
//   await redisClient.setex(this.constructor.getCacheKey(this.userId), 3600, JSON.stringify(this.toObject()));
// };

// userProfileSchema.statics.generateUniqueUsername = async function (base) {
//   const cleanBase = base.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
//   let username = cleanBase;
//   let suffix = 0;

//   while (await this.exists({ username })) {
//     username = `${cleanBase}${suffix || Math.floor(Math.random() * 10000)}`;
//     suffix++;
//   }
//   return username;
// };

// // Hooks
// userProfileSchema.pre('save', async function (next) {
//   if (this.isModified()) {
//     this.metadata.lastProfileUpdate = new Date();
//     this.metadata.profileCompleteness = this.constructor.calculateCompleteness(this);
//     this.metadata.searchableText = this.constructor.generateSearchableText(this);
//   }
//   next();
// });

// userProfileSchema.post('save', async function () {
//   await this.updateCache();
// });

// const UserProfile = mongoose.model('UserProfile', userProfileSchema);

// export default UserProfile;



import mongoose from 'mongoose';
import validator from 'validator';
import sharp from 'sharp';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import s3Config from '../config/security/s3.config.js';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';

// S3 client
const s3Client = new S3Client({
  region: s3Config.region,
  credentials: {
    accessKeyId: s3Config.accessKeyId,
    secretAccessKey: s3Config.secretAccessKey,
  },
});

const userProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'],
      index: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    avatar: {
      url: String,
      thumbnails: {
        small: String,
        medium: String,
        large: String,
      },
      uploadedAt: Date,
      size: Number,
      format: String,
    },
    contact: {
      email: {
        type: String,
        lowercase: true,
        trim: true,
        validate: [validator.isEmail, 'Invalid email format'],
      },
      phone: {
        number: String,
        countryCode: String,
        verified: { type: Boolean, default: false },
      },
    },
    location: {
      country: String,
      city: String,
      timezone: { type: String, default: 'UTC' },
    },
    social: {
      website: String,
      twitter: String,
      github: String,
    },
    preferences: {
      language: {
        type: String,
        default: 'en',
        enum: ['en', 'es', 'fr', 'de', 'hi'],
      },
      notifications: {
        email: { type: Boolean, default: true },
        push: { type: Boolean, default: true },
      },
    },
    stats: {
      followers: { type: Number, default: 0, min: 0 },
      following: { type: Number, default: 0, min: 0 },
      posts: { type: Number, default: 0, min: 0 },
    },
    flags: {
      isActive: { type: Boolean, default: true, index: true },
      isSuspended: { type: Boolean, default: false },
    },
    metadata: {
      lastProfileUpdate: { type: Date, default: Date.now },
      profileCompleteness: { type: Number, default: 0, min: 0, max: 100 },
      searchableText: String,
    },
  },
  {
    timestamps: true,
    collection: 'user_profiles',
    shardKey: { userId: 'hashed' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
userProfileSchema.index({ username: 1, 'flags.isActive': 1 });
userProfileSchema.index({ 'metadata.searchableText': 'text' });
userProfileSchema.index({ 'stats.followers': -1, 'flags.isActive': 1 });

// Virtual
userProfileSchema.virtual('publicProfile').get(function () {
  const profile = {
    userId: this.userId,
    username: this.username,
    displayName: this.displayName,
    bio: this.bio,
    avatar: this.avatar,
    stats: this.stats,
  };
  if (this.preferences.notifications.email) {
    profile.contact = { email: this.contact.email };
  }
  return profile;
});

// Profile creation
userProfileSchema.statics.createProfile = async function (data) {
  try {
    data.username = data.username || (await this.generateUniqueUsername(data.displayName || 'user'));
    data.metadata = {
      profileCompleteness: this.calculateCompleteness(data),
      searchableText: this.generateSearchableText(data),
    };

    const profile = new this(data);
    await profile.save();

    userEmitter.emit('profile:created', {
      userId: profile.userId,
      username: profile.username,
    });

    return profile;
  } catch (error) {
    logger.error('Profile creation failed', { error: error.message });
    throw error;
  }
};

// Avatar upload
userProfileSchema.methods.uploadAvatar = async function (imageBuffer, mimetype) {
  try {
    const userId = this.userId;
    const timestamp = Date.now();
    const sizes = [
      { name: 'small', width: 64 },
      { name: 'medium', width: 128 },
      { name: 'large', width: 256 },
      { name: 'original', width: 512 },
    ];

    const uploads = await Promise.all(
      sizes.map(async ({ name, width }) => {
        const processed = await sharp(imageBuffer)
          .resize(width, width, { fit: 'cover' })
          .jpeg({ quality: 85 })
          .toBuffer();

        const key = `avatars/${userId}/${timestamp}_${name}.jpg`;
        await s3Client.send(
          new PutObjectCommand({
            Bucket: s3Config.bucket,
            Key: key,
            Body: processed,
            ContentType: 'image/jpeg',
            CacheControl: 'max-age=31536000',
            Metadata: { userId, uploadedAt: new Date().toISOString() },
          })
        );

        return { name, url: `https://${s3Config.cdnDomain}/${key}` };
      })
    );

    this.avatar = {
      url: uploads.find((u) => u.name === 'original').url,
      thumbnails: {
        small: uploads.find((u) => u.name === 'small').url,
        medium: uploads.find((u) => u.name === 'medium').url,
        large: uploads.find((u) => u.name === 'large').url,
      },
      uploadedAt: new Date(),
      size: imageBuffer.length,
      format: 'jpeg',
    };

    await this.save();

    userEmitter.emit('profile:avatar_updated', {
      userId,
      avatarUrl: this.avatar.url,
    });

    return this.avatar;
  } catch (error) {
    logger.error('Avatar upload failed', { error: error.message });
    throw error;
  }
};

// Stats update
userProfileSchema.methods.updateStats = async function (field, increment = 1) {
  try {
    await this.constructor.updateOne(
      { _id: this._id },
      { $inc: { [`stats.${field}`]: increment } }
    );

    userEmitter.emit('profile:stats_updated', {
      userId: this.userId,
      field,
      value: increment,
    });

    return true;
  } catch (error) {
    logger.error('Stats update failed', { error: error.message });
    throw error;
  }
};

// Profile completeness
userProfileSchema.statics.calculateCompleteness = function (data) {
  let score = 0;
  if (data.avatar?.url) score += 20;
  if (data.bio && data.bio.length > 20) score += 15;
  if (data.contact?.email) score += 20;
  if (data.location?.country && data.location?.city) score += 15;
  if (Object.values(data.social || {}).filter(Boolean).length) score += 15;
  if (data.preferences?.language) score += 10;
  return Math.min(score, 100);
};

// Searchable text
userProfileSchema.statics.generateSearchableText = function (data) {
  return [data.username, data.displayName, data.bio, data.location?.country, data.location?.city]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
};

// Unique username generator
userProfileSchema.statics.generateUniqueUsername = async function (base) {
  const cleanBase = base.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
  let username = cleanBase;
  let suffix = 0;

  while (await this.exists({ username })) {
    username = `${cleanBase}${suffix || Math.floor(Math.random() * 10000)}`;
    suffix++;
  }
  return username;
};

// Pre-save hook
userProfileSchema.pre('save', async function (next) {
  if (this.isModified()) {
    this.metadata.lastProfileUpdate = new Date();
    this.metadata.profileCompleteness = this.constructor.calculateCompleteness(this);
    this.metadata.searchableText = this.constructor.generateSearchableText(this);
  }
  next();
});

const UserProfile = mongoose.model('UserProfile', userProfileSchema);
export default UserProfile;
