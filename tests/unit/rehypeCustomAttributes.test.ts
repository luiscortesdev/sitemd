import { describe, it, expect } from "vitest"
import rehypeRaw from "rehype-raw"
import rehypeStringify from "rehype-stringify"
import remarkGfm from "remark-gfm"
import remarkParse from "remark-parse"
import remarkRehype from "remark-rehype"
import { unified } from "unified"

import { rehypeCustomAttributes } from "../../src/plugins/index.js"

// The same chain parsePage runs, so a result here is the html a page would be built with.
async function render(markdown: string): Promise<string> {
    const processor = unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkRehype, { allowDangerousHtml: true })
        .use(rehypeRaw)
        .use(rehypeCustomAttributes)
        .use(rehypeStringify)

    return String(await processor.process(markdown))
}

describe("rehypeCustomAttributes", () => {
    it("Keeps a fenced code block whose last line ends in a brace", async () => {
        const html = await render("```js\nfunction f() {\n  return 1\n}\n```")

        expect(html).toContain("function f() {\n  return 1\n}")
    })

    it("Keeps inline code that ends in a brace", async () => {
        const html = await render("Inline `const o = {a}` here")

        expect(html).toContain("<code>const o = {a}</code>")
        expect(html).toContain("here")
    })

    it("Keeps a css block whose last line ends in a brace", async () => {
        const html = await render("```css\nbody { color: red }\n```")

        expect(html).toContain("body { color: red }")
    })

    it("Keeps prose that ends in braces but is not an attribute block", async () => {
        const html = await render("Body { color: red }")

        expect(html).toBe("<p>Body { color: red }</p>")
    })

    it("Still reads a real attribute block at the end of a paragraph", async () => {
        const html = await render("Hello{.big #hero data-role=lead}")

        expect(html).toContain('class="big"')
        expect(html).toContain('id="hero"')
        expect(html).toContain('data-role="lead"')
        expect(html).toContain(">Hello</p>")
    })

    it("Still reads a real attribute block on a heading", async () => {
        const html = await render("## Title {.center .wide}")

        expect(html).toBe('<h2 class="center wide">Title</h2>')
    })

    it("Still merges attributes onto an element that already has a class", async () => {
        const html = await render('<span class="base">Text{.extra}</span>')

        expect(html).toBe('<p><span class="base extra">Text</span></p>')
    })
})
