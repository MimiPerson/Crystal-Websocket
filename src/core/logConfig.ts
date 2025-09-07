import path from 'path';

export interface LogConfig {
    level: string;
    maxFiles: string;
    maxSize: string;
    logsDir: string;
    enableConsole: boolean;
    enableFileRotation: boolean;
    enableErrorLogs: boolean;
    enableExceptionLogs: boolean;
}

export const defaultLogConfig: LogConfig = {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    maxFiles: '14d',
    maxSize: '20m',
    logsDir: path.join(process.cwd(), 'logs'),
    enableConsole: process.env.NODE_ENV !== 'production',
    enableFileRotation: true,
    enableErrorLogs: true,
    enableExceptionLogs: true
};

export const getLogConfig = (): LogConfig => {
    return {
        ...defaultLogConfig,
        level: process.env.LOG_LEVEL || defaultLogConfig.level,
        maxFiles: process.env.LOG_MAX_FILES || defaultLogConfig.maxFiles,
        maxSize: process.env.LOG_MAX_SIZE || defaultLogConfig.maxSize,
        logsDir: process.env.LOGS_DIR || defaultLogConfig.logsDir,
        enableConsole: process.env.LOG_ENABLE_CONSOLE !== 'false' && defaultLogConfig.enableConsole,
        enableFileRotation: process.env.LOG_ENABLE_FILE_ROTATION !== 'false',
        enableErrorLogs: process.env.LOG_ENABLE_ERROR_LOGS !== 'false',
        enableExceptionLogs: process.env.LOG_ENABLE_EXCEPTION_LOGS !== 'false'
    };
};
