import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import fs from "fs/promises"
import fsSync from "fs"
import os from "os"
import path from "path"

import { buildSite } from "../../src/build/index.js"

const CONFIG = 'export default { site: { title: "Test Site", url: "https://example.com" } };\n'

const DEFAULT_LAYOUT = "<html><body>{% block body %}<main>{{ content | safe }}</main>{% endblock %}</body></html>\n"
const POST_LAYOUT = '{% extends "default.njk" %}{% block body %}<article>{{ content | safe }}</article>{% endblock %}\n'

// Writes a project into a new temp folder. `files` maps paths relative to the project root to their contents.
async function makeProject(files: Record<string, string>): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-layouts-"))

    for (const [file, contents] of Object.entries({ "sitemd.config.js": CONFIG, ...files })) {
        await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true })
        await fs.writeFile(path.join(root, file), contents, "utf-8")
    }

    return root
}

// Builds the project the test points process.cwd() at and returns the error the build fails with.
async function buildError(): Promise<Error> {
    const error = await buildSite({ dev: false }).then(() => null, (thrown: unknown) => thrown)
    expect(error).toBeInstanceOf(Error)
    return error as Error
}

describe("Optional layout folders and missing layouts", () => {
    let root: string | null = null

    function useProject(projectRoot: string) {
        root = projectRoot
        vi.spyOn(process, "cwd").mockReturnValue(projectRoot)
        return projectRoot
    }

    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {})
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    afterEach(async () => {
        vi.restoreAllMocks()
        if (root) {
            await fs.rm(root, { recursive: true, force: true })
            root = null
        }
    })

    it("builds a project that keeps all of its layouts in layouts/ and has no theme/", async () => {
        const project = useProject(await makeProject({
            "layouts/default.njk": DEFAULT_LAYOUT,
            "layouts/post.njk": POST_LAYOUT,
            "content/index.md": "# Home\n",
            "content/post/index.md": "---\nlayout: post\n---\n# Post\n",
        }))

        await buildSite({ dev: false })

        expect(fsSync.existsSync(path.join(project, "theme"))).toBe(false)
        expect(await fs.readFile(path.join(project, "_site", "index.html"), "utf-8")).toContain("<main><h1>Home</h1></main>")
        expect(await fs.readFile(path.join(project, "_site", "post", "index.html"), "utf-8")).toContain("<article><h1>Post</h1></article>")
    })

    it("builds a project that takes all of its layouts from the theme and has no layouts/", async () => {
        const project = useProject(await makeProject({
            "theme/layouts/default.njk": DEFAULT_LAYOUT,
            "content/index.md": "# Home\n",
        }))

        await buildSite({ dev: false })

        expect(await fs.readFile(path.join(project, "_site", "index.html"), "utf-8")).toContain("<main><h1>Home</h1></main>")
    })

    it.each([
        { theme: "no theme/", emptyTheme: false },
        { theme: "an empty theme/", emptyTheme: true },
    ])("names the missing layout, the folders searched and addtheme when no folder has default.njk ($theme)", async ({ emptyTheme }) => {
        const project = useProject(await makeProject({ "content/index.md": "# Home\n" }))
        if (emptyTheme) {
            await fs.mkdir(path.join(project, "theme"))
        }

        const error = await buildError()

        expect(error.message).toContain("COULD NOT FIND LAYOUT default.njk.")
        expect(error.message).toContain(`SEARCHED ${path.join(project, "layouts")} AND ${path.join(project, "theme", "layouts")}.`)
        expect(error.message).toContain("sitemd addtheme <theme>")
        expect(error.message).not.toContain("INTERNAL ERROR")
    })

    it("names the layout that extends a missing one", async () => {
        const project = useProject(await makeProject({
            "layouts/post.njk": POST_LAYOUT,
            "content/index.md": "---\nlayout: post\n---\n# Home\n",
        }))

        const error = await buildError()

        expect(error.message).toContain("COULD NOT FIND LAYOUT default.njk (NEEDED BY post.njk).")
        expect(error.message).toContain(`SEARCHED ${path.join(project, "layouts")} AND ${path.join(project, "theme", "layouts")}.`)
    })

    it("still fails when a layouts folder exists but can't be read", async () => {
        const project = useProject(await makeProject({
            "layouts/default.njk": DEFAULT_LAYOUT,
            "content/index.md": "# Home\n",
            // A file where the theme's layouts folder should be makes readdir fail with ENOTDIR on every OS
            "theme/layouts": "not a folder",
        }))

        const error = await buildError()

        expect(error.message).toContain(`COULD NOT READ THE LAYOUTS FOLDER ${path.join(project, "theme", "layouts")}`)
        expect((error.cause as NodeJS.ErrnoException).code).toBe("ENOTDIR")
    })
})
