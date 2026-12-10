import fs from "fs/promises"
import path from "path"
import { createServer } from "http"

import { logger } from "../utils/index.js"

export async function startServer(outDir: string, port = 3000, host = "127.0.0.1") {
    const root = path.resolve(outDir)

    const server = createServer(async (req, res) => {
        let filePath = path.resolve(root, "." + (req.url || "/"))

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
            res.writeHead(200)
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
