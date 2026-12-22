import fs from "fs-extra"
import os from "os"
import path from "path"
import { setTimeout } from "node:timers/promises"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { watchFiles } from "../../src/dev/watchFiles.js"

describe("SiteMD file watcher", () => {
    const originalDir = process.cwd()

    let temporaryDir: string
    let root: string
    let watcher: Awaited<ReturnType<typeof watchFiles>> | undefined

    beforeEach(async () => {
        temporaryDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-watch-"))
        root = path.join(temporaryDir, ".hidden", "site (copy)")
        await fs.copy(path.resolve(__dirname, "../fixtures/basic-site"), root)
        watcher = undefined

        process.chdir(root)
    })

    afterEach(async () => {
        await watcher?.close()
        process.chdir(originalDir)
        await fs.remove(temporaryDir)
    })

    it("reports file changes below a dot-prefixed parent with a project-relative path", async () => {
        const onChange = vi.fn(async () => {})
        const onDeletion = vi.fn(async () => {})
        watcher = await watchFiles(onChange, onDeletion)

        const relativeFile = path.join("content", "index.md")
        const file = path.join(root, relativeFile)
        await fs.appendFile(file, "\nA watched change.\n")
        await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
        await fs.unlink(file)
        await vi.waitFor(() => expect(onDeletion).toHaveBeenCalledWith(relativeFile))
    })

    it("watches nested input folders without watching siblings or generated files", async () => {
        await fs.writeFile("sitemd.config.js", `
            export default {
                site: { title: "Test", url: "http://localhost" },
                themeDir: "assets/theme"
            }
        `)
        const ignored = ["assets/theme-copy", "assets/other", ".sitemd", "content/dist", "content/node_modules", "_site"]
        for (const dir of ["assets/theme", ...ignored]) {
            await fs.outputFile(path.join(dir, "file.txt"), "test")
        }
        watcher = await watchFiles(async () => {}, async () => {})
        const watched = watcher.getWatched()
        expect(watched[path.join("assets", "theme")]).toContain("file.txt")
        for (const dir of ignored) {
            expect(watched[path.normalize(dir)]).toBeUndefined()
        }
    })

    it("goes quiet after a watched content directory is deleted", async () => {
        watcher = await watchFiles(async () => {}, async () => {})
        const relativeDir = path.join("content", "directory")
        const removed: string[] = []
        watcher.on("unlinkDir", (directory) => removed.push(directory))

        const rawEvent = vi.fn()
        watcher.on("raw", rawEvent)
        await fs.remove(path.join(root, relativeDir))
        await vi.waitFor(() => expect(removed).toContain(relativeDir))
        await setTimeout(150)
        rawEvent.mockClear()
        await setTimeout(350)
        expect(rawEvent).not.toHaveBeenCalled()
    })
})
