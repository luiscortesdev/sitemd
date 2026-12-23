import fs from "fs/promises"
import path from "path"
import { createServer } from "http"

import { logger } from "../utils/index.js"

const contentTypes: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/vnd.microsoft.icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
}

export async function startServer(outDir: string, port = 3000, host = "127.0.0.1") {
    const root = path.resolve(outDir)

    const server = createServer(async (req, res) => {
        // req.url carries the query string and is still percent-encoded, so read the path
        // from the parsed URL and decode it before it is joined to the output folder.
        // Decoding comes first on purpose: "%2e%2e%2f" only turns into "../" once decoded,
        // so the traversal check below has to see the decoded path, not the raw one.
        let decodedPath: string
        try {
            const { pathname } = new URL("http://localhost" + (req.url ?? "/"))
            decodedPath = decodeURIComponent(pathname)
        } catch {
            res.writeHead(400)
            res.end("Bad Request")
            return
        }

        let filePath = path.resolve(root, "." + decodedPath)

        // Refuse anything that resolves outside the output folder (e.g. "/../../file")
        if (filePath !== root && !filePath.startsWith(root + path.sep)) {
            res.writeHead(403)
            res.end("Forbidden")
            return
        }

        try {
            const file = await fs.stat(filePath)

            if (file.isDirectory()) {
                filePath = path.join(filePath, "index.html")
            }

            const data = await fs.readFile(filePath)
            const extension = path.extname(filePath).toLowerCase()
            res.writeHead(200, { "Content-Type": contentTypes[extension] ?? "application/octet-stream" })
            res.end(data)
        } catch {
            res.writeHead(404)
            res.end("Not Found")
        }
    })

    server.listen(port, host, () => {
        logger.info(`DEV SERVER RUNNING AT http://localhost:${port}`)
    })

    return server
}
