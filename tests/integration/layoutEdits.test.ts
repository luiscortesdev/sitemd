import os from "os"
import path from "path"
import fs from "fs-extra"
import matter from "gray-matter"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { buildSite } from "../../src/build/index.js"

const originalDir = process.cwd()
const fixture = path.join(originalDir, "tests", "fixtures", "basic-site")

// gray-matter remembers the files it has parsed, which a restarted dev server would not.
// clearCache is missing from its type definitions.
const forgetParsedFiles = (matter as unknown as { clearCache: () => void }).clearCache

describe("Editing a layout in dev mode", () => {
    let root: string

    beforeEach(async () => {
        root = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-layout-edits-"))
        await fs.copy(fixture, root)
        process.chdir(root)
    })

    afterEach(async () => {
        process.chdir(originalDir)
        await fs.remove(root)
    })

    it("keeps the layout's pages in collections.all", async () => {
        await fs.outputFile("layouts/home.njk", "{% for page in collections.all %}<li>{{ page.title }}</li>{% endfor %}")
        await fs.outputFile("layouts/post.njk", "Version 1")
        await fs.outputFile("content/index.md", "---\ntitle: Home\nlayout: home\nusesCollections: [all]\n---\n")
        await fs.outputFile("content/post/index.md", "---\ntitle: Kept post\nlayout: post\ncollections: [blog]\n---\n")
        await buildSite({ dev: true })

        forgetParsedFiles()
        await fs.outputFile("layouts/post.njk", "Version 2")

        // The first build re-parses and caches the post; the second one reads that cache entry.
        await buildSite({ dev: true })
        await buildSite({ dev: true })

        const home = await fs.readFile(path.join(".sitemd", "output", "index.html"), "utf-8")
        expect(home).toContain("<li>Kept post</li>")
    })
})
