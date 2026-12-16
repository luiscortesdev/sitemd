import fsSync from "fs"
import path from "path"

import { availableThemes, initTheme, themeExists } from "./initTheme.js"
import { initConfig } from "./initConfig.js"
import { initFolders } from "./initFolders.js"
import { loadConfig } from "../config/index.js"
import { logger } from "../utils/index.js"

export async function runInit(options: { theme: string }) {
    const root = process.cwd()

    if (fsSync.existsSync(path.join(root, "sitemd.config.js"))) {
        logger.notice("PROJECT IS ALREADY INITIALIZED!")
        logger.info("USE sitemd addtheme <theme> TO ADD A THEME.")
        return
    }

    if (!(await themeExists(options.theme))) {
        const themes = await availableThemes()
        logger.error(`THEME ${options.theme} COULD NOT BE FOUND. PLEASE ENTER A VALID THEME!`)
        if (themes.length > 0) {
            logger.info(`AVAILABLE THEMES: ${themes.join(", ")}`)
        }
        process.exit(1)
    }

    logger.process("INITIALIZING PROJECT...")
    
    try {
        await initConfig()
        const { layoutsDir, publicDir, contentDir } = await loadConfig(root)
        await initFolders([layoutsDir, publicDir, contentDir])
        await initTheme(options.theme)
    } catch (error) {
        if (error instanceof Error) {
            logger.error(error.message)
        }
        process.exit(1)
    }

    logger.success("PROJECT INITIALIZED!")
}
