/** A pinch can arrive as Ctrl-wheel. Use its first step only to choose
 * immediate versus damped zoom. Neither path can rotate the scene. */
export class WheelGesture {
  private last = -Infinity;
  private pinch = false;

  reset(): void {
    this.last = -Infinity;
  }

  isPinch(
    event: Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'timeStamp' | 'ctrlKey'>
  ): boolean {
    if (!event.ctrlKey || event.deltaMode !== 0) {
      this.reset();
      return false;
    }
    const { deltaX, deltaY, timeStamp } = event;
    if (timeStamp < this.last || timeStamp - this.last > 160) {
      const step = Math.max(Math.abs(deltaX), Math.abs(deltaY));
      this.pinch = step < 18 || (step < 48 && !Number.isInteger(step));
    }
    this.last = timeStamp;
    return this.pinch;
  }
}
