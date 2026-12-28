import chokidar, { type FSWatcher } from "chokidar"
import path from "path"

import { loadConfig } from "../config/index.js"
import { logger } from "../utils/index.js"

function contains(directory: string, file: string) {
    const relative = path.relative(directory, file)
    return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)
}

export async function watchFiles(onChange: () => Promise<void>, onDeletion: (path: string) => Promise<void>): Promise<FSWatcher> {
    const root = process.cwd()
    const config = await loadConfig(root)
    const inputs = [config.contentDir, config.layoutsDir, config.publicDir, config.themeDir]
        .map(directory => path.resolve(root, directory))
    const isInput = (file: string) => inputs.some(directory => contains(directory, file))

    // Chokidar can miss new folders when several watched paths start out missing.
    // Watch their common root and allow traversal through parents of nested inputs.
    const watcher = chokidar.watch(
        ".",
        {
            ignoreInitial: true,
            cwd: root,
            disableGlobbing: true,
            // Chokidar drops a change event for a file it already reported less than 50 ms
            // earlier and never repeats it, so an editor save followed by a formatter writing
            // the same file rebuilt from the older content. Waiting for the write to settle
            // folds the two into one event that reads the final file.
            awaitWriteFinish: { stabilityThreshold: 60, pollInterval: 10 },
            ignored: (watchedPath) => {
                const parts = path.relative(root, watchedPath).split(path.sep)
                if (parts.some(part => part.startsWith(".") || ["dist", "node_modules", "_site"].includes(part))) return true
                return !isInput(watchedPath) && !inputs.some(directory => contains(watchedPath, directory))
            },
            persistent: true,
        }
    )

    watcher.on("unlink", async (deletedPath) => {
        if (!isInput(path.resolve(root, deletedPath))) return
        logger.debug("A FILE HAS BEEN DELETED!")
        await onDeletion(deletedPath)
    })

    watcher.on("all", async (event, changedPath) => {
        if (!isInput(path.resolve(root, changedPath))) return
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
