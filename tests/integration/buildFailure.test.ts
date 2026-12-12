import os from "os"
import path from "path"
import fs from "fs-extra"
import { describe, it, expect, beforeEach, afterEach } from "vitest"

import { buildSite } from "../../src/build/index.js"

const fixturePath = path.resolve(__dirname, "../fixtures/basic-site")

describe("A build that fails keeps the last good site", () => {
    let tmpRoot: string
    let originalDir: string

    beforeEach(async () => {
        originalDir = process.cwd()
        tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-buildfail-"))

        await fs.copy(fixturePath, tmpRoot)
        await fs.remove(path.join(tmpRoot, "_site"))

        process.chdir(tmpRoot)
    })

    afterEach(async () => {
        process.chdir(originalDir)
        await fs.remove(tmpRoot)
    })

    it("leaves the previous _site untouched when a layout is missing", async () => {
        await buildSite({ dev: false })

        const indexPath = path.join(tmpRoot, "_site", "index.html")
        const builtIndex = await fs.readFile(indexPath, "utf-8")

        await fs.remove(path.join(tmpRoot, "theme", "layouts", "default.njk"))

        await expect(buildSite({ dev: false })).rejects.toThrow()

        expect(await fs.pathExists(indexPath)).toBe(true)
        expect(await fs.readFile(indexPath, "utf-8")).toBe(builtIndex)
        expect(await fs.pathExists(path.join(tmpRoot, "_site.tmp"))).toBe(false)
    })
})
