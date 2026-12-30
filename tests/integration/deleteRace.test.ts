import os from "os"
import path from "path"
import fs from "fs-extra"
import { it, expect, vi } from "vitest"

import { runDev } from "../../src/dev/runDev.js"
import { loadCache } from "../../src/cache/index.js"

it("ends with a cache that matches the files after deletions and saves land together", async () => {
    const originalDir = process.cwd()
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-delete-race-"))
    let dev: Awaited<ReturnType<typeof runDev>> | undefined

    try {
        process.chdir(root)
        await fs.writeFile("sitemd.config.js", 'export default { site: { title: "Test", url: "http://localhost" }, dev: { port: 3127 } }')
        await fs.outputFile("layouts/local.njk", "<body>{{ title }}</body>")
        for (const name of ["one", "two", "three", "four"]) {
            await fs.outputFile(`content/${name}/index.md`, `---\ntitle: ${name}\nlayout: local\n---\n`)
        }

        dev = await runDev()
        const address = dev.server.address()
        if (!address || typeof address === "string") throw new Error("Missing dev server port")
        const get = async (url: string) => (await fetch(`http://127.0.0.1:${address.port}${url}`)).text()
        const waitFor = async (url: string, text: string) => {
            await vi.waitFor(async () => expect(await get(url)).toContain(text), { timeout: 3000 })
        }

        for (const name of ["one", "two", "three", "four"]) {
            await waitFor(`/${name}/`, name)
        }

        // Deletions and saves interleaved with no gap, the way an editor and a script do it.
        await fs.unlink("content/two/index.md")
        await fs.writeFile("content/one/index.md", "---\ntitle: one edited\nlayout: local\n---\n")
        await fs.unlink("content/four/index.md")
        await fs.writeFile("content/three/index.md", "---\ntitle: three edited\nlayout: local\n---\n")

        await waitFor("/one/", "one edited")
        await waitFor("/three/", "three edited")

        // Every page the cache knows about is on disk, and no deleted page is left in it.
        const cache = await loadCache()
        const cached = Object.keys(cache.pages)
        for (const page of cached) {
            expect(await fs.pathExists(page)).toBe(true)
        }
        expect(cached.some(page => page.includes("two"))).toBe(false)
        expect(cached.some(page => page.includes("four"))).toBe(false)
        expect(await fs.pathExists("_site/two/index.html")).toBe(false)
        expect(await fs.pathExists("_site/four/index.html")).toBe(false)

        // Let any queued cleanup finish before the watcher is closed and the folder removed.
        await new Promise(resolve => setTimeout(resolve, 300))
    } finally {
        if (dev) {
            const { watcher, server } = dev
            await watcher.close()
            await new Promise<void>(resolve => server.close(() => resolve()))
        }
        process.chdir(originalDir)
        await fs.remove(root)
    }
}, 20000)
