import fs from "fs/promises"
import fsSync from "fs"
import path from "path"
import { chalkStderr } from "chalk"
import { fileURLToPath } from "url"

import { loadConfig, saveConfig } from "../config/index.js"
import { directoryEmpty, logger } from "../utils/index.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const themesRoot = path.join(__dirname, "../templates/themes")

export function themeDirFor(theme: string) {
    return path.join(themesRoot, theme)
}

export async function availableThemes(): Promise<string[]> {
    try {
        const entries = await fs.readdir(themesRoot, { withFileTypes: true })
        return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
    } catch {
        return []
    }
}

export async function themeExists(theme: string) {
    const themes = await availableThemes()
    return themes.includes(theme)
}

export async function initTheme(theme: string) {
    const config = await loadConfig()
    const themeDir = themeDirFor(theme)
    const destinationDir = path.join(process.cwd(), config.themeDir)
    
    if (!(await themeExists(theme))) {
        const themes = await availableThemes()
        logger.error(`${theme} DOES NOT EXIST IN ${themeDir}! PLEASE ENTER A VALID THEME!`)
        if (themes.length > 0) {
            logger.info(`AVAILABLE THEMES: ${themes.join(", ")}`)
        }

        throw new Error(`THEME ${theme} COULD NOT BE FOUND.`)
    }

    if (fsSync.existsSync(destinationDir)) {
        logger.error(`A THEME FOLDER ALREADY EXISTS AT ${destinationDir}!\n`, chalkStderr.blueBright(`RUN 'sitemd addtheme' `), ` TO ADD A THEME TO AN EXISTING SITEMD PROJECT OR TO SWITCH THEMES.`)      

        throw new Error("THEME FOLDER ALREADY EXISTS.")
    }

    await fs.cp(
        themeDir,
        destinationDir,
        { recursive: true, errorOnExist: true }
    )
    
    // If the theme has content, we copy it to the user's content folder.
    const contentPath = path.join(themeDir, "content")
    const userContentDir = path.join(process.cwd(), "content")
    
    if (fsSync.existsSync(contentPath)) {
        if (await directoryEmpty(userContentDir) === false) {
            logger.warning("THE THEME YOU ARE TRYING TO INITIALIZE HAS A DEFAULT CONTENT FOLDER.\n")
            logger.info("HOWEVER, YOUR PROJECT'S CONTENT FOLDER CONTAINS FILES.")
            logger.notice("TO PREVENT CONTENT LOSS, THE THEME'S CONTENT FOLDER HAS BEEN KEPT IN THE THEME FOLDER.\n")
        }

        if (await directoryEmpty(userContentDir) === true) {
            await fs.cp(contentPath, userContentDir, { recursive: true })
            await fs.rm(path.join(destinationDir, "content"), { recursive: true })
        }

    }

    config.theme = theme
    await saveConfig(process.cwd(), config)
}