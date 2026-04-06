const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const minioClient = require('../config/minio');
const { redisClient } = require('../config/redis');
const env = require('../config/env');
const mediaRepo = require('../repositories/media.repo');
const purchaseRepo = require('../repositories/purchase.repo');

class MediaService {
  async uploadMedia(file, metadata, userId) {
    const fileId = uuidv4();
    const originalExt = file.originalname.split('.').pop();
    const originalKey = `originals/${fileId}.${originalExt}`;
    const watermarkKey = `watermarks/${fileId}.webp`; // Convert to webp for preview

    // 1. Upload original
    await minioClient.putObject(
      env.MINIO_BUCKET_IMAGES,
      originalKey,
      file.buffer,
      file.size,
      { 'Content-Type': file.mimetype }
    );

    // 2. Generate and upload watermark
    const watermarkedBuffer = await sharp(file.buffer)
      .resize({ width: 800 }) // downscale
      .composite([{
        input: Buffer.from(
          `<svg width="800" height="600"><text x="50%" y="50%" text-anchor="middle" font-size="60" fill="white" opacity="0.5">PHOTO MARKETPLACE</text></svg>`
        ),
        gravity: 'center'
      }])
      .webp({ quality: 70 })
      .toBuffer();

    await minioClient.putObject(
      env.MINIO_BUCKET_IMAGES,
      watermarkKey,
      watermarkedBuffer,
      watermarkedBuffer.length,
      { 'Content-Type': 'image/webp' }
    );

    // 3. Save to DB
    const media = await mediaRepo.create({
      title: metadata.title,
      description: metadata.description,
      price: parseInt(metadata.price, 10),
      is_public: metadata.is_public === 'true' || metadata.is_public === true,
      url_original: originalKey,
      url_watermark: watermarkKey,
      owner_id: userId,
    });

    // 4. Send task to AI Service via Redis Queue
    await redisClient.lPush('ai_category_tasks', JSON.stringify({
      mediaId: media.id,
      url: originalKey // AI needs original to classify accurately
    }));

    return media;
  }

  async getMediaUrl(mediaId, userId) {
    const media = await mediaRepo.findById(mediaId);
    if (!media) {
      const error = new Error('Media not found');
      error.customCode = 'NOT_FOUND';
      error.status = 404;
      throw error;
    }

    let hasAccess = false;

    // Check if public
    if (media.is_public) {
      hasAccess = true;
    }
    // Check if owner
    else if (userId && media.owner_id === userId) {
      hasAccess = true;
    }
    // Check if purchased
    else if (userId) {
      const purchase = await purchaseRepo.findByMediaAndUser(mediaId, userId);
      if (purchase) {
        hasAccess = true;
      }
    }

    // Generate Presigned URL
    const targetKey = hasAccess ? media.url_original : media.url_watermark;
    const url = await minioClient.presignedGetObject(
      env.MINIO_BUCKET_IMAGES,
      targetKey,
      60 * 60 // 1 hour expiry
    );

    return { 
      media, 
      url, 
      quality: hasAccess ? 'original' : 'watermark' 
    };
  }

  async getList(queryArgs) {
    return mediaRepo.findMany(queryArgs);
  }
}

module.exports = new MediaService();
