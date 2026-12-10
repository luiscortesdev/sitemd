import fs from "node:fs/promises"
import fsSync from "node:fs"
import path from "node:path"
import { setImmediate } from "node:timers/promises"
import { afterEach, describe, expect, it, vi } from "vitest"

import { initFolders } from "../../src/init/initFolders.js"

describe("initFolders", () => {
    afterEach(() => vi.restoreAllMocks())

    it("waits for a missing folder to be created", async () => {
        vi.spyOn(fsSync, "existsSync").mockReturnValueOnce(false)
        const creation = Promise.withResolvers<string | undefined>()
        const mkdir = vi.spyOn(fs, "mkdir").mockReturnValueOnce(creation.promise)
        let finished = false
        const initialization = initFolders(["content"]).then(() => {
            finished = true
        })

        await setImmediate()
        const finishedBeforeCreation = finished
        creation.resolve(undefined)
        await initialization

        expect(mkdir).toHaveBeenCalledWith(path.join(process.cwd(), "content"))
        expect(finishedBeforeCreation).toBe(false)
    })

    it("propagates a directory creation error to the caller", async () => {
        vi.spyOn(fsSync, "existsSync").mockReturnValueOnce(false)
        const error = new Error("Could not create content directory")
        vi.spyOn(fs, "mkdir").mockRejectedValueOnce(error)

        await expect(initFolders(["content"])).rejects.toBe(error)
    })
})
