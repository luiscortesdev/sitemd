import fs from "fs/promises"
import path from "path";
import inquirer from "inquirer";

import { loadConfig, saveConfig } from "../config/index.js";
import { availableThemes, themeDirFor, themeExists } from "./themes.js";
import { clearFolder, logger } from "../utils/index.js";

export async function runAddTheme(theme: string) {
    const root = process.cwd()
    const config = await loadConfig()

    if (!(await themeExists(theme))) {
        const themes = await availableThemes()

        if (typeof theme !== "string" || theme.length === 0) {
            logger.error("NO THEME GIVEN. PLEASE PROVIDE A THEME NAME!")
        } else {
            logger.error(`COULD NOT FIND ${theme} THEME. ENSURE IT EXISTS!`)
        }

        if (themes.length > 0) {
            logger.info(`AVAILABLE THEMES: ${themes.join(", ")}`)
        }

        process.exit(1)
    }

    const requestedThemePath = themeDirFor(theme)

    const answer = await inquirer.prompt(
        [
            {
                type: "confirm",
                name: "rewriteTheme",
                message: `ARE YOU SURE YOU WANT TO REPLACE YOUR CURRENT THEME ${config.theme} WITH ${theme}? ANY LOCAL EDITS INSIDE THE THEME FOLDER WILL BE LOST.`,
                default: false,
            }
        ],
    )

    if (answer.rewriteTheme !== true) {
        return
    }

    const userThemePath = path.join(root, config.themeDir)

    await clearFolder(userThemePath)

    await fs.cp(requestedThemePath, path.join(root, config.themeDir), { recursive: true })

    config.theme = theme

    await saveConfig(root, config)

    logger.success(`SUCCESSFULLY ADDED THE ${theme} THEME TO YOUR PROJECT!`)
    logger.info("THE CONTENT FOLDER WAS KEPT IN THE THEME FOLDER TO PREVENT CONTENT LOSS!")
}
