import os from "os"
import path from "path"
import fs from "fs-extra"
import { JSDOM } from "jsdom"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { build } from "../../src/commands/build.js"

describe("Pagination on the home page", () => {
    const originalDir = process.cwd()

    let tmpRoot: string

    beforeEach(async () => {
        tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-pagination-"))
        await fs.copy(path.resolve(__dirname, "../fixtures/basic-site"), tmpRoot)
        await fs.copyFile(path.join(tmpRoot, "content", "directory", "index.md"), path.join(tmpRoot, "content", "index.md"))

        process.chdir(tmpRoot)
    })

    afterEach(async () => {
        process.chdir(originalDir)
        await fs.remove(tmpRoot)
    })

    // Returns the links matching the selector on a page of the built site
    async function links(selector: string, ...segments: string[]) {
        const html = await fs.readFile(path.join(tmpRoot, "_site", ...segments, "index.html"), "utf-8")
        const { document } = new JSDOM(html).window
        return Array.from(document.querySelectorAll(selector), link => link.getAttribute("href"))
    }

    it("builds same-origin links from prevUrl and nextUrl", async () => {
        await fs.writeFile(path.join(tmpRoot, "layouts", "directory.njk"), `
            {% if pagination.prevUrl %}<a href="{{ pagination.prevUrl }}">Previous</a>{% endif %}
            {% if pagination.nextUrl %}<a href="{{ pagination.nextUrl }}">Next</a>{% endif %}
        `)
        await build({ debug: false })

        expect(await links("a")).toEqual(["/page/2"])
        expect(await links("a", "page", "2")).toEqual(["/", "/page/3"])
        expect(await links("a", "page", "3")).toEqual(["/page/2", "/page/4"])
    })

    it("builds same-origin links in a layout that uses baseUrl", async () => {
        // The fixture's own directory layout builds its links from baseUrl
        await build({ debug: false })

        expect(await links("#posts > nav > a")).toEqual(["/page/2"])
        expect(await links("#posts > nav > a", "page", "2")).toEqual(["/", "/page/3"])
        expect(await links("#posts > nav > a", "page", "3")).toEqual(["/page/2", "/page/4"])
    })
})
