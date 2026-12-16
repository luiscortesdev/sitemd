import chokidar, { type FSWatcher } from "chokidar"
import path from "path"

import { loadConfig } from "../config/index.js"
import { logger } from "../utils/index.js"

export async function watchFiles(onChange: () => Promise<void>, onDeletion: (path: string) => Promise<void>): Promise<FSWatcher> {
    const root = process.cwd()
    const config = await loadConfig(root)


    const watcher = chokidar.watch(
        [config.contentDir, config.layoutsDir, config.publicDir, config.themeDir],
        {
            ignoreInitial: true,
            cwd: root,
            disableGlobbing: true,
            ignored: (watchedPath) => path.relative(root, watchedPath).split(path.sep)
                .some((part) => part.startsWith(".") || ["dist", "node_modules", "_site"].includes(part)),
            persistent: true,
        }
    )

    watcher.on("unlink", async (path) => {
        logger.debug("A FILE HAS BEEN DELETED!")
        await onDeletion(path)
    })

    watcher.on("all", async (event, changedPath) => {
        logger.debug(`[CHOKIDAR] EVENT: '${event}' ON FILE: ${changedPath}`)
        await onChange()
    })

    // Wait for the initial scan to finish, and fail instead of hanging if chokidar errors first
    await new Promise<void>((resolve, reject) => {
        watcher.once("error", reject)
        watcher.once("ready", () => {
            watcher.off("error", reject)
            resolve()
        })
    })

    return watcher
}
