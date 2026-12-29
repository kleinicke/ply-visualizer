package de.kleinicke.plyvisualizer;

import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * The viewer's browser storage, kept in the IDE's application settings. Each
 * editor serves the viewer from its own random loopback port, so the page's
 * localStorage would start empty every time: the defaults for new files, theme,
 * saved depth settings and the camera convention would not carry from one
 * editor, or one IDE start, to the next.
 */
final class ViewerSessionStorage {
    static final int MAX_BYTES = 256 * 1024;
    private static String snapshot;
    private static long revision;
    private static Consumer<String> save = json -> { };

    /**
     * Connects the store to the IDE's settings; the first editor after an IDE
     * start loads them. This class itself stays free of IDE classes, so the
     * host tests run on a plain JDK.
     */
    static synchronized void persistWith(Supplier<String> load, Consumer<String> saver) {
        save = saver;
        String saved = snapshot == null ? load.get() : null;
        if (saved != null && acceptable(saved)) {
            snapshot = saved;
            revision++;
        }
    }

    static synchronized String snapshot() { return snapshot; }
    static synchronized void snapshot(String json) {
        if (json.equals(snapshot)) return;
        save.accept(json);
        snapshot = json;
        revision++;
    }
    static synchronized void clear() { snapshot = null; revision++; }

    record Update(String tag, String conflict) {}

    /** Compare and replace while holding the same lock across all editors. */
    static synchronized Update update(String expected, String json) {
        if (expected != null && !expected.equals(tag())) {
            return new Update(tag(), snapshot == null ? "{}" : snapshot);
        }
        snapshot(json);
        return new Update(tag(), null);
    }

    private static String tag() { return "\"" + revision + "\""; }

    static boolean acceptable(String json) {
        String trimmed = json.strip();
        return trimmed.length() <= MAX_BYTES && trimmed.startsWith("{") && trimmed.endsWith("}");
    }

    /** Data for session-storage.js, restored before the engine reads its preferences. */
    static synchronized String script() {
        String json = (snapshot == null ? "{}" : snapshot).replace("<", "\\u003c");
        return "<script id=\"viewer-storage\" type=\"application/json\" data-revision=\"" + revision
            + "\">" + json + "</script>";
    }

    private ViewerSessionStorage() { }
}
