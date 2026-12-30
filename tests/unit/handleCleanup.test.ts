import path from "path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ deleteCache: vi.fn(), deleteOutput: vi.fn() }))

vi.mock("../../src/cleanup/deleteCache.js", () => ({ deleteCache: mocks.deleteCache }))
vi.mock("../../src/cleanup/deleteOutput.js", () => ({ deleteOutput: mocks.deleteOutput }))

import { handleCleanup } from "../../src/cleanup/handleCleanup.js"

const originalDir = process.cwd()

describe("handleCleanup", () => {
    beforeEach(() => {
        process.chdir(path.resolve(__dirname, "../fixtures/basic-site"))
        mocks.deleteCache.mockReset()
        mocks.deleteOutput.mockReset()
    })

    afterEach(() => {
        process.chdir(originalDir)
    })

    it("resolves only after the cache entry of a deleted layout is gone", async () => {
        let saved = false
        mocks.deleteCache.mockImplementation(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20))
            saved = true
        })

        await handleCleanup(path.join("layouts", "default.njk"))

        expect(mocks.deleteCache).toHaveBeenCalledWith("default.njk", "layouts", "default.njk")
        expect(saved).toBe(true)
        expect(mocks.deleteOutput).not.toHaveBeenCalled()
    })

    it("resolves only after the built page of a deleted source is removed", async () => {
        let removed = false
        mocks.deleteOutput.mockImplementation(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20))
            removed = true
        })

        await handleCleanup(path.join("content", "blog", "index.md"))

        expect(mocks.deleteOutput).toHaveBeenCalledWith(path.join("content", "blog", "index.md"))
        expect(removed).toBe(true)
        expect(mocks.deleteCache).not.toHaveBeenCalled()
    })
})
