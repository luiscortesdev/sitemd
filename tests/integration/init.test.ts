import { describe, it, expect, vi, afterEach } from "vitest"
import fs from "fs/promises"
import fsSync from "fs"
import os from "os"
import path from "path"

import { runInit } from "../../src/init/runInit"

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
})
