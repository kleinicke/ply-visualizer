import * as THREE from 'three';
import { panCamera, stopCameraMomentum } from './utils/navigationMotion';

export interface TouchNavigationControls {
  enabled: boolean;
  target: THREE.Vector3;
  minDistance?: number;
  maxDistance?: number;
  update(): void;
}

interface Options {
  camera: THREE.PerspectiveCamera;
  element: HTMLElement;
  getControls(): TouchNavigationControls;
  onAim?(dx: number, dy: number): boolean;
  onChange(trackpadRoll?: boolean): void;
  onDoubleTap(clientX: number, clientY: number): void;
}

interface Pair {
  first: THREE.Vector2;
  second: THREE.Vector2;
  distance: number;
  angle: number;
}

// WebKit reports cumulative degrees clockwise and scale since gesturestart.
interface WebKitGesture extends Event {
  rotation: number;
  scale: number;
}

interface Tap {
  pointerId: number;
  start: THREE.Vector2;
  current: THREE.Vector2;
  startedAt: number;
}

const TAP_MOVE = 14;
const TAP_TIME = 450;
const DOUBLE_TAP_DISTANCE = 32;
const DOUBLE_TAP_TIME = 450;
const POLAR_EPSILON = 1e-4;

function wrappedAngleDelta(next: number, previous: number): number {
  let delta = next - previous;
  while (delta > Math.PI) {
    delta -= Math.PI * 2;
  }
  while (delta < -Math.PI) {
    delta += Math.PI * 2;
  }
  return delta;
}

/** Purpose-built touch navigation, intentionally independent of mouse controls. */
export class TouchNavigationController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly element: HTMLElement;
  private readonly getControls: () => TouchNavigationControls;
  private readonly onAim: Options['onAim'];
  private readonly onChange: Options['onChange'];
  private readonly onDoubleTap: (x: number, y: number) => void;
  private readonly pointers = new Map<number, THREE.Vector2>();
  private inputMode: 'pointer' | 'touch' | null = null;
  private trackpad: { controls: TouchNavigationControls; degrees: number; scale: number } | null =
    null;
  private sessionControls: TouchNavigationControls | null = null;
  private controlsWereEnabled = true;
  private worldUp = new THREE.Vector3(0, 1, 0);
  private lastOne: THREE.Vector2 | null = null;
  private lastPair: Pair | null = null;
  private panStart: Pair | null = null;
  private pendingPair: { frame: number | null; pointerId: number } | null = null;
  private hadMultiple = false;
  private tap: Tap | null = null;
  private previousTap: { position: THREE.Vector2; completedAt: number } | null = null;

  constructor(options: Options) {
    this.camera = options.camera;
    this.element = options.element;
    this.getControls = options.getControls;
    this.onAim = options.onAim;
    this.onChange = options.onChange;
    this.onDoubleTap = options.onDoubleTap;
    window.addEventListener('blur', this.cancelSession);
    document.addEventListener('visibilitychange', this.cancelSession);
    this.element.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    window.addEventListener('pointermove', this.onPointerMove, { capture: true, passive: false });
    window.addEventListener('pointerup', this.onPointerUp, { capture: true });
    window.addEventListener('pointercancel', this.onPointerUp, { capture: true });
    this.element.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.element.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.element.addEventListener('touchend', this.onTouchEnd);
    this.element.addEventListener('touchcancel', this.onTouchEnd);
    this.element.addEventListener('gesturestart', this.onGestureStart, { passive: false });
    this.element.addEventListener('gesturechange', this.onGestureChange, { passive: false });
    this.element.addEventListener('gestureend', this.onGestureEnd, { passive: false });
    this.element.addEventListener('viewer-rotate', this.onNativeRotation);
  }

  dispose(): void {
    window.removeEventListener('blur', this.cancelSession);
    document.removeEventListener('visibilitychange', this.cancelSession);
    this.element.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    window.removeEventListener('pointermove', this.onPointerMove, { capture: true });
    window.removeEventListener('pointerup', this.onPointerUp, { capture: true });
    window.removeEventListener('pointercancel', this.onPointerUp, { capture: true });
    this.element.removeEventListener('touchstart', this.onTouchStart);
    this.element.removeEventListener('touchmove', this.onTouchMove);
    this.element.removeEventListener('touchend', this.onTouchEnd);
    this.element.removeEventListener('touchcancel', this.onTouchEnd);
    this.element.removeEventListener('gesturestart', this.onGestureStart);
    this.element.removeEventListener('gesturechange', this.onGestureChange);
    this.element.removeEventListener('gestureend', this.onGestureEnd);
    this.element.removeEventListener('viewer-rotate', this.onNativeRotation);
    this.cancelSession();
  }

  private readonly cancelSession = (): void => {
    this.trackpad = null;
    this.clearPendingPair();
    this.endSession();
    this.pointers.clear();
    this.previousTap = null;
    this.inputMode = null;
  };

  private readonly onGestureStart = (event: Event): void => {
    this.trackpad = null;
    // On iOS the same fingers can produce both touch and gesture events.
    // Direct touches own the interaction, including two-finger pan.
    if (this.inputMode) {
      event.preventDefault();
      return;
    }
    const controls = this.getControls();
    if (event.defaultPrevented || !controls.enabled) {
      return;
    }
    event.preventDefault();
    this.trackpad = { controls, degrees: 0, scale: 1 };
    stopCameraMomentum(controls);
  };

  private readonly onGestureChange = (event: Event): void => {
    const previous = this.trackpad;
    if (!previous) {
      return;
    }
    if (previous.controls !== this.getControls() || !previous.controls.enabled || this.inputMode) {
      this.trackpad = null;
      return;
    }
    event.preventDefault();
    const { rotation, scale } = event as WebKitGesture;
    if (!Number.isFinite(rotation) || !Number.isFinite(scale) || scale <= 0) {
      return;
    }
    const angle = THREE.MathUtils.degToRad(rotation - previous.degrees);
    const zoom = previous.scale / scale;
    previous.degrees = rotation;
    previous.scale = scale;
    if (!angle && zoom === 1) {
      return;
    }
    this.roll(angle);
    if (zoom !== 1) {
      this.zoom(zoom);
    }
    this.onChange(angle !== 0);
  };

  private readonly onGestureEnd = (event: Event): void => {
    if (this.trackpad) {
      event.preventDefault();
    }
    this.trackpad = null;
  };

  // Embedded hosts can forward relative clockwise degrees without emulating
  // Safari's gesture lifecycle or sending fake wheel input.
  private readonly onNativeRotation = (event: Event): void => {
    const degrees = (event as CustomEvent<number>).detail;
    const controls = this.getControls();
    if (
      this.inputMode ||
      this.trackpad ||
      !controls.enabled ||
      !Number.isFinite(degrees) ||
      !degrees
    ) {
      return;
    }
    stopCameraMomentum(controls);
    this.roll(THREE.MathUtils.degToRad(degrees));
    this.onChange(true);
  };

  private clearPendingPair(): void {
    if (!this.pendingPair) {
      return;
    }
    if (this.pendingPair.frame !== null) {
      cancelAnimationFrame(this.pendingPair.frame);
    }
    this.pendingPair = null;
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') {
      return;
    }
    this.claim(event);
    this.inputMode = 'pointer';
    this.pointers.set(event.pointerId, new THREE.Vector2(event.clientX, event.clientY));
    if (this.pointers.size === 1) {
      this.beginSession();
      this.lastOne = this.pointers.get(event.pointerId)!.clone();
      this.startTap(event.pointerId, event.clientX, event.clientY);
    } else {
      this.startPair();
    }
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !this.pointers.has(event.pointerId)) {
      return;
    }
    this.claim(event);
    this.pointers.set(event.pointerId, new THREE.Vector2(event.clientX, event.clientY));
    this.updateTap(event.pointerId, event.clientX, event.clientY);
    // A shared drag arrives as two pointer events. Applying the first alone
    // would briefly roll and zoom. Give its partner until the next frame,
    // then update even if one finger stayed still for a pinch.
    if (this.pointers.size === 2) {
      if (!this.pendingPair || event.pointerId === this.pendingPair.pointerId) {
        if (this.pendingPair?.frame == null) {
          this.pendingPair = {
            pointerId: event.pointerId,
            frame: requestAnimationFrame(() => {
              // Remember which finger moved. If its partner arrives in a
              // later frame we can finish the shared drag immediately.
              if (this.pendingPair) {
                this.pendingPair.frame = null;
                this.applyGesture();
              }
            }),
          };
        }
        return;
      }
      this.clearPendingPair();
    }
    this.applyGesture();
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !this.pointers.has(event.pointerId)) {
      return;
    }
    this.claim(event);
    if (this.pendingPair) {
      const queued = this.pendingPair.frame !== null;
      this.clearPendingPair();
      if (queued && event.type !== 'pointercancel') {
        this.applyGesture();
      }
    }
    if (!this.hadMultiple && event.type !== 'pointercancel') {
      this.finishTap(event.pointerId, event.clientX, event.clientY);
    }
    this.pointers.delete(event.pointerId);
    this.afterFingerLift();
  };

  private readonly onTouchStart = (event: TouchEvent): void => {
    if (this.inputMode === 'pointer') {
      return;
    }
    event.preventDefault();
    this.inputMode = 'touch';
    this.syncTouches(event.touches);
    if (this.pointers.size === 1) {
      this.beginSession();
      const [id, point] = [...this.pointers.entries()][0];
      this.lastOne = point.clone();
      this.startTap(id, point.x, point.y);
    } else {
      this.startPair();
    }
  };

  private readonly onTouchMove = (event: TouchEvent): void => {
    if (this.inputMode !== 'touch') {
      return;
    }
    event.preventDefault();
    this.syncTouches(event.touches);
    if (this.pointers.size === 1 && this.tap) {
      const point = this.pointers.get(this.tap.pointerId);
      if (point) {
        this.updateTap(this.tap.pointerId, point.x, point.y);
      }
    }
    this.applyGesture();
  };

  private readonly onTouchEnd = (event: TouchEvent): void => {
    if (this.inputMode !== 'touch') {
      return;
    }
    if (!this.hadMultiple && event.type !== 'touchcancel' && this.tap) {
      this.finishTap(this.tap.pointerId, this.tap.current.x, this.tap.current.y);
    }
    this.syncTouches(event.touches);
    this.afterFingerLift();
  };

  private beginSession(): void {
    this.trackpad = null;
    if (this.sessionControls) {
      return;
    }
    const controls = this.getControls();
    this.sessionControls = controls;
    this.controlsWereEnabled = controls.enabled;
    controls.enabled = false;
    stopCameraMomentum(controls);
    this.worldUp.copy(this.camera.up);
    if (this.worldUp.lengthSq() === 0) {
      this.worldUp.set(0, 1, 0);
    }
    this.worldUp.normalize();
    this.camera.up.copy(this.worldUp);
    this.hadMultiple = false;
  }

  private endSession(): void {
    if (!this.sessionControls) {
      return;
    }
    stopCameraMomentum(this.sessionControls);
    this.sessionControls.enabled = this.controlsWereEnabled;
    this.sessionControls = null;
    this.lastOne = null;
    this.lastPair = this.panStart = null;
    this.hadMultiple = false;
    this.tap = null;
  }

  private startPair(): void {
    // A touchstart can include both fingers at once.
    this.clearPendingPair();
    this.beginSession();
    this.hadMultiple = true;
    this.tap = null;
    this.previousTap = null;
    this.lastOne = null;
    this.lastPair = this.panStart = this.pointers.size === 2 ? this.pair() : null;
  }

  private afterFingerLift(): void {
    if (this.pointers.size === 2) {
      // A third finger lifted. The remaining pair can have different IDs.
      this.startPair();
    } else if (this.pointers.size === 1) {
      this.lastPair = this.panStart = null;
      this.lastOne = [...this.pointers.values()][0].clone();
    } else if (this.pointers.size === 0) {
      this.endSession();
      this.inputMode = null;
    }
  }

  private applyGesture(): void {
    if (this.pointers.size === 1) {
      const point = [...this.pointers.values()][0];
      if (this.lastOne) {
        const dx = point.x - this.lastOne.x;
        const dy = point.y - this.lastOne.y;
        if (!this.onAim?.(dx, dy)) {
          this.orbit(dx, dy);
        }
      }
      this.lastOne = point.clone();
      return;
    }
    if (this.pointers.size !== 2) {
      return;
    }
    const next = this.pair();
    const previous = this.lastPair;
    this.lastPair = next;
    if (!previous) {
      return;
    }

    // Zoom and roll independently of any translation.
    this.roll(wrappedAngleDelta(next.angle, previous.angle));
    this.zoom(previous.distance / next.distance);
    this.pan(next);
    this.onChange();
  }

  private zoom(factor: number): void {
    const controls = this.getControls();
    const eye = this.camera.position.clone().sub(controls.target);
    eye.setLength(
      THREE.MathUtils.clamp(
        eye.length() * factor,
        controls.minDistance ?? 0.001,
        controls.maxDistance ?? 50000
      )
    );
    this.camera.position.copy(controls.target).add(eye);
    this.camera.lookAt(controls.target);
  }

  private pan(pair: Pair): void {
    const start = this.panStart;
    if (!start) {
      return;
    }
    const a = pair.first.clone().sub(start.first);
    const b = pair.second.clone().sub(start.second);
    // Pointer events arrive one finger at a time. Wait for both, then only
    // follow a shared drag. An asymmetric pinch or twist keeps its pivot.
    if (!a.lengthSq() || !b.lengthSq()) {
      return;
    }
    this.panStart = pair;
    // Ignore noise at a nearly stationary fingertip during an anchored
    // pinch. Otherwise 1 px of jitter can release a long accumulated drag.
    const short = Math.min(a.lengthSq(), b.lengthSq());
    if (a.dot(b) <= 0 || Math.max(a.lengthSq(), b.lengthSq()) > 9 * short) {
      return;
    }
    const delta = a.add(b).multiplyScalar(0.5);
    panCamera(this.camera, this.getControls().target, this.element.clientHeight, delta.x, delta.y);
  }

  private orbit(dx: number, dy: number, notify = true): void {
    if (dx === 0 && dy === 0) {
      return;
    }
    const controls = this.getControls();
    const eye = this.camera.position.clone().sub(controls.target);
    if (eye.lengthSq() === 0) {
      return;
    }
    const yUp = new THREE.Vector3(0, 1, 0);
    const toY = new THREE.Quaternion().setFromUnitVectors(this.worldUp, yUp);
    eye.applyQuaternion(toY);
    const spherical = new THREE.Spherical().setFromVector3(eye);
    const height = Math.max(1, this.element.getBoundingClientRect().height);
    spherical.theta -= (2 * Math.PI * dx) / height;
    spherical.phi -= (2 * Math.PI * dy) / height;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi, POLAR_EPSILON, Math.PI - POLAR_EPSILON);
    eye.setFromSpherical(spherical).applyQuaternion(toY.invert());
    this.camera.position.copy(controls.target).add(eye);
    this.camera.up.copy(this.worldUp);
    this.camera.lookAt(controls.target);
    if (notify) {
      this.onChange();
    }
  }

  private roll(angle: number): void {
    if (angle === 0) {
      return;
    }
    const controls = this.getControls();
    const viewDirection = controls.target.clone().sub(this.camera.position);
    if (viewDirection.lengthSq() === 0) {
      return;
    }
    viewDirection.normalize();
    this.camera.up.applyAxisAngle(viewDirection, -angle).normalize();
    // If one finger remains after the twist, its stable-up orbit must preserve
    // the newly chosen up direction rather than snapping back to the old one.
    this.worldUp.copy(this.camera.up);
    this.camera.lookAt(controls.target);
  }

  private pair(): Pair {
    // TouchList order can change even when both fingers are still down.
    const [[a, p], [b, q]] = [...this.pointers];
    const [first, second] = a < b ? [p, q] : [q, p];
    return {
      first: first.clone(),
      second: second.clone(),
      distance: Math.max(1, first.distanceTo(second)),
      angle: Math.atan2(second.y - first.y, second.x - first.x),
    };
  }

  private syncTouches(touches: TouchList): void {
    this.pointers.clear();
    for (let i = 0; i < touches.length; i++) {
      const touch = touches.item(i);
      if (touch) {
        this.pointers.set(touch.identifier, new THREE.Vector2(touch.clientX, touch.clientY));
      }
    }
  }

  private claim(event: PointerEvent): void {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  private startTap(pointerId: number, x: number, y: number): void {
    const point = new THREE.Vector2(x, y);
    this.tap = { pointerId, start: point.clone(), current: point, startedAt: performance.now() };
  }

  private updateTap(pointerId: number, x: number, y: number): void {
    if (!this.tap || this.tap.pointerId !== pointerId) {
      return;
    }
    this.tap.current.set(x, y);
    if (this.tap.current.distanceTo(this.tap.start) > TAP_MOVE) {
      this.tap = null;
    }
  }

  private finishTap(pointerId: number, x: number, y: number): void {
    const tap = this.tap;
    this.tap = null;
    if (!tap || tap.pointerId !== pointerId) {
      return;
    }
    const now = performance.now();
    const position = new THREE.Vector2(x, y);
    if (now - tap.startedAt > TAP_TIME || position.distanceTo(tap.start) > TAP_MOVE) {
      return;
    }
    if (
      this.previousTap &&
      now - this.previousTap.completedAt <= DOUBLE_TAP_TIME &&
      position.distanceTo(this.previousTap.position) <= DOUBLE_TAP_DISTANCE
    ) {
      this.previousTap = null;
      this.onDoubleTap(x, y);
    } else {
      this.previousTap = { position, completedAt: now };
    }
  }
}
