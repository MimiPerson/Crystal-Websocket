import { constants } from "node:fs";
import { access, readFile } from "node:fs/promises";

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

// Retry function for file operations
async function retryOperation<T>(operation: () => Promise<T>, maxRetries: number = 3, delay: number = 100): Promise<T> {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await operation();
        } catch (error) {
            if (i === maxRetries - 1) {
                throw error;
            }
            // Wait before retrying
            await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
        }
    }
    throw new Error('Max retries exceeded');
}

export async function readJSON<T = any>(filePath: string): Promise<T | null> {
    try {
        // Try to read the main file with retry logic
        const fileData = await retryOperation(async () => {
            // Check if main file exists
            await access(filePath, constants.F_OK);
            return await readFile(filePath, "utf8");
        });

        const parsed = JSON.parse(fileData);

        // Validate the parsed data
        if (validateJSON(parsed)) {
            return parsed as T;
        } else {
            console.error(`Invalid JSON data structure in ${filePath}`);
            throw new Error("Invalid JSON data structure");
        }

    } catch (error) {
        // If main file doesn't exist or is corrupted, try backup
        if (error instanceof Error && error.message.includes("Invalid JSON data structure")) {
            console.debug(`${filePath} has invalid structure, attempting backup recovery...`);
        } else {
            console.debug(`${filePath} not accessible, attempting backup recovery...`);
        }

        try {
            // Try to read from backup with retry logic
            const backupData = await retryOperation(async () => {
                await access(filePath + ".backup", constants.F_OK);
                return await readFile(filePath + ".backup", "utf8");
            });

            const parsed = JSON.parse(backupData);

            if (validateJSON(parsed)) {
                console.debug(`Successfully recovered ${filePath} from backup`);
                return parsed as T;
            } else {
                console.error(`Backup file for ${filePath} also has invalid structure`);
            }

        } catch (backupError) {
            console.error(`Backup file for ${filePath} not accessible or invalid:`, backupError);
        }

        console.error(`Error reading ${filePath}: `, error);
        return null;
    }
}

// Recovery function to restore from backup if needed
export async function recoverFromBackup<T = any>(filePath: string): Promise<T | null> {
    try {
        const backupData = await readFile(filePath + ".backup", "utf-8");
        const parsed = JSON.parse(backupData);

        if (validateJSON(parsed)) {
            console.debug(`Recovered ${filePath} from backup`);
            return parsed as T;
        }
    } catch (error) {
        console.error(`Failed to recover ${filePath} from backup:`, error);
    }
    return null;
}