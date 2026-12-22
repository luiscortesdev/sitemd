import fs from "fs/promises"
import fsSync from "fs"
import path from "path"
import { chalkStderr } from "chalk"

import { loadConfig, saveConfig } from "../config/index.js"
import { availableThemes, themeDirFor, themeExists } from "../theme/themes.js"
import { directoryEmpty, logger } from "../utils/index.js"

export { availableThemes, themeDirFor, themeExists }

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
    const userContentDir = path.join(process.cwd(), config.contentDir)
    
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
