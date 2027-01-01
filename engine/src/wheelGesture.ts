/** Choose once per wheel gesture. Browsers can report both devices in pixels.
 * A coarse vertical step is the mouse default. Keep the decision through
 * acceleration and the slow tail so one swipe cannot both zoom and orbit. */
export class WheelGesture {
  private last = -Infinity;
  private trackpad = false;
  private ctrlKey = false;

  reset(): void {
    this.last = -Infinity;
  }

  usesTrackpad(
    event: Pick<
      WheelEvent,
      'deltaX' | 'deltaY' | 'deltaMode' | 'timeStamp' | 'ctrlKey' | 'shiftKey'
    >
  ): boolean {
    if (event.deltaMode !== 0) {
      this.reset();
      return false;
    }
    const { deltaX, deltaY, timeStamp } = event;
    if (!deltaX && !deltaY) {
      return false;
    }
    // A pinch also sends Ctrl-wheel. Classify its first step separately
    // from scrolling, so a mouse notch keeps its normal zoom and damping.
    if (event.ctrlKey !== this.ctrlKey || timeStamp < this.last || timeStamp - this.last > 160) {
      this.ctrlKey = event.ctrlKey;
      const step = Math.max(Math.abs(deltaX), Math.abs(deltaY));
      // Some platforms turn Shift + mouse wheel into a large horizontal step.
      this.trackpad =
        (deltaX !== 0 && (!event.shiftKey || deltaY !== 0)) ||
        step < 18 ||
        (step < 48 && !Number.isInteger(step));
    }
    this.last = timeStamp;
    return this.trackpad;
  }
}
