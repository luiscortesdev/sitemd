import path from "path"
import nunjucks from "nunjucks"

import { loadConfig } from "../config/index.js";
import { toLayoutFileName } from "../layouts/index.js"

import type { Collections } from "../collections/index.js";
import type { PageData } from "./build.types.js";
import type { Pagination } from "../pagination/index.js";

// nunjucks reports a layout it can't find, whether the page's own or one it extends or includes,
// only as "template not found: <name>".
const TEMPLATE_NOT_FOUND = /template not found: (.+)/

// The folders nunjucks searches for layouts, in order: the user's layouts override the theme's.
function layoutDirs(root: string) {
    return [
        path.join(root, "layouts"),
        path.join(root, "theme/layouts"),
    ]
}

// Create a new nunjucks environment each buildPage to prevent stale layouts and
// stale layout inheritance chains from being reused.
function createNunjucksEnvironment(root: string) {
    return new nunjucks.Environment(
        new nunjucks.FileSystemLoader(layoutDirs(root), { noCache: true }),
        { autoescape: true }
    )
}

// Turn nunjucks' "template not found" into an error that says where SiteMD looked and how to fix it.
// Any other rendering error is returned unchanged.
function explainMissingLayout(error: unknown, layout: string, root: string) {
    const missing = error instanceof Error ? TEMPLATE_NOT_FOUND.exec(error.message)?.[1] : undefined
    if (!missing) return error

    const neededBy = missing === layout ? "" : ` (NEEDED BY ${layout})`

    return new Error(
        `COULD NOT FIND LAYOUT ${missing}${neededBy}. SEARCHED ${layoutDirs(root).join(" AND ")}. ` +
        `ADD THE LAYOUT TO YOUR LAYOUTS FOLDER, OR RUN 'sitemd addtheme <theme>' TO ADD A THEME WITH DEFAULT LAYOUTS.`,
        { cause: error }
    )
}

export async function buildPage(collections: Collections, data: PageData, html: string, pagination: Pagination | null = null): Promise<string> {
    const config = await loadConfig()
    const root = process.cwd()
    
    const env = createNunjucksEnvironment(root)
    
    const layoutName = data.layout || "default"

    const layout = toLayoutFileName(layoutName)

    let outputHtml: string

    try {
        outputHtml = env.render(layout, {
            ...data,
            site: config.site,
            collections,
            pagination: pagination,
            content: html,
        })
    } catch (error) {
        throw explainMissingLayout(error, layout, root)
    }
        
    return outputHtml
}
