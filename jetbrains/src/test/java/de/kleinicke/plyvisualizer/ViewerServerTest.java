package de.kleinicke.plyvisualizer;

import org.junit.Test;
import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import static org.junit.Assert.*;

public class ViewerServerTest {
    @Test public void streamsOnlyTheSelectedFileAndRejectsCrossSiteRequests() throws Exception {
        Path source = Files.createTempFile("viewer-µ-", ".ply");
        Files.write(source, new byte[]{0, 1, 2, (byte)255});
        try (ViewerServer server = new ViewerServer(source, "ply")) {
            HttpClient client = HttpClient.newHttpClient();
            URI root = URI.create(server.url()).resolve("../");
            var response = client.send(HttpRequest.newBuilder(root.resolve("source")).build(), HttpResponse.BodyHandlers.ofByteArray());
            assertEquals(200, response.statusCode());
            assertArrayEquals(Files.readAllBytes(source), response.body());
            assertEquals(404, client.send(HttpRequest.newBuilder(root.resolve("other.ply")).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            assertEquals(404, client.send(HttpRequest.newBuilder(root.resolve("../../source")).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            assertEquals(403, client.send(HttpRequest.newBuilder(root.resolve("source")).header("Sec-Fetch-Site", "cross-site").build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            assertEquals(405, client.send(HttpRequest.newBuilder(root.resolve("source")).POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
        } finally { Files.deleteIfExists(source); }
    }

    @Test public void keepsSameOriginStorageForTheNextEditor() throws Exception {
        Path source = Files.createTempFile("viewer-storage-", ".ply");
        ViewerSessionStorage.clear();
        try (ViewerServer server = new ViewerServer(source, "ply")) {
            HttpClient client = HttpClient.newHttpClient();
            URI storage = URI.create(server.url()).resolve("../storage");
            String saved = "{\"theme\":\"</script><b>\"}";
            assertEquals(403, client.send(HttpRequest.newBuilder(storage).PUT(HttpRequest.BodyPublishers.ofString(saved)).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            assertNull(ViewerSessionStorage.snapshot());
            assertEquals(413, client.send(HttpRequest.newBuilder(storage).header("Sec-Fetch-Site", "same-origin").PUT(HttpRequest.BodyPublishers.ofString("not json")).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            String huge = "{\"x\":\"" + "a".repeat(ViewerSessionStorage.MAX_BYTES) + "\"}";
            assertEquals(413, client.send(HttpRequest.newBuilder(storage).header("Sec-Fetch-Site", "same-origin").PUT(HttpRequest.BodyPublishers.ofString(huge)).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            assertEquals(204, client.send(HttpRequest.newBuilder(storage).header("Sec-Fetch-Site", "same-origin").PUT(HttpRequest.BodyPublishers.ofString(saved)).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            String script = ViewerSessionStorage.script();
            assertTrue(script.contains("\\u003c/script>\\u003cb>"));
            assertFalse(script.contains("</script><b>"));
        } finally { ViewerSessionStorage.clear(); Files.deleteIfExists(source); }
    }

    @Test public void aStaleEditorGetsTheCurrentSnapshotAndCanRetry() throws Exception {
        Path source = Files.createTempFile("settings", ".ply");
        ViewerSessionStorage.clear();
        try (ViewerServer a = new ViewerServer(source, "ply");
             ViewerServer b = new ViewerServer(source, "ply")) {
            HttpClient client = HttpClient.newHttpClient();
            var first = URI.create(a.url()).resolve("../storage");
            var second = URI.create(b.url()).resolve("../storage");
            var initial = client.send(update(first, "{}", null), HttpResponse.BodyHandlers.ofString());
            String etag = initial.headers().firstValue("ETag").orElseThrow();
            String camera = "{\"camera\":\"µ\"}";
            var changed = client.send(update(first, camera, etag), HttpResponse.BodyHandlers.ofString());
            assertEquals(204, changed.statusCode());

            var conflict = client.send(update(second, "{\"theme\":\"dark\"}", etag), HttpResponse.BodyHandlers.ofString());
            assertEquals(412, conflict.statusCode());
            assertEquals(camera, conflict.body());
            assertEquals(camera, ViewerSessionStorage.snapshot());
            String current = conflict.headers().firstValue("ETag").orElseThrow();
            assertNotEquals(etag, current);
            assertEquals(changed.headers().firstValue("ETag").orElseThrow(), current);

            String merged = "{\"camera\":\"µ\",\"theme\":\"dark\"}";
            var retry = client.send(update(second, merged, current), HttpResponse.BodyHandlers.ofString());
            assertEquals(204, retry.statusCode());
            assertEquals(merged, ViewerSessionStorage.snapshot());
        } finally { ViewerSessionStorage.clear(); Files.deleteIfExists(source); }
    }

    private static HttpRequest update(URI storage, String body, String tag) {
        var request = HttpRequest.newBuilder(storage).header("Sec-Fetch-Site", "same-origin");
        if (tag != null) request.header("If-Match", tag);
        return request.PUT(HttpRequest.BodyPublishers.ofString(body)).build();
    }

    @Test public void restoresPreferencesSavedBeforeAnIdeRestart() {
        String[] settings = { null };
        ViewerSessionStorage.clear();
        try {
            ViewerSessionStorage.persistWith(() -> settings[0], json -> settings[0] = json);
            ViewerSessionStorage.snapshot("{\"size\":\"0.02\"}");
            ViewerSessionStorage.clear();
            ViewerSessionStorage.persistWith(() -> settings[0], json -> settings[0] = json);
            assertEquals("{\"size\":\"0.02\"}", ViewerSessionStorage.snapshot());
            // Damaged settings are ignored, and never replace what is in use.
            ViewerSessionStorage.persistWith(() -> "not json", json -> { });
            assertEquals("{\"size\":\"0.02\"}", ViewerSessionStorage.snapshot());
            ViewerSessionStorage.clear();
            ViewerSessionStorage.persistWith(() -> "not json", json -> { });
            assertNull(ViewerSessionStorage.snapshot());
        } finally { ViewerSessionStorage.persistWith(() -> null, json -> { }); ViewerSessionStorage.clear(); }
    }

    @Test public void servesOnlyModelCompanionsInsideTheModelFolder() throws Exception {
        Path root = Files.createTempDirectory("viewer-companions-");
        Path folder = Files.createDirectory(root.resolve("model"));
        Path model = Files.writeString(folder.resolve("scene.gltf"), "{}");
        Files.createDirectory(folder.resolve("textures"));
        Files.write(folder.resolve("textures").resolve("albedo map.png"), new byte[]{1, 2, 3});
        Files.write(folder.resolve("scene.bin"), new byte[]{4});
        Files.writeString(folder.resolve("notes.txt"), "private");
        Files.write(root.resolve("outside.png"), new byte[]{9});
        try (ViewerServer server = new ViewerServer(model, "ply")) {
            HttpClient client = HttpClient.newHttpClient();
            URI base = URI.create(server.url()).resolve("../companion/");
            var texture = client.send(HttpRequest.newBuilder(base.resolve("textures/albedo%20map.png")).build(), HttpResponse.BodyHandlers.ofByteArray());
            assertEquals(200, texture.statusCode());
            assertArrayEquals(new byte[]{1, 2, 3}, texture.body());
            assertEquals(200, client.send(HttpRequest.newBuilder(base.resolve("scene.bin")).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            for (String rejected : new String[]{"notes.txt", "scene.gltf", "%2E%2E/outside.png", "textures/..%2F..%2Foutside.png", "missing.png", ".hidden.png"}) {
                assertEquals(rejected, 404, client.send(HttpRequest.newBuilder(URI.create(base + rejected)).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
            }
            assertNull(server.companion("textures%5C..%5C..%5Coutside.png"));
            assertNull(server.companion("textures%2F..%2F..%2Foutside.png"));
            Files.write(folder.resolve("100%.png"), new byte[]{7});
            assertEquals(200, client.send(HttpRequest.newBuilder(URI.create(base + "100%25.png")).build(), HttpResponse.BodyHandlers.discarding()).statusCode());
        }
    }
}
