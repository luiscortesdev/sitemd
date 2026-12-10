import { describe, it, expect, vi, afterEach } from "vitest"
import fs from "fs/promises"
import fsSync from "fs"
import os from "os"
import path from "path"
import { pathToFileURL } from "url"

import inquirer from "inquirer"

import { runAddTheme } from "../../src/theme/runAddTheme.js"

vi.mock("inquirer", () => ({ default: { prompt: vi.fn() } }))

const promptMock = vi.mocked(inquirer.prompt)

async function readSavedConfig(root: string): Promise<{ theme?: string }> {
    const configUrl = `${pathToFileURL(path.join(root, "sitemd.config.js")).href}?t=${Date.now()}-${Math.random()}`
    const imported = await import(configUrl)
    return imported.default ?? imported
}

async function makeProject(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-addtheme-"))
    await fs.writeFile(
        path.join(dir, "sitemd.config.js"),
        'export default { site: { title: "Test Site", url: "https://example.com" }, themeDir: "theme", theme: "default" };\n',
        "utf-8",
    )
    await fs.mkdir(path.join(dir, "theme"))
    await fs.writeFile(path.join(dir, "theme", "marker.txt"), "keep me", "utf-8")
    return dir
}

describe("runAddTheme theme validation", () => {
    const originalDir = process.cwd()
    let tmpDir: string | null = null

    afterEach(async () => {
        process.chdir(originalDir)
        vi.restoreAllMocks()
        promptMock.mockReset()
        if (tmpDir) {
            await fs.rm(tmpDir, { recursive: true, force: true })
            tmpDir = null
        }
    })

    async function expectRejectedBeforePrompt(theme: string | undefined, expectedOutput: string[]) {
        tmpDir = await makeProject()
        process.chdir(tmpDir)

        const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
            throw new Error(`process.exit(${code})`)
        })
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})

        await expect(runAddTheme(theme as string)).rejects.toThrow("process.exit(1)")
        expect(exitSpy).toHaveBeenCalledWith(1)
        expect(promptMock).not.toHaveBeenCalled()

        const rendered = [...errorSpy.mock.calls, ...logSpy.mock.calls]
            .map((call) => call.join(" "))
            .join("\n")
        for (const expected of expectedOutput) {
            expect(rendered).toContain(expected)
        }

        // The user's theme folder and config are left exactly as they were.
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "marker.txt"))).toBe(true)
        expect(await readSavedConfig(tmpDir)).toMatchObject({ theme: "default" })
    }

    it("exits non-zero for a theme that does not exist, without touching the project", async () => {
        await expectRejectedBeforePrompt("minimla", ["COULD NOT FIND minimla THEME", "AVAILABLE THEMES", "default", "minimal"])
    })

    it("exits non-zero for a path that exists but is not a bundled theme", async () => {
        await expectRejectedBeforePrompt("../core", ["COULD NOT FIND ../core THEME", "AVAILABLE THEMES"])
    })

    it("exits non-zero when no theme is given", async () => {
        await expectRejectedBeforePrompt(undefined, ["NO THEME GIVEN", "AVAILABLE THEMES"])
    })

    it("copies a bundled theme once the user confirms", async () => {
        tmpDir = await makeProject()
        process.chdir(tmpDir)

        promptMock.mockResolvedValue({ rewriteTheme: true } as never)
        vi.spyOn(console, "log").mockImplementation(() => {})

        await runAddTheme("minimal")

        expect(promptMock).toHaveBeenCalledOnce()
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "layouts"))).toBe(true)
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "marker.txt"))).toBe(false)
        expect(await readSavedConfig(tmpDir)).toMatchObject({ theme: "minimal" })
    })

    it("leaves the project alone when the user declines", async () => {
        tmpDir = await makeProject()
        process.chdir(tmpDir)

        promptMock.mockResolvedValue({ rewriteTheme: false } as never)
        vi.spyOn(console, "log").mockImplementation(() => {})

        await runAddTheme("minimal")

        expect(promptMock).toHaveBeenCalledOnce()
        expect(fsSync.existsSync(path.join(tmpDir, "theme", "marker.txt"))).toBe(true)
        expect(await readSavedConfig(tmpDir)).toMatchObject({ theme: "default" })
    })

    it("defaults the replace prompt to No", async () => {
        tmpDir = await makeProject()
        process.chdir(tmpDir)

        promptMock.mockResolvedValue({ rewriteTheme: false } as never)
        vi.spyOn(console, "log").mockImplementation(() => {})

        await runAddTheme("minimal")

        expect(promptMock).toHaveBeenCalledWith([
            expect.objectContaining({ name: "rewriteTheme", default: false }),
        ])
    })
})
