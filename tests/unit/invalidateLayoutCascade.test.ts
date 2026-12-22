import { expect, it } from "vitest"

import { invalidateLayoutCascade } from "../../src/cache/invalidateLayoutCascade.js"
import { SiteMDCacheSchema } from "../../src/cache/schema.js"
import type { LayoutMap } from "../../src/layouts/index.js"

it("invalidates cached pages with either spelling of a changed or dependent layout", () => {
    const graph: LayoutMap = new Map([
        ["default.njk", []],
        ["listing.njk", ["default.njk"]],
        ["separate.njk", []],
    ])
    const page = { hash: "cached", outputDir: "_site", html: "<p>cached</p>" }
    const cache = SiteMDCacheSchema.parse({
        pages: {
            "content/index.md": { ...page, layout: "default", data: { layout: "default" } },
            "content/listing/index.md": { ...page, layout: "listing.njk", data: { layout: "listing.njk" } },
            "content/separate/index.md": { ...page, layout: "separate", data: { layout: "separate" } },
        },
    })

    expect(invalidateLayoutCascade("default.njk", graph, cache)).toEqual(["default.njk", "listing.njk"])
    expect(Object.keys(cache.pages)).toEqual(["content/separate/index.md"])
})
