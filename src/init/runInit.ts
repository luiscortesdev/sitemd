import fsSync from "fs"
import path from "path"
import { fileURLToPath, pathToFileURL } from "url"

import { availableThemes, initTheme, themeExists } from "./initTheme.js"
import { initConfig } from "./initConfig.js"
import { initFolders } from "./initFolders.js"
import { loadConfig } from "../config/index.js"
import { logger } from "../utils/index.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** The folder `initTheme` copies the theme into, read from the core config `initConfig` is about
 * to write, so the check for one that already exists runs before anything is created (#134). */
async function configuredThemeDir(): Promise<string> {
    const configUrl = pathToFileURL(path.join(__dirname, "../templates/core/sitemd.config.js")).href
    const coreConfig = (await import(configUrl)).default ?? {}
    return coreConfig.themeDir ?? "theme"
}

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

    // Before the config, the folders or the theme are written: a folder that already carries one
    // is left exactly as it is, and nothing of a half-made project is left behind (#134).
    const themeDir = path.join(root, await configuredThemeDir())
    if (fsSync.existsSync(themeDir)) {
        logger.error(`A THEME FOLDER ALREADY EXISTS AT ${themeDir}!`)
        logger.info("RENAME OR REMOVE IT AND RUN 'sitemd init' AGAIN.")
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
