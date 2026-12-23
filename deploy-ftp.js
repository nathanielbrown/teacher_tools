import * as ftp from "basic-ftp";
import dotenv from "dotenv";
import { readdir, stat } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

/**
 * Recursively uploads a local directory to the current remote working directory,
 * explicitly removing existing remote entries so files are overwritten even on
 * FTP servers that reject direct overwrites or have file/directory collisions.
 *
 * @param {Pick<ftp.Client, "remove" | "uploadFrom" | "ensureDir" | "removeDir" | "cdup">} client
 * @param {string} localDirPath
 * @param {{ removeExisting?: boolean }} [options]
 * @returns {Promise<void>}
 */
export async function uploadDirWithOverwrite(client, localDirPath, options = {}) {
    const { removeExisting = true } = options;
    const names = await readdir(localDirPath);

    for (const name of names) {
        const fullPath = path.join(localDirPath, name);
        const stats = await stat(fullPath);

        if (stats.isFile()) {
            if (removeExisting) {
                await client.remove(name, true);
            }
            try {
                await client.uploadFrom(fullPath, name);
            } catch (err) {
                const ftpErr = /** @type {{ code?: number } | null} */ (err);
                if (removeExisting && ftpErr && typeof ftpErr.code === "number" && ftpErr.code >= 500) {
                    await client.removeDir(name).catch(() => {});
                    await client.uploadFrom(fullPath, name);
                } else {
                    throw err;
                }
            }
        } else if (stats.isDirectory()) {
            try {
                await client.ensureDir(name);
            } catch (err) {
                const ftpErr = /** @type {{ code?: number } | null} */ (err);
                if (ftpErr && typeof ftpErr.code === "number" && ftpErr.code >= 500) {
                    await client.remove(name, true);
                    await client.ensureDir(name);
                } else {
                    throw err;
                }
            }
            await uploadDirWithOverwrite(client, fullPath, { removeExisting });
            await client.cdup();
        }
    }
}

async function deploy() {
    const client = new ftp.Client();
    client.ftp.verbose = true;
    try {
        const host = process.env.FTP_HOST;
        const user = process.env.FTP_USER;
        const password = process.env.FTP_PASSWORD;

        if (!host || !user || !password) {
            console.error("Error: FTP_HOST, FTP_USER, and FTP_PASSWORD must be defined in the .env file.");
            process.exit(1);
        }

        console.log(`Connecting to FTP server at ${host}...`);
        await client.access({
            host: host,
            user: user,
            password: password,
            secure: process.env.FTP_SECURE === 'true',
            secureOptions: { rejectUnauthorized: false }
        });
        
        console.log("Connected successfully!");
        
        const remoteDir = process.env.FTP_REMOTE_DIR || '/';
        console.log(`Navigating to remote directory: ${remoteDir}`);
        await client.ensureDir(remoteDir);
        
        // Optional: clear remote directory before upload
        const shouldClearDir = process.env.FTP_CLEAR_DIR === 'true';
        if (shouldClearDir) {
            console.log("Clearing remote working directory...");
            await client.clearWorkingDir();
        }
        
        console.log("Uploading files from dist/ directory (overwriting existing files)...");
        await uploadDirWithOverwrite(client, "dist", { removeExisting: !shouldClearDir });
        
        console.log("Deployment to FTP complete!");
    } catch(err) {
        console.error("Deployment failed:", err);
        process.exit(1);
    } finally {
        client.close();
    }
}

const isDirectRun =
    process.argv[1] &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
    deploy();
}
