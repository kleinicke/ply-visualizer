package de.kleinicke.plyvisualizer;

import javax.swing.JComponent;
import java.lang.reflect.Proxy;
import java.util.function.DoubleConsumer;

/** Optional macOS Swing gestures. The Apple classes are absent on other JDKs
 * and aren't part of the Java 21 compilation API. */
final class MacViewerRotation {
    private static final String APPLE = "com.apple.eawt.event.";

    static Runnable install(JComponent component, DoubleConsumer clockwiseDegrees) {
        try {
            var utilities = Class.forName(APPLE + "GestureUtilities");
            var listener = Class.forName(APPLE + "GestureListener");
            var rotation = Class.forName(APPLE + "RotationListener");
            var angle = Class.forName(APPLE + "RotationEvent").getMethod("getRotation");
            var remove = utilities.getMethod("removeGestureListenerFrom", JComponent.class, listener);
            Object handler = Proxy.newProxyInstance(rotation.getClassLoader(), new Class<?>[]{rotation},
                (proxy, method, args) -> switch (method.getName()) {
                    case "rotate" -> {
                        // AppKit deltas are positive counterclockwise, opposite to WebKit.
                        double delta = (double) angle.invoke(args[0]);
                        if (Double.isFinite(delta) && delta != 0) clockwiseDegrees.accept(-delta);
                        yield null;
                    }
                    case "equals" -> proxy == args[0]; // Swing removes listeners by equality.
                    case "hashCode" -> System.identityHashCode(proxy);
                    case "toString" -> "3D Visualizer rotation listener";
                    default -> null;
                });
            utilities.getMethod("addGestureListenerTo", JComponent.class, listener)
                .invoke(null, component, handler);
            return () -> {
                try {
                    remove.invoke(null, component, handler);
                } catch (ReflectiveOperationException ignored) {
                    // This component is being disposed with its editor.
                }
            };
        } catch (ReflectiveOperationException | LinkageError | SecurityException | IllegalArgumentException unavailable) {
            // Some runtimes don't expose the Apple package. Keep ordinary input working.
            return () -> {};
        }
    }
}
