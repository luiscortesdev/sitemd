import os from "os"
import path from "path"
import http from "http"
import fs from "fs-extra"
import type { AddressInfo } from "net"
import { describe, it, expect, beforeAll, afterAll } from "vitest"

import { startServer } from "../../src/dev/startServer.js"

// Sends the path exactly as given (like `curl --path-as-is`), without normalizing "..".
function rawGet(port: number, requestPath: string): Promise<{ status: number, body: string }> {
    return new Promise((resolve, reject) => {
        const req = http.request({ host: "127.0.0.1", port, path: requestPath, method: "GET" }, (res) => {
            let body = ""
            res.on("data", (chunk) => body += chunk)
            res.on("end", () => resolve({ status: res.statusCode || 0, body }))
        })
        req.on("error", reject)
        req.end()
    })
}

describe("SiteMD Dev Server file serving", () => {
    let tmpRoot: string
    let outDir: string
    let server: http.Server
    let port: number

    beforeAll(async () => {
        tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sitemd-devserver-"))
        outDir = path.join(tmpRoot, "output")

        await fs.outputFile(path.join(outDir, "index.html"), "<h1>home</h1>")
        await fs.outputFile(path.join(outDir, "about", "index.html"), "<h1>about</h1>")
        await fs.outputFile(path.join(tmpRoot, "secret.txt"), "TOP_SECRET")
        // A sibling folder whose name starts with the output folder's name
        await fs.outputFile(path.join(tmpRoot, "output-private", "secret.txt"), "SIBLING_SECRET")

        server = await startServer(outDir, 0)
        if (!server.listening) {
            await new Promise<void>((resolve) => server.once("listening", () => resolve()))
        }
        port = (server.address() as AddressInfo).port
    })

    afterAll(async () => {
        await new Promise<void>((resolve) => server.close(() => resolve()))
        await fs.remove(tmpRoot)
    })

    it("serves files and directory indexes inside the output folder", async () => {
        expect(await rawGet(port, "/")).toEqual({ status: 200, body: "<h1>home</h1>" })
        expect(await rawGet(port, "/about")).toEqual({ status: 200, body: "<h1>about</h1>" })
    })

    it("uses the HTML type for a directory index", async () => {
        const response = await fetch(`http://127.0.0.1:${port}/about`)
        expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
        expect(await response.text()).toBe("<h1>about</h1>")
    })

    it.each([
        ["page.html", "text/html; charset=utf-8"],
        ["styles.css", "text/css; charset=utf-8"],
        ["app.js", "text/javascript; charset=utf-8"],
        ["module.mjs", "text/javascript; charset=utf-8"],
        ["logo.svg", "image/svg+xml"],
        ["icon.PNG", "image/png"],
        ["type.woff2", "font/woff2"],
        ["unknown.bin", "application/octet-stream"],
    ])("serves %s with its content type and original bytes", async (name, type) => {
        const bytes = Buffer.from([0x00, 0x7f, 0xff])
        await fs.outputFile(path.join(outDir, name), bytes)
        const response = await fetch(`http://127.0.0.1:${port}/${name}`)
        expect(response.status).toBe(200)
        expect(response.headers.get("content-type")).toBe(type)
        expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes)
    })

    it("refuses path traversal outside the output folder", async () => {
        for (const requestPath of ["/../secret.txt", "/about/../../secret.txt", "/../output-private/secret.txt"]) {
            const res = await rawGet(port, requestPath)
            expect([403, 404]).toContain(res.status)
            expect(res.body).not.toContain("SECRET")
        }
    })

    it("serves a path with a query string", async () => {
        await fs.outputFile(path.join(outDir, "styles.css"), "body { color: red }")
        expect(await rawGet(port, "/styles.css?v=2")).toEqual({ status: 200, body: "body { color: red }" })
    })

    it("serves a percent-encoded path", async () => {
        await fs.outputFile(path.join(outDir, "my page", "index.html"), "<h1>spaced</h1>")
        expect(await rawGet(port, "/my%20page/")).toEqual({ status: 200, body: "<h1>spaced</h1>" })
        expect(await rawGet(port, "/my%20page")).toEqual({ status: 200, body: "<h1>spaced</h1>" })
    })

    it("does not read a path starting with // as a hostname", async () => {
        expect(await rawGet(port, "//about")).toEqual({ status: 200, body: "<h1>about</h1>" })
        expect(await rawGet(port, "//")).toEqual({ status: 200, body: "<h1>home</h1>" })
    })

    it("refuses a percent-encoded traversal outside the output folder", async () => {
        for (const requestPath of ["/%2e%2e%2fsecret.txt", "/%2e%2e%2foutput-private/secret.txt", "/%2e%2e/%2e%2e/secret.txt", "/about/%2e%2e%2f%2e%2e%2fsecret.txt"]) {
            const res = await rawGet(port, requestPath)
            expect([403, 404]).toContain(res.status)
            expect(res.body).not.toContain("SECRET")
        }
    })

    it("answers a malformed percent escape with 400", async () => {
        const res = await rawGet(port, "/%zz")
        expect(res.status).toBe(400)
    })

    it("listens on the loopback interface by default", () => {
        expect((server.address() as AddressInfo).address).toBe("127.0.0.1")
    })
})
