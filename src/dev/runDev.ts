import path from "path"

import { buildSite } from "../build/index.js"
import { handleCleanup, validateCache } from "../cleanup/index.js"
import { startServer, watchFiles, attachLiveReload } from "../dev/index.js"
import { loadConfig } from "../config/index.js"
import { timer, clearFolder, logger } from "../utils/index.js"

export async function runDev() {
    const config = await loadConfig()
    const initialBuildStart = performance.now()

    const root = process.cwd()
    const outputDir = path.join(root, config.outputDir)

    // Clear output folder and initially build site on running dev command
    await clearFolder(outputDir)
    await validateCache()
    await buildSite({ dev: true })

    timer("Build", initialBuildStart)

    const server = await startServer(outputDir, config.dev.port, config.dev.host)
    const reload = attachLiveReload(server)

    let isBuilding = false
    let buildPending = false

    // Everything that reads or writes the cache or the output folder runs one at a time. A
    // deletion used to run beside a rebuild, so both could read and write cache.json at once and
    // whichever finished last won (#74).
    let cacheQueue: Promise<unknown> = Promise.resolve()
    const oneAtATime = <T>(task: () => Promise<T>): Promise<T> => {
        const run = cacheQueue.then(task, task)
        cacheQueue = run.catch(() => undefined)
        return run
    }

    const watcher = await watchFiles(
        async () => {
            if (isBuilding) {
                logger.notice("BUILD ALREADY IN PROGRESS, QUEUEING...")
                
                buildPending = true
                return
            }

            isBuilding = true

            await oneAtATime(async () => {
                do {
                    buildPending = false

                    try {
                        const reloadBuildStart = performance.now()
                        logger.process("CHANGED DETECTED. REBUILDING...")

                        await buildSite({ dev: true })

                        timer("Reload", reloadBuildStart)

                        reload()
                    } catch (error) {

                        logger.error("BUILD FAILED DURING RELOAD WITH ERROR:", error);
                    }
                } while (buildPending)
            })

            isBuilding = false
            
        },
        async (path) => {
            const cleanupStart = performance.now()

            // A deletion waits for any rebuild in flight and holds the queue while it removes the
            // page and its cache entry, so the cache always ends up matching the files on disk
            // (#74).
            await oneAtATime(async () => {
                try {
                    await handleCleanup(path)
                } catch (error) {
                    // A deletion that lands while the server is shutting down must not take the
                    // dev process with it.
                    logger.error("CLEANUP FAILED DURING RELOAD WITH ERROR:", error)
                }
            })

            timer("Cleanup", cleanupStart)
        }
    )

    return { server, watcher }
}