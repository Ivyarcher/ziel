const { createLogger, format, transports } = require('winston');
require('winston-daily-rotate-file');
const morgan = require('morgan');

const path = require('path');

// Custom format for console (pretty in dev)
const consoleFormat = format.combine(
  format.colorize(),
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  format.align(),
  format.printf(
    info =>
      `${info.timestamp} [${info.level}]: ${info.message}` + (info.stack ? `\n${info.stack}` : '')
  )
);

// File format (clean JSON for production/log parsers)
const fileFormat = format.combine(
  format.timestamp(),
  format.errors({ stack: true }),
  format.json()
);

// Daily rotate file transport for all logs
const dailyRotateFileTransport = new transports.DailyRotateFile({
  filename: path.join(__dirname, '../../logs/app-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '20m',
  maxFiles: '14d',
  level: 'info',
});

// Error-only file
const errorFileTransport = new transports.DailyRotateFile({
  filename: path.join(__dirname, '../../logs/error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '20m',
  maxFiles: '30d',
  level: 'error',
});

// Create the main logger
const logger = createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: fileFormat,
  transports: [
    dailyRotateFileTransport,
    errorFileTransport, 
    // Console in development
    new transports.Console({
      format: consoleFormat,
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    }),
  ],
  exceptionHandlers: [
    new transports.File({
      filename: path.join(__dirname, '../../logs/exceptions.log'),
    }),
  ],
  rejectionHandlers: [
    new transports.File({
      filename: path.join(__dirname, '../../logs/rejections.log'),
    }),
  ],
});

// Morgan HTTP request logger (stream to winston)
const morganStream = {
  write: message => {
    logger.http(message.trim());
  },
};

const morganMiddleware = morgan(
  process.env.NODE_ENV === 'production'
    ? 'combined'
    : ':method :url :status :res[content-length] - :response-time ms',
  { stream: morganStream }
);

// Create logs directory if it doesn't exist (optional - for first run)
const fs = require('fs');

const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Export everything
module.exports = {
  logger,
  morganMiddleware,
  stream: morganStream, // in case you want to use it elsewhere
};
