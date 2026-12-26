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
    private static Consumer<String> save = json -> { };

    /**
     * Connects the store to the IDE's settings; the first editor after an IDE
     * start loads them. This class itself stays free of IDE classes, so the
     * host tests run on a plain JDK.
     */
    static synchronized void persistWith(Supplier<String> load, Consumer<String> saver) {
        save = saver;
        String saved = snapshot == null ? load.get() : null;
        if (saved != null && acceptable(saved)) snapshot = saved;
    }

    static synchronized String snapshot() { return snapshot; }
    static synchronized void snapshot(String json) { snapshot = json; save.accept(json); }
    static synchronized void clear() { snapshot = null; }

    static boolean acceptable(String json) {
        String trimmed = json.strip();
        return trimmed.length() <= MAX_BYTES && trimmed.startsWith("{") && trimmed.endsWith("}");
    }

    /**
     * Restores the snapshot into localStorage before the viewer's scripts run,
     * then saves the whole store (debounced) whenever the page changes it.
     */
    static String script() {
        String saved = snapshot();
        String json = (saved == null ? "{}" : saved).replace("<", "\\u003c");
        return "<script>(()=>{const saved=" + json + ";"
            + "try{for(const [k,v] of Object.entries(saved))if(typeof v==='string')localStorage.setItem(k,v);}catch(e){}"
            + "const S=Storage.prototype,set=S.setItem,remove=S.removeItem,clear=S.clear;let timer=0;"
            + "const flush=()=>{timer=0;const all={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);all[k]=localStorage.getItem(k);}"
            + "fetch('../storage',{method:'PUT',body:JSON.stringify(all),keepalive:true}).catch(()=>{});};"
            + "function changed(store){if(store===localStorage&&!timer)timer=setTimeout(flush,250);}"
            + "S.setItem=function(k,v){set.call(this,k,v);changed(this);};"
            + "S.removeItem=function(k){remove.call(this,k);changed(this);};"
            + "S.clear=function(){clear.call(this);changed(this);};"
            + "addEventListener('pagehide',()=>{if(timer){clearTimeout(timer);flush();}});})();</script>";
    }

    private ViewerSessionStorage() { }
}
