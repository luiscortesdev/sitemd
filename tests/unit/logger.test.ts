import { describe, it, expect, vi, afterEach } from "vitest";
import chalk, { chalkStderr } from "chalk";
import util from "node:util";

import { logger } from "../../src/utils/logger.js";

describe("logger stream color handling", () => {
    const originalStdoutLevel = chalk.level;
    const originalStderrLevel = chalkStderr.level;

    afterEach(() => {
        chalk.level = originalStdoutLevel;
        chalkStderr.level = originalStderrLevel;
        vi.restoreAllMocks();
    });

    it("writes warnings to stderr", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        logger.warning("heads up");
        expect(spy).toHaveBeenCalledOnce();
        expect(spy.mock.calls[0]?.join(" ")).toContain("heads up");
    });

    it("writes errors to stderr", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        logger.error("boom");
        expect(spy).toHaveBeenCalledOnce();
        expect(spy.mock.calls[0]?.join(" ")).toContain("boom");
    });

    it("colors warnings based on stderr support, not stdout", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        chalk.level = 0;
        chalkStderr.level = 2;
        logger.warning("heads up");
        expect(spy.mock.calls[0]?.[0]).toContain("");
    });

    it("leaves warnings uncolored when stderr has no color support", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        chalk.level = 2;
        chalkStderr.level = 0;
        logger.warning("heads up");
        expect(spy.mock.calls[0]?.[0]).not.toContain("");
    });

    it("colors errors based on stderr support, not stdout", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        chalk.level = 0;
        chalkStderr.level = 2;
        logger.error("boom");
        expect(spy.mock.calls[0]?.[0]).toContain("");
    });

    it("keeps info coloring based on stdout support", () => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});
        chalk.level = 2;
        chalkStderr.level = 0;
        logger.info("plain");
        expect(util.format(...spy.mock.calls[0]!)).toContain("");
    });

    it("keeps stack traces in the warning output", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const err = new Error("test warning");
        logger.warning("BUILD WARNING: ", err)
        expect(spy.mock.calls[0]).toContain(err)
    })

    it("keeps stack traces in the error output", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const err = new Error("test error");
        logger.error("BUILD FAILED: ", err)
        expect(spy.mock.calls[0]).toContain(err)
    })

    it("keeps objects unchanged in the warning output", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const obj  = {"page": "about"}
        logger.warning(obj)
        expect(spy.mock.calls[0]).toContain(obj)
    })

    it("keeps objects unchanged in the error output", () => {
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const obj  = {"page": "about"}
        logger.error(obj)
        expect(spy.mock.calls[0]).toContain(obj)
    })
});

describe("logger stdout methods keep non-string arguments", () => {
    const originalStdoutLevel = chalk.level;
    const stdoutMethods = ["info", "notice", "success", "process"] as const;

    afterEach(() => {
        chalk.level = originalStdoutLevel;
        vi.restoreAllMocks();
    });

    it.each(stdoutMethods)("passes objects to console.log unchanged in %s", (method) => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});
        const obj = { page: "about" };
        logger[method]("PAGE:", obj);
        expect(spy).toHaveBeenCalledOnce();
        expect(spy.mock.calls[0]).toContain(obj);
    });

    it.each(stdoutMethods)("passes Error objects to console.log unchanged in %s", (method) => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});
        const err = new Error("boom");
        logger[method]("FAILED:", err);
        expect(spy.mock.calls[0]).toContain(err);
    });

    it.each([
        ["info", "PLAIN TEXT more"],
        ["notice", "\n 🚨  NOTICE TEXT more \n"],
        ["success", "✅  SUCCESS TEXT more \n"],
        ["process", "🛠️  PROCESS TEXT more"],
    ] as const)("keeps string-only output the same in %s", (method, expected) => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});
        chalk.level = 0;
        const label = method === "info" ? "PLAIN" : method.toUpperCase();
        logger[method](`${label} TEXT`, "more");
        expect(util.format(...spy.mock.calls[0]!)).toBe(expected);
    });

    it("does not treat % in info's first argument as a format placeholder", () => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});
        chalk.level = 0;
        const files = [{ route: "/about" }];
        logger.info("FILES IN C:/sales/100%off:", files);
        const [format, ...rest] = spy.mock.calls[0]!;
        expect(util.format(format, ...rest)).toBe(`FILES IN C:/sales/100%off: ${util.inspect(files)}`);
    });
});
