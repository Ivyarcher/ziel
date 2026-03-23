const fs = require('fs').promises;
const path = require('path');
const url = require('url');

const { CREATED, OK } = require('../enums/http_status_codes');
const { logger } = require('../utils/logger');

// Define cache directory
const CACHE_DIR = path.join(__dirname, 'cache');
const TTL = 40 * 60; // 40-minute TTL in seconds

// Ensure cache directory exists
async function ensureCacheDir() {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    logger.info('Cache directory ensured:', CACHE_DIR);
  } catch (err) {
    logger.error('Error creating cache directory:', err);
  }
}
ensureCacheDir();

// Helper function to generate a safe file name from cache key
function getCacheFilePath(cacheKey) {
  const safeKey = cacheKey.replace(/[^a-zA-Z0-9-_]/g, '_');
  return path.join(CACHE_DIR, `${safeKey}.json`);
}

// Helper function to check if cache entry is expired
async function isCacheExpired(filePath) {
  try {
    const stats = await fs.stat(filePath);
    const currentTime = Math.floor(Date.now() / 1000);
    const fileMtime = Math.floor(stats.mtimeMs / 1000);
    const isExpired = currentTime > fileMtime + TTL;
    logger.info(
      `Checking expiration for ${filePath}: currentTime=${currentTime}, mtime=${fileMtime}, TTL=${TTL}, isExpired=${isExpired}`
    );
    if (isExpired) {
      // Delete expired file immediately
      await fs.unlink(filePath).catch(err => {
        if (err.code !== 'ENOENT') {
          logger.error(`Error deleting expired file ${filePath}:`, err);
        }
      });
      logger.info(`Deleted expired cache file: ${filePath}`);
    }
    return isExpired;
  } catch (err) {
    logger.error(`Error checking stat for ${filePath}:`, err);
    return true; // Treat as expired if file is inaccessible
  }
}

// Middleware to cache responses with user-specific keys
async function cacheMiddleware(req, res, next) {
  const userId = req.user?.id || req.user?.parent_id;
  if (!userId) {
    logger.info('No userId found, skipping cache.');
    return next();
  }

  const baseUrl = url.parse(req.originalUrl).pathname;
  const cacheKey = `${baseUrl}:${userId}`;
  const cacheFile = getCacheFilePath(cacheKey);

  try {
    const data = await fs.readFile(cacheFile, 'utf8');
    if (!(await isCacheExpired(cacheFile))) {
      logger.info(`Cache hit for ${cacheKey}`);
      try {
        const cachedData = JSON.parse(data);
        return res.status(200).json(cachedData);
      } catch (parseError) {
        logger.error(`JSON parse error for ${cacheKey}:`, parseError);
        await fs
          .unlink(cacheFile)
          .catch(err => logger.error(`Error deleting corrupted cache file ${cacheFile}:`, err));
        return next();
      }
    } else {
      logger.info(`Cache expired or not found for ${cacheKey}`);
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      logger.error(`File read error for ${cacheKey}:`, err);
    }
  }

  logger.info(`Cache miss for ${cacheKey}. Proceeding to fetch data.`);
  const originalJson = res.json;

  res.json = async body => {
    if (res.statusCode === OK || res.statusCode === CREATED) {
      try {
        const data = JSON.stringify(body);
        await fs.writeFile(cacheFile, data);
        logger.info(`Successfully cached ${cacheKey}`);
      } catch (cacheErr) {
        logger.error(`File write error for ${cacheKey}:`, cacheErr);
      }
    } else {
      logger.info(`Skipping cache for ${cacheKey} due to status ${res.statusCode}`);
    }
    originalJson.call(res, body);
  };

  next();
}

// Middleware to clear cache based on user ID and URL
async function clearUserCache(req, res, next) {
  const userId = req.user?.id || req.user?.parent_id;
  if (!userId) {
    logger.info('No userId found, skipping cache clear.');
    return next();
  }

  const cacheKey = `${req.originalUrl}:${userId}`;
  const cacheFile = getCacheFilePath(cacheKey);

  try {
    await fs.unlink(cacheFile);
    logger.info(`Successfully cleared cache for key: ${cacheKey}`);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      logger.error(`File delete error for ${cacheKey}:`, err);
    }
  }
  next();
}

// Middleware to clear cache for specific URLs
function clearCacheForUrls(urls) {
  return async (req, res, next) => {
    const userId = req.user?.id || req.user?.parent_id;
    if (!userId) {
      logger.warn('clearCacheForUrls - No userId found, skipping cache clear. req.user:', req.user);
      return next();
    }

    for (const urlPath of urls) {
      const baseUrl = url.parse(urlPath, true).pathname;
      const cacheKey = `${baseUrl}:${userId}`;
      const cacheFile = getCacheFilePath(cacheKey);
      logger.info(`clearCacheForUrls - Clearing cache for key: ${cacheKey}`);
      try {
        await fs.unlink(cacheFile);
        logger.info(`clearCacheForUrls - Successfully cleared cache for key: ${cacheKey}`);
      } catch (err) {
        if (err.code !== 'ENOENT') {
          logger.error(`clearCacheForUrls - File delete error for ${cacheKey}:`, err);
        }
      }
    }

    next();
  };
}

// Middleware to cache responses by URL without user ID
async function globalCacheMiddleware(req, res, next) {
  const cacheKey = url.parse(req.originalUrl).pathname;
  const cacheFile = getCacheFilePath(cacheKey);

  try {
    const data = await fs.readFile(cacheFile, 'utf8');
    if (!(await isCacheExpired(cacheFile))) {
      logger.info(`Global cache hit for ${cacheKey}`);
      try {
        const cachedData = JSON.parse(data);
        return res.status(200).json(cachedData);
      } catch (parseError) {
        logger.error(`JSON parse error for global cache ${cacheKey}:`, parseError);
        await fs
          .unlink(cacheFile)
          .catch(err => logger.error(`Error deleting corrupted cache file ${cacheFile}:`, err));
        return next();
      }
    } else {
      logger.info(`Global cache expired or not found for ${cacheKey}`);
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      logger.error(`File read error for global cache ${cacheKey}:`, err);
    }
  }

  logger.info(`Global cache miss for ${cacheKey}. Proceeding to fetch data.`);
  const originalJson = res.json;

  res.json = async body => {
    if (res.statusCode === OK || res.statusCode === CREATED) {
      try {
        const data = JSON.stringify(body);
        await fs.writeFile(cacheFile, data);
        logger.info(`Successfully cached globally for ${cacheKey}`);
      } catch (cacheErr) {
        logger.error(`Global cache write error for ${cacheKey}:`, cacheErr);
      }
    } else {
      logger.info(`Skipping global cache for ${cacheKey} due to status ${res.statusCode}`);
    }
    originalJson.call(res, body);
  };

  next();
}

// Middleware to clear global cache for specific URLs
function clearGlobalCache(urls) {
  return async (req, res, next) => {
    for (const urlPath of urls) {
      const cacheKey = url.parse(urlPath, true).pathname;
      const cacheFile = getCacheFilePath(cacheKey);
      logger.info(`clearGlobalCache - Clearing cache for key: ${cacheKey}`);
      try {
        await fs.unlink(cacheFile);
        logger.info(`clearGlobalCache - Successfully cleared cache for key: ${cacheKey}`);
      } catch (err) {
        if (err.code !== 'ENOENT') {
          logger.error(`clearGlobalCache - File delete error for ${cacheKey}:`, err);
        }
      }
    }

    next();
  };
}

// Periodically clean up expired cache files (every 5 minutes)
setInterval(
  async () => {
    try {
      const files = await fs.readdir(CACHE_DIR);
      logger.info(`Cleanup started: Found ${files.length} cache files.`);
      for (const file of files) {
        const filePath = path.join(CACHE_DIR, file);
        if (await isCacheExpired(filePath)) {
          logger.info(`Cleaned up expired cache file: ${file}`);
        }
      }
      logger.info('Cleanup completed.');
    } catch (err) {
      logger.error('Error during cache cleanup:', err);
    }
  },
  5 * 60 * 1000
); // 5-minute cleanup interval

module.exports = {
  cacheMiddleware,
  clearUserCache,
  clearCacheForUrls,
  globalCacheMiddleware,
  clearGlobalCache,
};
