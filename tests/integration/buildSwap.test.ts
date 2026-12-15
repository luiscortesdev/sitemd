import os from "os"
import path from "path"
import fs from "fs-extra"
import fsPromises from "fs/promises"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"

import { buildSite } from "../../src/build/index.js"

const fixturePath = path.resolve(__dirname, "../fixtures/basic-site")

async function setSiteDir(root: string, siteDir: string) {
    const configPath = path.join(root, "sitemd.config.js")
    const config = await fs.readFile(configPath, "utf-8")

    await fs.writeFile(configPath, config.replace(/"_siteDir": "[^"]*"/, `"_siteDir": "${siteDir}"`))
}

describe("The staged build is swapped into the site", () => {
    let tmpRoot: string
    let originalDir: string

    beforeEach(async () => {
        originalDir = process.cwd()
        tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-swap-"))

        await fs.copy(fixturePath, tmpRoot)
        await fs.remove(path.join(tmpRoot, "_site"))

        process.chdir(tmpRoot)
    })

    afterEach(async () => {
        vi.restoreAllMocks()
        process.chdir(originalDir)
        await fs.remove(tmpRoot)
    })

    it("keeps the output when _siteDir ends with a slash and the build runs twice", async () => {
        await setSiteDir(tmpRoot, "dist/")

        await buildSite({ dev: false })

        const indexPath = path.join(tmpRoot, "dist", "index.html")
        const firstBuild = await fs.readFile(indexPath, "utf-8")

        await buildSite({ dev: false })

        expect(await fs.pathExists(indexPath)).toBe(true)
        expect(await fs.readFile(indexPath, "utf-8")).toBe(firstBuild)
        expect(await fs.pathExists(path.join(tmpRoot, "dist.tmp"))).toBe(false)
        expect(await fs.pathExists(path.join(tmpRoot, "dist", ".tmp"))).toBe(false)
    })

    it("leaves the new build in _site.tmp when the swap fails part way", async () => {
        await buildSite({ dev: false })

        const siteDir = await fs.realpath(path.join(tmpRoot, "_site"))
        const originalCp = fsPromises.cp
        let copiedEntries = 0

        vi.spyOn(fsPromises, "cp").mockImplementation(async (src, dest, options) => {
            if (String(dest).startsWith(siteDir + path.sep)) {
                copiedEntries += 1

                if (copiedEntries === 2) {
                    throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" })
                }
            }

            return originalCp(src, dest, options)
        })

        await expect(buildSite({ dev: false })).rejects.toThrow()

        expect(await fs.pathExists(path.join(tmpRoot, "_site.tmp", "index.html"))).toBe(true)
        expect(await fs.pathExists(path.join(tmpRoot, "_site.tmp"))).toBe(true)
    })

    it("builds an empty _site when there are no pages and no public folder", async () => {
        await fs.remove(path.join(tmpRoot, "content", "index.md"))
        await fs.remove(path.join(tmpRoot, "content", "about"))
        await fs.remove(path.join(tmpRoot, "content", "blog"))
        await fs.remove(path.join(tmpRoot, "content", "directory"))
        await fs.remove(path.join(tmpRoot, "public"))

        await buildSite({ dev: false })

        const siteDir = await fs.realpath(path.join(tmpRoot, "_site"))

        expect(await fs.pathExists(siteDir)).toBe(true)
        expect(await fs.readdir(siteDir)).toEqual([])
        expect(await fs.pathExists(path.join(tmpRoot, "_site.tmp"))).toBe(false)
    })
})
