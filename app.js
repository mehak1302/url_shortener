
import { readFile, writeFile } from "fs/promises";
import crypto from "crypto";
import { createServer } from "http";
import path from "path";

const PORT = 3002;
const DATA_FILE = path.join("data", "links.json");

// Serve files
const serveFile = async (res, filePath, contentType) => {
    try {
        const data = await readFile(filePath);
        res.writeHead(200, { "Content-Type": contentType });
        res.end(data);
    } catch (error) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("404 page not found");
    }
};

// Load links
const loadLinks = async () => {
    try {
        const data = await readFile(DATA_FILE, "utf-8");
        return JSON.parse(data);
    } catch (error) {
        if (error.code === "ENOENT") {
            await writeFile(DATA_FILE, JSON.stringify({}));
            return {};
        }
        throw error;
    }
};

// Save links
const saveLinks = async (links) => {
    await writeFile(DATA_FILE, JSON.stringify(links, null, 2));
};

const server = createServer(async (req, res) => {
    console.log(req.method, req.url);

    // Ignore favicon
    if (req.url === "/favicon.ico") {
        res.writeHead(204);
        return res.end();
    }

    // ================= GET =================
    if (req.method === "GET") {
        const links = await loadLinks();

        // 🔥 Redirect logic (IMPORTANT)
        const shortCode = req.url.slice(1);
        if (links[shortCode]) {
            res.writeHead(302, { Location: links[shortCode] });
            return res.end();
        }

        // Serve homepage
        if (req.url === "/") {
            return serveFile(res, path.join("public", "index.html"), "text/html");
        }

        // Serve CSS
        if (req.url === "/style.css") {
            return serveFile(res, path.join("public", "style.css"), "text/css");
        }else if(req.url === "/links"){
            const links = await loadLinks();

            res.writeHead(200, { "Content-Type": "application/json" });
            return res.end(JSON.stringify(links));
        } else{
            const links = await loadLinks();
            const shortCode = req.url.slice(1);
            console.log("links red,", req.url);
            if(links[shortCode]){
                res.writeHead(302, {Location: links[shortCode]});
                return res.end()
            }
               
        }

        // If nothing matches
        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("Page not found");
    }

    // ================= POST =================
    if (req.method === "POST" && req.url === "/shorten") {
        const links = await loadLinks();

        let body = "";
        req.on("data", (chunk) => (body += chunk));

        req.on("end", async () => {
            try {
                const { url, shortCode } = JSON.parse(body);

                if (!url) {
                    res.writeHead(400, { "Content-Type": "text/plain" });
                    return res.end("URL is required");
                }

                const finalCode =
                    shortCode || crypto.randomBytes(4).toString("hex");

                if (links[finalCode]) {
                    res.writeHead(400, { "Content-Type": "text/plain" });
                    return res.end("Short code already exists");
                }

                links[finalCode] = url;
                await saveLinks(links);

                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({
                    success: true,
                    shortUrl: `http://localhost:${PORT}/${finalCode}`
                }));
            } catch (err) {
                res.writeHead(500, { "Content-Type": "text/plain" });
                res.end("Invalid request");
            }
        });
    }
});

// Start server
server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});