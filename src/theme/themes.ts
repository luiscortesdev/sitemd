import fs from "fs/promises"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const themesRoot = path.join(__dirname, "../templates/themes")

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
    if (typeof theme !== "string" || theme.length === 0) {
        return false
    }

    const themes = await availableThemes()
    return themes.includes(theme)
}
