package de.kleinicke.plyvisualizer;

import com.intellij.openapi.util.SystemInfoRt;
import com.intellij.ui.jcef.JBCefBrowser;
import java.awt.*;
import java.awt.event.*;
import java.util.ArrayList;
import java.util.List;

/** Deliver precise Mac scroll deltas once, bypassing native OSR wheel conversion. */
final class MacViewerScroll implements AutoCloseable {
    private final List<Component> targets = new ArrayList<>();
    private final MouseWheelListener listener;
    private Runnable removeRotation = () -> {};
    MacViewerScroll(JBCefBrowser browser, String url) {
        listener = event -> {
            if (event.isConsumed() || event.isAltDown() || event.isControlDown() || event.isMetaDown()
                    || event.getScrollType() != MouseWheelEvent.WHEEL_UNIT_SCROLL) return;
            Component source = event.getComponent();
            if (source.getWidth() <= 0 || source.getHeight() <= 0) return;
            // Use the conservative pixel conversion calibrated in the image editor.
            double delta = event.getPreciseWheelRotation() * 8.0;
            if (!Double.isFinite(delta) || delta == 0) return;
            double x = (double) event.getX() / source.getWidth();
            double y = (double) event.getY() / source.getHeight();
            event.consume();
            browser.getCefBrowser().executeJavaScript("window.jetbrainsScroll?.(" + x + "," + y + "," +
                (event.isShiftDown() ? delta : 0) + "," + (event.isShiftDown() ? 0 : delta) + ")", url, 0);
        };
        if (SystemInfoRt.isMac) {
            var component = browser.getComponent();
            install(component);
            removeRotation = MacViewerRotation.install(component, degrees -> {
                Point point = component.getMousePosition(true);
                if (point == null || component.getWidth() <= 0 || component.getHeight() <= 0) return;
                double x = (double) point.x / component.getWidth();
                double y = (double) point.y / component.getHeight();
                browser.getCefBrowser().executeJavaScript(
                    "window.jetbrainsRotate?.(" + x + "," + y + "," + degrees + ")", url, 0);
            });
        }
    }
    private void install(Component component) {
        // This implementation class is package-private; avoid linking against it.
        if (component.getClass().getName().equals("com.intellij.ui.jcef.JBCefOsrComponent")) {
            component.addMouseWheelListener(listener);
            targets.add(component);
        }
        if (component instanceof Container parent) for (Component child : parent.getComponents()) install(child);
    }
    @Override public void close() {
        removeRotation.run();
        for (Component component : targets) component.removeMouseWheelListener(listener);
        targets.clear();
    }
}
