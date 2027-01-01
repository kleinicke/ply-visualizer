/** Range inputs don't reliably emit dblclick on touchscreens. Keep native
 * scrolling, dragging and changes, then use the same reset as the mouse. */
export function installSliderTaps(root: Document, signal?: AbortSignal): void {
  type Tap = { slider: HTMLElement; x: number; y: number; time: number };
  let press: (Tap & { id: number }) | undefined;
  let previous: Tap | undefined;
  let handled: Tap | undefined;
  let expiry: number | undefined;
  const options = { capture: true, signal };
  const cancel = () => {
    press = previous = undefined;
  };
  const sliderAt = (event: Event) =>
    event.target instanceof Element
      ? event.target.closest<HTMLElement>('input[type="range"]:enabled')
      : null;

  root.addEventListener(
    'pointerdown',
    event => {
      handled = undefined;
      const slider = event.pointerType === 'touch' && event.isPrimary && sliderAt(event);
      if (!slider || press) {
        cancel();
        return;
      }
      // A panel may be closed without another pointer event.
      window.clearTimeout(expiry);
      expiry = window.setTimeout(() => {
        cancel();
        handled = undefined;
      }, 1000);
      press = {
        slider,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
      };
    },
    options
  );

  const moved = (event: PointerEvent, start: Tap) =>
    Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 4;
  root.addEventListener(
    'pointermove',
    event => {
      if (press && press.id === event.pointerId && moved(event, press)) {
        cancel();
      }
    },
    options
  );
  root.addEventListener('pointercancel', cancel, options);
  root.defaultView?.addEventListener('blur', cancel, { signal });
  root.addEventListener(
    'pointerup',
    event => {
      if (!press || press.id !== event.pointerId) {
        return;
      }
      const tap = press;
      press = undefined;
      if (event.timeStamp - tap.time > 300 || moved(event, tap) || sliderAt(event) !== tap.slider) {
        cancel();
        return;
      }
      if (
        !previous ||
        previous.slider !== tap.slider ||
        tap.time - previous.time > 400 ||
        Math.hypot(tap.x - previous.x, tap.y - previous.y) > 22
      ) {
        previous = tap;
        return;
      }
      previous = undefined;
      handled = tap;
      // A native range can still commit the tapped value after pointerup.
      setTimeout(() => {
        if (!signal?.aborted && tap.slider.isConnected && !tap.slider.matches(':disabled')) {
          tap.slider.dispatchEvent(
            new MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2 })
          );
        }
      }, 0);
    },
    options
  );

  // Some browsers also send a compatibility double-click. A real mouse
  // press clears this guard before its double-click can arrive.
  root.addEventListener(
    'dblclick',
    event => {
      if (
        event.isTrusted &&
        handled &&
        sliderAt(event) === handled.slider &&
        event.timeStamp - handled.time < 800
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    options
  );
}
