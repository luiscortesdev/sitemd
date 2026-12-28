import os from "os"
import path from "path"
import fs from "fs-extra"
import { it, expect, vi } from "vitest"

import { runDev } from "../../src/dev/runDev.js"

it("rebuilds for a second save that lands a few milliseconds after the first", async () => {
    const originalDir = process.cwd()
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-rapid-save-"))
    let dev: Awaited<ReturnType<typeof runDev>> | undefined

    try {
        process.chdir(root)
        await fs.writeFile("sitemd.config.js", 'export default { site: { title: "Test", url: "http://localhost" }, dev: { port: 3126 } }')
        await fs.outputFile("layouts/local.njk", "<body>{{ title }}</body>")
        await fs.outputFile("content/index.md", "---\ntitle: First\nlayout: local\n---\n")

        dev = await runDev()
        const address = dev.server.address()
        if (!address || typeof address === "string") throw new Error("Missing dev server port")
        const get = async (url: string) => (await fetch(`http://127.0.0.1:${address.port}${url}`)).text()
        const waitFor = async (url: string, text: string) => {
            await vi.waitFor(async () => expect(await get(url)).toContain(text), { timeout: 3000 })
        }

        await waitFor("/", "First")

        // An editor save followed straight away by a formatter writing the same file.
        await fs.writeFile("content/index.md", "---\ntitle: Second\nlayout: local\n---\n")
        await new Promise(resolve => setTimeout(resolve, 20))
        await fs.writeFile("content/index.md", "---\ntitle: Third\nlayout: local\n---\n")

        await waitFor("/", "Third")
    } finally {
        if (dev) {
            const { watcher, server } = dev
            await watcher.close()
            await new Promise<void>(resolve => server.close(() => resolve()))
        }
        process.chdir(originalDir)
        await fs.remove(root)
    }
}, 15000)
