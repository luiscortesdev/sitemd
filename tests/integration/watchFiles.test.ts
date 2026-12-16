import fs from "fs-extra"
import os from "os"
import path from "path"
import { setTimeout } from "node:timers/promises"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { watchFiles } from "../../src/dev/watchFiles.js"

describe("SiteMD file watcher", () => {
    let temporaryDir: string
    let root: string
    let watcher: Awaited<ReturnType<typeof watchFiles>> | undefined

    beforeEach(async () => {
        temporaryDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-watch-"))
        root = path.join(temporaryDir, ".hidden", "site (copy)")
        await fs.copy(path.resolve(__dirname, "../fixtures/basic-site"), root)
        watcher = undefined
    })

    afterEach(async () => {
        vi.restoreAllMocks()
        await watcher?.close()
        await fs.remove(temporaryDir)
    })

    it("reports file changes below a dot-prefixed parent with a project-relative path", async () => {
        vi.spyOn(process, "cwd").mockReturnValue(root)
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

    it("goes quiet after a watched content directory is deleted", async () => {
        vi.spyOn(process, "cwd").mockReturnValue(root)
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
