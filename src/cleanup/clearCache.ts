import { saveCache } from "../cache/index.js"
import { logger } from "../utils/index.js"

import { DEFAULT_CACHE } from "../cache/cache.js"

export async function clearCache() {
    const root = process.cwd()

    logger.process("CLEARING CACHE IN .sitemd!")
    
    try {
        await saveCache(root, DEFAULT_CACHE)

        logger.success("SUCCESSFULLY CLEARED CACHE IN .sitemd!")
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)

        throw new Error(`COULD NOT CLEAR CACHE IN .sitemd!\n ERROR: ${reason}!`, { cause: error })
    }
}