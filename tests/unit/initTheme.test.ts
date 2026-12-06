import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import chalk, { chalkStderr } from "chalk";

import { initTheme } from "../../src/init/initTheme";

describe("initTheme error coloring", () => {
    const originalCwd = process.cwd();
    const originalStdoutLevel = chalk.level;
    const originalStderrLevel = chalkStderr.level;
    let tmpDir: string | null = null;

    afterEach(async () => {
        process.chdir(originalCwd);
        chalk.level = originalStdoutLevel;
        chalkStderr.level = originalStderrLevel;
        vi.restoreAllMocks();
        if (tmpDir) {
            await fs.rm(tmpDir, { recursive: true, force: true });
            tmpDir = null;
        }
    });

    it("does not emit stdout ANSI color codes into stderr when theme folder already exists", async () => {
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-inittheme-"));
        await fs.writeFile(
            path.join(tmpDir, "sitemd.config.js"),
            'export default { site: { title: "Test Site", url: "https://example.com" }, themeDir: "theme" };\n',
            "utf-8",
        );
        await fs.mkdir(path.join(tmpDir, "theme"));
        process.chdir(tmpDir);

        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        chalk.level = 2;
        chalkStderr.level = 0;

        await expect(initTheme("default")).rejects.toThrow("THEME FOLDER ALREADY EXISTS.");
        expect(spy).toHaveBeenCalledOnce();
        const rendered = spy.mock.calls[0].join(" ");
        expect(rendered).toContain("RUN 'sitemd addtheme'");
        expect(rendered).not.toContain("\x1b[");
    });
});
