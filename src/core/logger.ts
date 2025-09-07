import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';
import { getLogConfig } from './logConfig';

// Get configuration
const config = getLogConfig();

// Ensure logs directory exists
if (!fs.existsSync(config.logsDir)) {
    fs.mkdirSync(config.logsDir, { recursive: true });
}

// Ensure audit directory exists
const auditDir = path.join(config.logsDir, 'audit');
if (!fs.existsSync(auditDir)) {
    fs.mkdirSync(auditDir, { recursive: true });
}

// Custom log format
const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json(),
    winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;

        // Add metadata if present
        if (Object.keys(meta).length > 0) {
            log += ` ${JSON.stringify(meta)}`;
        }

        // Add stack trace for errors
        if (stack) {
            log += `\n${stack}`;
        }

        return log;
    })
);

// Console format (more readable for development)
const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let log = `${timestamp} [${level}]: ${message}`;

        // Add metadata if present
        if (Object.keys(meta).length > 0) {
            log += ` ${JSON.stringify(meta)}`;
        }

        // Add stack trace for errors
        if (stack) {
            log += `\n${stack}`;
        }

        return log;
    })
);

// Create daily rotate file transport
const dailyRotateFileTransport = new DailyRotateFile({
    filename: path.join(config.logsDir, '%DATE%', 'application.log'),
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: config.maxSize,
    maxFiles: config.maxFiles,
    level: 'debug',
    format: logFormat,
    auditFile: path.join(config.logsDir, 'audit', 'application-audit.json')
});

// Create error-only file transport
const errorFileTransport = new DailyRotateFile({
    filename: path.join(config.logsDir, '%DATE%', 'error.log'),
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: config.maxSize,
    maxFiles: '30d', // Keep error logs for 30 days
    level: 'error',
    format: logFormat,
    auditFile: path.join(config.logsDir, 'audit', 'error-audit.json')
});

// Create the logger
const logger = winston.createLogger({
    level: config.level,
    format: logFormat,
    transports: [
        ...(config.enableFileRotation ? [dailyRotateFileTransport] : []),
        ...(config.enableErrorLogs ? [errorFileTransport] : [])
    ],
    // Handle uncaught exceptions and unhandled rejections
    ...(config.enableExceptionLogs ? {
        exceptionHandlers: [
            new DailyRotateFile({
                filename: path.join(config.logsDir, '%DATE%', 'exceptions.log'),
                datePattern: 'YYYY-MM-DD',
                zippedArchive: true,
                maxSize: config.maxSize,
                maxFiles: '30d',
                format: logFormat,
                auditFile: path.join(config.logsDir, 'audit', 'exceptions-audit.json')
            })
        ],
        rejectionHandlers: [
            new DailyRotateFile({
                filename: path.join(config.logsDir, '%DATE%', 'rejections.log'),
                datePattern: 'YYYY-MM-DD',
                zippedArchive: true,
                maxSize: config.maxSize,
                maxFiles: '30d',
                format: logFormat,
                auditFile: path.join(config.logsDir, 'audit', 'rejections-audit.json')
            })
        ]
    } : {})
});

// Add console transport for development
if (config.enableConsole) {
    logger.add(new winston.transports.Console({
        format: consoleFormat,
        level: 'info'
    }));
}

// Override console methods to use our logger
export const originalConsole = {
    log: console.log,
    debug: console.debug,
    info: console.info,
    warn: console.warn,
    error: console.error
};

console.log = (...args) => {
    logger.info(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
};

console.debug = (...args) => {
    logger.debug(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
};

console.info = (...args) => {
    logger.info(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
};

console.warn = (...args) => {
    logger.warn(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
};

console.error = (...args) => {
    logger.error(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
};

// Export the logger for direct use
export default logger;

// Export convenience methods
export const log = {
    debug: (message: string, meta?: any) => logger.debug(message, meta),
    info: (message: string, meta?: any) => logger.info(message, meta),
    warn: (message: string, meta?: any) => logger.warn(message, meta),
    error: (message: string, meta?: any) => logger.error(message, meta),

    // Specialized logging methods
    websocket: (message: string, meta?: any) => logger.debug(`[WebSocket] ${message}`, meta),
    twitch: (message: string, meta?: any) => logger.debug(`[Twitch] ${message}`, meta),
    arduino: (message: string, meta?: any) => logger.debug(`[Arduino] ${message}`, meta),
    veadotube: (message: string, meta?: any) => logger.debug(`[Veadotube] ${message}`, meta),
    voice: (message: string, meta?: any) => logger.debug(`[Voice] ${message}`, meta),
    file: (message: string, meta?: any) => logger.debug(`[File] ${message}`, meta),

    // Performance logging
    performance: (operation: string, duration: number, meta?: any) =>
        logger.debug(`[Performance] ${operation} took ${duration}ms`, meta),

    // User activity logging
    userActivity: (user: string, action: string, meta?: any) =>
        logger.info(`[User] ${user} performed ${action}`, meta)
};

// Graceful shutdown
process.on('SIGINT', () => {
    logger.info('Application shutting down...');
    logger.end();
    process.exit(0);
});

process.on('SIGTERM', () => {
    logger.info('Application terminating...');
    logger.end();
    process.exit(0);
});