import fs from "fs/promises"
import fsSync from "fs"
import path from "path"

import { logger } from "../utils/index.js"

export async function initFolders(folders: string[]) {
    const root = process.cwd()

    for (const folder of folders) {
        const folderDir = path.join(root, folder)

        if (!fsSync.existsSync(folderDir)) {
            await fs.mkdir(folderDir)
            logger.success(`CREATED ${folder.toUpperCase()} DIRECTORY!`)
        } else {
            logger.notice(`${folder.toUpperCase()} DIRECTORY EXISTS. SKIPPING...`)
        }
    }
}
