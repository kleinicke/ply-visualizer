package de.kleinicke.plyvisualizer;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;

/** A per-editor, loopback-only origin exposing bundled assets and one selected file. */
public final class ViewerServer implements AutoCloseable {
    private final HttpServer server;
    private final ExecutorService executor;
    private final Path file;
    private final String kind;
    private final String prefix = "/" + UUID.randomUUID() + "/";
    private final String authority;
    public ViewerServer(Path file, String kind) throws IOException {
        if (!Set.of("image", "ply").contains(kind)) throw new IllegalArgumentException("Unknown viewer");
        this.file = file.toRealPath();
        if (!Files.isRegularFile(this.file)) throw new IOException("Not a regular file");
        this.kind = kind;
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        authority = "127.0.0.1:" + server.getAddress().getPort();
        executor = Executors.newFixedThreadPool(2, runnable -> {
            Thread thread = new Thread(runnable, "scientific-viewer-http");
            thread.setDaemon(true);
            return thread;
        });
        server.setExecutor(executor);
        server.createContext("/", this::serve);
        server.start();
    }
    public String url() { return "http://" + authority + prefix + kind + "/index.html?host=jetbrains"; }
    private void serve(HttpExchange exchange) throws IOException {
        try (exchange) {
            if (!authority.equals(exchange.getRequestHeaders().getFirst("Host"))
                    || "cross-site".equals(exchange.getRequestHeaders().getFirst("Sec-Fetch-Site"))) {
                exchange.sendResponseHeaders(403, -1); return;
            }
            String path = exchange.getRequestURI().getPath();
            if (!path.startsWith(prefix)) { exchange.sendResponseHeaders(404, -1); return; }
            String relative = path.substring(prefix.length());
            if (relative.contains("..") || relative.contains("\\") || relative.contains("\0")) {
                exchange.sendResponseHeaders(404, -1); return;
            }
            if ("PUT".equals(exchange.getRequestMethod()) && relative.equals("storage")) {
                saveStorage(exchange);
                return;
            }
            if (!"GET".equals(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(405, -1); return;
            }
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            exchange.getResponseHeaders().set("Referrer-Policy", "no-referrer");
            exchange.getResponseHeaders().set("Content-Security-Policy",
                "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; " +
                "style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; " +
                "connect-src 'self' blob: data:; worker-src 'self' blob:; " +
                "object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'");
            if (relative.equals("source")) {
                exchange.getResponseHeaders().set("Content-Type", "application/octet-stream");
                try (InputStream input = Files.newInputStream(file)) {
                    // A known length lets the page size its buffer once instead of growing it.
                    exchange.sendResponseHeaders(200, Files.size(file));
                    copy(input, exchange.getResponseBody());
                }
                return;
            }
            if (relative.equals("filename")) {
                byte[] name = file.getFileName().toString().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
                exchange.sendResponseHeaders(200, name.length);
                exchange.getResponseBody().write(name);
                return;
            }
            if (relative.startsWith("companion/")) {
                // Decode each segment once, from the raw path, so `%2F` stays inside a name.
                String raw = exchange.getRequestURI().getRawPath();
                Path companion = companion(raw.substring(raw.indexOf("/companion/") + "/companion/".length()));
                if (companion == null) { exchange.sendResponseHeaders(404, -1); return; }
                exchange.getResponseHeaders().set("Content-Type", mime(companion.getFileName().toString()));
                try (InputStream input = Files.newInputStream(companion)) {
                    exchange.sendResponseHeaders(200, Files.size(companion));
                    copy(input, exchange.getResponseBody());
                }
                return;
            }
            if (relative.equals(kind + "/index.html")) {
                try (InputStream input = ViewerServer.class.getResourceAsStream("/viewers/" + relative)) {
                    if (input == null) { exchange.sendResponseHeaders(404, -1); return; }
                    String html = new String(input.readAllBytes(), StandardCharsets.UTF_8);
                    // Restore storage before any viewer script reads it.
                    int head = html.indexOf("<head>");
                    if (head >= 0) {
                        html = html.substring(0, head + 6) + ViewerSessionStorage.script() + html.substring(head + 6);
                    }
                    byte[] body = html.getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().set("Content-Type", mime(relative));
                    exchange.sendResponseHeaders(200, body.length);
                    exchange.getResponseBody().write(body);
                }
                return;
            }
            if (relative.equals("cad-worker.js")) {
                // The CAD decoder's Embind bindings generate functions at run
                // time. Allow that in this one worker, which evaluates only the
                // decoder the page fetched from this server, not in the page.
                exchange.getResponseHeaders().set("Content-Security-Policy",
                    "default-src 'none'; script-src 'unsafe-eval' 'wasm-unsafe-eval'");
                try (InputStream input = ViewerServer.class.getResourceAsStream("/cad-worker.js")) {
                    if (input == null) { exchange.sendResponseHeaders(404, -1); return; }
                    exchange.getResponseHeaders().set("Content-Type", mime(relative));
                    exchange.sendResponseHeaders(200, 0);
                    copy(input, exchange.getResponseBody());
                }
                return;
            }
            String resource = relative.equals("bridge.js") ? "/bridge.js" : "/viewers/" + relative;
            if (!relative.equals("bridge.js") && !relative.startsWith(kind + "/")) {
                exchange.sendResponseHeaders(404, -1); return;
            }
            try (InputStream input = ViewerServer.class.getResourceAsStream(resource)) {
                if (input == null) { exchange.sendResponseHeaders(404, -1); return; }
                exchange.getResponseHeaders().set("Content-Type", mime(relative));
                exchange.sendResponseHeaders(200, 0);
                copy(input, exchange.getResponseBody());
            }
        }
    }
    /**
     * The response stream writes each call out on its own: `transferTo`'s 16 KiB
     * writes held a loopback fetch in Chromium to about 1.3 GB/s, 256 KiB ones
     * reach about 2.3 GB/s.
     */
    private static void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[256 * 1024];
        for (int read; (read = input.read(buffer)) > 0; ) output.write(buffer, 0, read);
    }
    private static final java.util.regex.Pattern COMPANION =
        java.util.regex.Pattern.compile(".*\\.(bin|png|jpe?g|tga|bmp|webp|gif|mtl|ktx2)$", java.util.regex.Pattern.CASE_INSENSITIVE);
    /**
     * A model's buffers and textures: a regular file with a companion suffix at or
     * below the opened file's folder, reached without following a link out of it.
     */
    Path companion(String encoded) {
        Path directory = file.getParent();
        if (directory == null) return null;
        List<String> segments = new ArrayList<>();
        for (String part : encoded.split("/", -1)) {
            String segment;
            try { segment = URLDecoder.decode(part.replace("+", "%2B"), StandardCharsets.UTF_8); }
            catch (IllegalArgumentException invalid) { return null; }
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..") || segment.startsWith(".")
                    || segment.contains("/") || segment.contains("\\") || segment.contains("\0")) return null;
            segments.add(segment);
        }
        if (segments.isEmpty() || segments.size() > 8 || !COMPANION.matcher(segments.get(segments.size() - 1)).matches()) return null;
        try {
            Path candidate = directory;
            for (String segment : segments) candidate = candidate.resolve(segment);
            Path real = candidate.toRealPath();
            if (!real.startsWith(directory) || !Files.isRegularFile(real)) return null;
            return real;
        } catch (IOException | InvalidPathException error) {
            return null;
        }
    }
    /** Same-origin page writes only, bounded; the content is the page's own and never interpreted here. */
    private void saveStorage(HttpExchange exchange) throws IOException {
        if (!"same-origin".equals(exchange.getRequestHeaders().getFirst("Sec-Fetch-Site"))) {
            exchange.sendResponseHeaders(403, -1); return;
        }
        byte[] body = exchange.getRequestBody().readNBytes(ViewerSessionStorage.MAX_BYTES + 1);
        String json = new String(body, StandardCharsets.UTF_8);
        if (body.length > ViewerSessionStorage.MAX_BYTES || !ViewerSessionStorage.acceptable(json)) {
            exchange.sendResponseHeaders(413, -1); return;
        }
        var result = ViewerSessionStorage.update(exchange.getRequestHeaders().getFirst("If-Match"), json.strip());
        exchange.getResponseHeaders().set("ETag", result.tag());
        if (result.conflict() == null) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }
        // Another editor wrote first. Return its state so the page can
        // reapply only its own edits without a separate GET.
        byte[] current = result.conflict().getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(412, current.length);
        exchange.getResponseBody().write(current);
    }
    private static String mime(String path) {
        String extension = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        return switch (extension) {
            case "html" -> "text/html; charset=utf-8";
            case "js" -> "text/javascript; charset=utf-8";
            case "css" -> "text/css; charset=utf-8";
            case "json", "map" -> "application/json";
            case "wasm" -> "application/wasm";
            case "png" -> "image/png";
            case "svg" -> "image/svg+xml";
            default -> "application/octet-stream";
        };
    }
    @Override public void close() { server.stop(0); executor.shutdownNow(); }
}
