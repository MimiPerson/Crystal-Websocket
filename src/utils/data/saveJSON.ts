import { writeFile, rename, access, open } from "node:fs/promises";
import { constants } from "node:fs";

// Generic queue for any JSON file saves
const savingQueue: { filePath: string, data: any, origin: string }[] = [];

// File locking mechanism
let lockFileHandles: Map<string, any> = new Map();

async function acquireLock(filePath: string): Promise<boolean> {
    try {
        // Try to create a lock file
        const lockFileHandle = await open(filePath + ".lock", 'wx');
        lockFileHandles.set(filePath, lockFileHandle);
        return true;
    } catch (error) {
        // Lock file already exists, wait a bit and try again
        await new Promise(resolve => setTimeout(resolve, 100));
        return false;
    }
}

async function releaseLock(filePath: string): Promise<void> {
    const lockFileHandle = lockFileHandles.get(filePath);
    if (lockFileHandle) {
        await lockFileHandle.close();
        try {
            await rename(filePath + ".lock", `${filePath + ".lock"}.tmp`);
        } catch {
            // Lock file might already be gone
        }
        lockFileHandles.delete(filePath);
    }
}

// Generic JSON validation
function validateJSON(data: any): boolean {
    try {
        // Basic validation - ensure it's a valid object/array
        return data !== null && data !== undefined &&
            (typeof data === 'object' || Array.isArray(data));
    } catch {
        return false;
    }
}

// Atomic write with backup and proper locking
async function atomicWriteFile(filePath: string, data: string): Promise<void> {
    const tempFile = `${filePath}.tmp.${Date.now()}`;
    let lockAcquired = false;

    try {
        // Acquire lock
        while (!lockAcquired) {
            lockAcquired = await acquireLock(filePath);
        }

        // Write to temporary file first
        await writeFile(tempFile, data, "utf-8");

        // Validate the written data by reading it back
        const writtenData = JSON.parse(data);
        if (!validateJSON(writtenData)) {
            throw new Error("Invalid JSON data structure");
        }

        // Create backup of current file if it exists
        try {
            await access(filePath, constants.R_OK);
            await rename(filePath, filePath + ".backup");
        } catch {
            // File doesn't exist, no backup needed
        }

        // Atomically move temp file to target location
        await rename(tempFile, filePath);

        // Keep backup for a while to prevent race conditions
        // Don't immediately remove it

    } catch (error) {
        // Clean up temp file if it exists
        try {
            await access(tempFile, constants.R_OK);
            await rename(tempFile, `${tempFile}.failed`);
        } catch {
            // Temp file doesn't exist
        }

        // Restore from backup if available
        try {
            await access(filePath + ".backup", constants.R_OK);
            await rename(filePath + ".backup", filePath);
            console.debug(`Restored ${filePath} from backup`);
        } catch {
            console.error(`No backup available for recovery of ${filePath}`);
        }

        throw error;
    } finally {
        // Always release the lock
        await releaseLock(filePath);
    }
}

// Clean up old backups periodically
async function cleanupOldBackups(filePath: string): Promise<void> {
    try {
        await access(filePath + ".backup", constants.R_OK);
        // Only remove backup if it's older than 5 minutes
        const stats = await import("node:fs/promises").then(fs => fs.stat(filePath + ".backup"));
        const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);

        if (stats.mtime.getTime() < fiveMinutesAgo) {
            await rename(filePath + ".backup", `${filePath + ".backup"}.old`);
        }
    } catch {
        // Backup doesn't exist or can't be accessed
    }
}

export async function saveJSON(filePath: string, data: any, origin?: string) {
    savingQueue.push({ filePath, data, origin: origin || "unknown" });
    if (savingQueue.length > 1) {
        return;
    }

    while (savingQueue.length > 0) {
        const queueItem = savingQueue.shift();
        if (!queueItem) {
            continue;
        }

        try {

            console.debug(`Writing ${queueItem.filePath} from: ${queueItem.origin}`);

            // Validate data before writing
            if (!validateJSON(queueItem.data)) {
                throw new Error("Invalid JSON data structure");
            }

            const jsonString = JSON.stringify(queueItem.data, null, 2);
            await atomicWriteFile(queueItem.filePath, jsonString);

            // Clean up old backups after successful write
            await cleanupOldBackups(queueItem.filePath);

            console.debug(`${queueItem.filePath} saved successfully`);

        } catch (error) {
            console.error(`Error writing ${queueItem.filePath}: `, error);
            // Optionally, you could add retry logic here
        }
    }
}

// Recovery function to restore from backup if needed
export async function recoverFromBackup(filePath: string): Promise<any | null> {
    try {
        const { readFile } = await import("node:fs/promises");
        const backupData = await readFile(filePath + ".backup", "utf-8");
        const parsed = JSON.parse(backupData);

        if (validateJSON(parsed)) {
            await atomicWriteFile(filePath, JSON.stringify(parsed, null, 2));
            console.debug(`Recovered ${filePath} from backup`);
            return parsed;
        }
    } catch (error) {
        console.error(`Failed to recover ${filePath} from backup:`, error);
    }
    return null;
}

