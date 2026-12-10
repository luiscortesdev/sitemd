import chalk, { chalkStderr } from "chalk"

import type { ChalkInstance } from "chalk"

let isDebugMode: boolean = false

export function setDebugMode(state: boolean) {
    if (state === true)
        console.log(chalk.green("SET DEBUG MODE TO ", state))
    
    isDebugMode = state
}

function styleStrings(style: ChalkInstance, args: unknown[]) {
    return args.map((arg) => typeof arg === "string" ? style(arg) : arg)
}

export const logger = {
    info(...args: unknown[]) {
        const styled = styleStrings(chalk.whiteBright, args)

        // ensures strings with %s or %o aren't confused as placeholders
        if (typeof args[0] === "string") {
            console.log("%s", ...styled)
        } else {
            console.log(...styled)
        }
    },

    notice(...args: unknown[]) {
        console.log(...styleStrings(chalk.whiteBright.bold, ["\n", "🚨 ", ...args, "\n"]))
    },

    success(...args: unknown[]) {
        console.log(...styleStrings(chalk.greenBright.bold, ["✅ ", ...args, "\n"]))
    },

    warning(...args: unknown[]) {
        console.error(...styleStrings(chalkStderr.yellowBright.bold, ["\n", "⚠️ ", ...args, "\n"]))
    },

    error(...args: unknown[]) {
        console.error(...styleStrings(chalkStderr.redBright.bold, ["\n", "❌ ", ...args, "\n"]))
    },

    process(...args: unknown[]) {
        console.log(...styleStrings(chalk.blueBright.bold, ["🛠️ ", ...args]))
    },

    debug(...args: unknown[]) {
        if (isDebugMode) {
            console.log("[DEBUG] ", ...args, "\n")
        }
    },
}
