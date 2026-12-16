import os from "os"
import path from "path"
import fs from "fs-extra"
import { JSDOM } from "jsdom"
import { expect, it, vi } from "vitest"

import { build } from "../../src/commands/build.js"

it("builds same-origin pagination links when the collection is on the home page", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-pagination-"))
    try {
        await fs.copy(path.resolve(__dirname, "../fixtures/basic-site"), root)
        await fs.copyFile(path.join(root, "content", "directory", "index.md"), path.join(root, "content", "index.md"))
        await fs.writeFile(path.join(root, "layouts", "directory.njk"), `
            {% if pagination.prevUrl %}<a href="{{ pagination.prevUrl }}">Previous</a>{% endif %}
            {% if pagination.nextUrl %}<a href="{{ pagination.nextUrl }}">Next</a>{% endif %}
        `)
        vi.spyOn(process, "cwd").mockReturnValue(root)
        await build({ debug: false })

        async function links(...segments: string[]) {
            const html = await fs.readFile(path.join(root, "_site", ...segments, "index.html"), "utf8")
            const { document } = new JSDOM(html).window
            return Array.from(document.querySelectorAll("a[href]"), link => link.getAttribute("href"))
        }

        expect(await links()).toEqual(["/page/2"])
        expect(await links("page", "2")).toEqual(["/", "/page/3"])
        expect(await links("page", "3")).toContain("/page/2")
    } finally {
        vi.restoreAllMocks()
        await fs.remove(root)
    }
})
