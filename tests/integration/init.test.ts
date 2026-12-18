import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import fs from "fs/promises"
import fsSync from "fs"
import os from "os"
import path from "path"
import { pathToFileURL } from "url"

import { init } from "../../src/commands/index.js"
import { runInit } from "../../src/init/runInit.js"

async function readSavedConfig(root: string): Promise<{ theme?: string }> {
    const configUrl = `${pathToFileURL(path.join(root, "sitemd.config.js")).href}?t=${Date.now()}-${Math.random()}`
    const imported = await import(configUrl)
    return imported.default ?? imported
}

describe("runInit theme validation", () => {
    const originalDir = process.cwd()
    let tmpDir: string | null = null

    afterEach(async () => {
        process.chdir(originalDir)
        vi.restoreAllMocks()
        if (tmpDir) {
            await fs.rm(tmpDir, { recursive: true, force: true })
            tmpDir = null
        }
    })

    it("exits non-zero with no project files on an unknown theme, then a later init with a valid theme succeeds", async () => {
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-init-"))
        process.chdir(tmpDir)

        const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
            throw new Error(`process.exit(${code})`)
        })
        vi.spyOn(console, "log").mockImplementation(() => {})
        vi.spyOn(console, "error").mockImplementation(() => {})

        // Unknown theme: non-zero exit, and no half-initialized project left behind.
        await expect(runInit({ theme: "minimla" })).rejects.toThrow("process.exit(1)")
        expect(exitSpy).toHaveBeenCalledWith(1)
        for (const entry of ["layouts", "public", "content", "theme", "sitemd.config.js"]) {
            expect(fsSync.existsSync(path.join(tmpDir, entry))).toBe(false)
        }

        // A later init with a valid theme succeeds in the same directory.
        await runInit({ theme: "default" })
        for (const entry of ["layouts", "public", "content", "theme", "sitemd.config.js"]) {
            expect(fsSync.existsSync(path.join(tmpDir, entry))).toBe(true)
        }
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "layouts"))).toBe(true)
    })

    it("leaves a folder that already has a theme/ untouched, then a later init with it removed succeeds", async () => {
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-init-"))
        process.chdir(tmpDir)
        await fs.mkdir(path.join(tmpDir, "theme"))
        await fs.writeFile(path.join(tmpDir, "theme", "keep.txt"), "mine")

        const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
            throw new Error(`process.exit(${code})`)
        })
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})

        // A theme folder already there: non-zero exit, and no project files created beside it.
        await expect(runInit({ theme: "default" })).rejects.toThrow("process.exit(1)")
        expect(exitSpy).toHaveBeenCalledWith(1)
        for (const entry of ["layouts", "public", "content", "sitemd.config.js"]) {
            expect(fsSync.existsSync(path.join(tmpDir, entry))).toBe(false)
        }
        expect(await fs.readdir(path.join(tmpDir, "theme"))).toEqual(["keep.txt"])

        const rendered = [...errorSpy.mock.calls, ...logSpy.mock.calls]
            .map((call) => call.join(" "))
            .join("\n")
        expect(rendered).toContain("A THEME FOLDER ALREADY EXISTS")
        expect(rendered).toContain("RENAME OR REMOVE IT")
        // addtheme needs a config, which a failed init leaves none of, so it is not the advice here.
        expect(rendered).not.toContain("addtheme")

        // With the folder gone, the same init finishes the job and copies the starter content.
        await fs.rm(path.join(tmpDir, "theme"), { recursive: true })
        await runInit({ theme: "default" })
        for (const entry of ["layouts", "public", "content", "theme", "sitemd.config.js"]) {
            expect(fsSync.existsSync(path.join(tmpDir, entry))).toBe(true)
        }
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "layouts", "default.njk"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir, "content", "index.md"))).toBe(true)
    })

    it("rejects a path that exists but is not a bundled theme and lists the bundled themes", async () => {
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-init-"))
        process.chdir(tmpDir)

        const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
            throw new Error(`process.exit(${code})`)
        })
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})

        // "../core" resolves to templates/core, which exists but is not a bundled theme.
        await expect(runInit({ theme: "../core" })).rejects.toThrow("process.exit(1)")
        expect(exitSpy).toHaveBeenCalledWith(1)
        for (const entry of ["layouts", "public", "content", "theme", "sitemd.config.js"]) {
            expect(fsSync.existsSync(path.join(tmpDir, entry))).toBe(false)
        }

        const rendered = [...errorSpy.mock.calls, ...logSpy.mock.calls]
            .map((call) => call.join(" "))
            .join("\n")
        expect(rendered).toContain("../core")
        expect(rendered).toContain("AVAILABLE THEMES")
        expect(rendered).toContain("default")
        expect(rendered).toContain("minimal")
    })
})

describe("sitemd init integration tests", () => {
    const originalCwd = process.cwd()
    let tmpDir: string | null = null

    beforeEach(async () => {
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-init-"))
        process.chdir(tmpDir)
        vi.spyOn(console, "log").mockImplementation(() => {})
        vi.spyOn(console, "warn").mockImplementation(() => {})
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    afterEach(async () => {
        process.chdir(originalCwd)
        vi.restoreAllMocks()
        if (tmpDir) {
            await fs.rm(tmpDir, { recursive: true, force: true })
            tmpDir = null
        }
    })

    it("initializes a fresh folder with the default theme", async () => {
        await init({ theme: "default" })

        expect(fsSync.existsSync(path.join(tmpDir!, "layouts"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir!, "public"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir!, "content", "index.md"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "layouts", "default.njk"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "content"))).toBe(false)
        expect(fsSync.existsSync(path.join(tmpDir!, "sitemd.config.js"))).toBe(true)
    })

    it("copies starter content into empty content/ and removes theme/content for the minimal theme", async () => {
        await init({ theme: "minimal" })

        expect(fsSync.existsSync(path.join(tmpDir!, "content", "index.md"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "content"))).toBe(false)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "layouts", "default.njk"))).toBe(true)

        const config = await readSavedConfig(tmpDir!)
        expect(config.theme).toBe("minimal")
    })

    it("preserves existing user files in non-empty content/ and keeps theme/content intact", async () => {
        const userContentDir = path.join(tmpDir!, "content")
        const userPagePath = path.join(userContentDir, "index.md")
        const userContent = "# Custom User Home\n"

        await fs.mkdir(userContentDir, { recursive: true })
        await fs.writeFile(userPagePath, userContent, "utf-8")

        await init({ theme: "minimal" })

        expect(await fs.readFile(userPagePath, "utf-8")).toBe(userContent)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "content", "index.md"))).toBe(true)

        const config = await readSavedConfig(tmpDir!)
        expect(config.theme).toBe("minimal")
    })

    it("does not modify an already-initialized project when rerun", async () => {
        await init({ theme: "minimal" })

        const configPath = path.join(tmpDir!, "sitemd.config.js")
        const userPagePath = path.join(tmpDir!, "content", "index.md")
        const themeLayoutPath = path.join(tmpDir!, "theme", "layouts", "default.njk")
        const originalLayout = await fs.readFile(themeLayoutPath, "utf-8")
        const customPage = "# Edited After Init\n"
        const customConfig = (await fs.readFile(configPath, "utf-8")) + "\n// custom user comment\n"

        await fs.writeFile(userPagePath, customPage, "utf-8")
        await fs.writeFile(configPath, customConfig, "utf-8")

        await init({ theme: "default" })

        expect(await fs.readFile(userPagePath, "utf-8")).toBe(customPage)
        expect(await fs.readFile(configPath, "utf-8")).toBe(customConfig)
        expect(await fs.readFile(themeLayoutPath, "utf-8")).toBe(originalLayout)
        expect(fsSync.existsSync(path.join(tmpDir!, "theme", "content"))).toBe(false)
    })

    it("preserves an initialized project that no longer has a theme directory", async () => {
        await init({ theme: "default" })

        const configPath = path.join(tmpDir!, "sitemd.config.js")
        const contentPath = path.join(tmpDir!, "content", "index.md")
        const themePath = path.join(tmpDir!, "theme")
        const config = (await fs.readFile(configPath, "utf-8")) + "\n// keep this comment\n"
        const content = "# My site\n"

        await fs.writeFile(configPath, config)
        await fs.writeFile(contentPath, content)
        await fs.rm(themePath, { recursive: true })
        await init({ theme: "minimal" })

        expect(await fs.readFile(configPath, "utf-8")).toBe(config)
        expect(await fs.readFile(contentPath, "utf-8")).toBe(content)
        expect(fsSync.existsSync(themePath)).toBe(false)
    })
})
