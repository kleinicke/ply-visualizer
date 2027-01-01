import * as THREE from 'three';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { createNavigationState } from './state/navigation.svelte';
import { panCamera, stopCameraMomentum } from './utils/navigationMotion';
import { WheelGesture } from './wheelGesture';

// Based on @deivse's flyNavigation in #16. Defer the four single-letter
// shortcuts shared with flight until release. A chord or a drag is unambiguous.
const HOLD_MS = 180;
// At 1×, travel this many camera-to-pivot distances per second.
const FLIGHT_SPEED = 1.2;
const movement = new Map([
  ['KeyW', [0, 0, 1]],
  ['KeyS', [0, 0, -1]],
  ['KeyA', [-1, 0, 0]],
  ['KeyD', [1, 0, 0]],
  ['KeyE', [0, 1, 0]],
  ['KeyQ', [0, -1, 0]],
]);

interface Host {
  comparison: { state: { open: boolean; selecting: boolean } };
  camera: THREE.PerspectiveCamera;
  renderer: { domElement: HTMLElement };
  controls: {
    target: THREE.Vector3;
    enabled: boolean;
    rotateSpeed?: number;
  };
  controlType: string;
  runNavigationShortcut(key: string): boolean;
  requestRender(): void;
}

export function editingNavigationTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(
      'input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="dialog"],[role="menu"]'
    )
  );
}

export class FlyNavigation {
  readonly state = createNavigationState();
  private held = new Set<string>();
  private pending?: { code: string; key: string; since: number };
  private scrollGesture = new WheelGesture();
  private sprint = false;
  private drag?: { id: number; x: number; y: number };
  private last = 0;
  constructor(private readonly host: Host) {}

  install(lifetime: ViewerLifetime): void {
    const canvas = this.host.renderer.domElement;
    const stop = () => this.stop();
    lifetime.add(stop);
    lifetime.listen(window, 'blur', stop);
    lifetime.listen(document, 'visibilitychange', stop);
    lifetime.listen(document, 'focusin', event => {
      if (editingNavigationTarget(event.target)) {
        this.stop();
      }
    });
    lifetime.listen(
      document,
      'keydown',
      event => {
        if (!this.canFly || event.defaultPrevented || event.isComposing) {
          return;
        }
        if (this.blocked(event)) {
          this.stop();
          return;
        }
        if (event.key === 'Escape') {
          const comparison = this.host.comparison.state;
          const active = this.pending || this.held.size || this.drag || this.state.alwaysAim;
          this.stop();
          if (comparison.open || comparison.selecting) {
            return;
          }
          if (this.state.flight === 'immediate') {
            this.state.flight = 'off';
          } else if (!active) {
            return;
          }
          this.state.alwaysAim = false;
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        this.sprint = event.shiftKey;
        if (!movement.has(event.code) || !this.host.controls.enabled) {
          return;
        }
        const key = event.key.toLowerCase();
        // Preserve letter shortcuts on layouts where the same physical key
        // produces a different letter. Immediate mode uses physical positions.
        if (this.state.flight === 'hold' && event.code !== 'Key' + key.toUpperCase()) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat || this.held.has(event.code) || this.pending?.code === event.code) {
          return;
        }
        const now = performance.now();
        if (
          this.state.flight === 'hold' &&
          !this.held.size &&
          !this.pending &&
          !this.sprint &&
          !this.drag
        ) {
          this.pending = { code: event.code, key, since: now };
        } else {
          this.beginFlight(now);
          this.held.add(event.code);
        }
        this.host.requestRender();
      },
      true
    );
    lifetime.listen(
      window,
      'keyup',
      event => {
        this.held.delete(event.code);
        this.sprint = event.shiftKey;
        if (this.pending?.code !== event.code) {
          return;
        }
        const { key, since } = this.pending;
        this.pending = undefined;
        if (
          performance.now() - since < HOLD_MS &&
          this.canFly &&
          this.host.controls.enabled &&
          !document.hidden &&
          !event.defaultPrevented &&
          !event.isComposing &&
          !this.blocked(event)
        ) {
          this.host.runNavigationShortcut(key);
        }
      },
      true
    );
    lifetime.listen(
      canvas,
      'pointerdown',
      event => {
        if (
          event.pointerType === 'touch' ||
          (!this.aiming && !this.pending) ||
          this.drag ||
          !event.isPrimary ||
          event.button !== 0 ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        ) {
          return;
        }
        if (!this.host.controls.enabled || event.defaultPrevented) {
          return;
        }
        event.stopImmediatePropagation();
        event.preventDefault();
        this.beginFlight(performance.now());
        canvas.setPointerCapture(event.pointerId);
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      },
      true
    );
    lifetime.listen(
      canvas,
      'pointermove',
      event => {
        const drag = this.drag;
        if (!drag || drag.id !== event.pointerId) {
          return;
        }
        event.stopImmediatePropagation();
        if (this.host.controls.enabled) {
          this.aim(event.clientX - drag.x, event.clientY - drag.y);
        }
        drag.x = event.clientX;
        drag.y = event.clientY;
      },
      true
    );
    const end = (event: PointerEvent) => {
      if (event.pointerId === this.drag?.id) {
        this.release();
      }
    };
    lifetime.listen(canvas, 'pointerup', end, true);
    lifetime.listen(canvas, 'lostpointercapture', end, true);
    lifetime.listen(canvas, 'pointercancel', end, true);
    lifetime.listen(canvas, 'wheel', event => this.wheel(event), { capture: true, passive: false });
  }

  private release(): void {
    if (!this.drag) {
      return;
    }
    const { id } = this.drag;
    this.drag = undefined;
    const canvas = this.host.renderer.domElement;
    if (canvas.hasPointerCapture(id)) {
      canvas.releasePointerCapture(id);
    }
  }

  private stop(): void {
    this.pending = undefined;
    this.held.clear();
    this.scrollGesture.reset();
    this.sprint = false;
    this.release();
  }

  controlsChanged(): void {
    this.stop();
  }

  private blocked(event: KeyboardEvent): boolean {
    return (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      editingNavigationTarget(event.target) ||
      !!document.querySelector('dialog[open],[aria-modal="true"]')
    );
  }

  private get canFly(): boolean {
    return this.host.controlType === 'legacy-trackball' && this.state.flight !== 'off';
  }

  private get aiming(): boolean {
    return this.canFly && (this.state.alwaysAim || this.held.size > 0);
  }

  private beginFlight(now: number): void {
    if (!this.held.size) {
      stopCameraMomentum(this.host.controls);
      this.last = now;
    }
    if (this.pending) {
      this.held.add(this.pending.code);
      this.pending = undefined;
    }
  }

  update(now: number): void {
    if (!this.pending && !this.held.size) {
      return;
    }
    const { camera, controls } = this.host;
    if (!controls.enabled || document.hidden) {
      this.stop();
      return;
    }
    if (this.pending) {
      if (now - this.pending.since < HOLD_MS) {
        return;
      }
      this.beginFlight(now);
    }
    const dt = Math.max(0, Math.min((now - this.last) / 1000, 0.08));
    this.last = now;
    let right = 0,
      up = 0,
      forward = 0;
    for (const key of this.held) {
      const [x, y, z] = movement.get(key)!;
      right += x;
      up += y;
      forward += z;
    }
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const axis = camera.up.clone().normalize();
    const side = new THREE.Vector3().crossVectors(direction, axis).normalize();
    const move = direction
      .multiplyScalar(forward)
      .addScaledVector(side, right)
      .addScaledVector(axis, up)
      .normalize();
    const distance = Math.max(camera.position.distanceTo(controls.target), 1e-3);
    move.multiplyScalar(distance * FLIGHT_SPEED * this.state.speed * (this.sprint ? 4 : 1) * dt);
    camera.position.add(move);
    controls.target.add(move);
    this.host.requestRender();
  }

  private aim(dx: number, dy: number): void {
    const { camera, controls } = this.host;
    const up = camera.up.clone().normalize();
    const distance = Math.max(1e-3, camera.position.distanceTo(controls.target));
    const scale = 0.003 * this.state.sensitivity;
    const dir = camera.getWorldDirection(new THREE.Vector3()).applyAxisAngle(up, -dx * scale);
    const side = new THREE.Vector3().crossVectors(dir, up);
    if (side.lengthSq() > 1e-10) {
      const polar = dir.angleTo(up);
      const next = THREE.MathUtils.clamp(polar + dy * scale, 0.01, Math.PI - 0.01);
      dir.applyAxisAngle(side.normalize(), polar - next);
    }
    controls.target.copy(camera.position).addScaledVector(dir, distance);
    camera.lookAt(controls.target);
    this.host.requestRender();
  }

  private wheel(event: WheelEvent): void {
    const { controls, camera, renderer } = this.host;
    if (
      !(controls instanceof TrackballControls) ||
      !controls.enabled ||
      event.defaultPrevented ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    // A precise mouse wheel and a two-finger scroll can emit identical events.
    // Only the explicit Rotate setting may turn scrolling into camera motion.
    const pinch = this.scrollGesture.isPinch(event);
    if (this.state.scroll !== 'rotate' && !pinch) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    stopCameraMomentum(controls);
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const dx = event.deltaX * unit,
      dy = event.deltaY * unit;
    const height = renderer.domElement.clientHeight || 1;
    const eye = camera.position.clone().sub(controls.target);
    if (event.ctrlKey) {
      const distance = THREE.MathUtils.clamp(
        eye.length() * Math.exp(THREE.MathUtils.clamp(dy * 0.01, -2, 2)),
        0.001,
        50000
      );
      camera.position.copy(controls.target).add(eye.setLength(distance));
    } else if (event.shiftKey) {
      panCamera(camera, controls.target, height, -dx, -dy);
    } else if (this.aiming) {
      this.aim(-dx, -dy);
      return;
    } else {
      const width = renderer.domElement.clientWidth || 1;
      const move = new THREE.Vector3(-dx, dy, 0).applyQuaternion(camera.quaternion);
      const axis = new THREE.Vector3().crossVectors(move, eye);
      if (axis.lengthSq() < 1e-15) {
        return;
      }
      const angle = Math.min(
        Math.PI / 2,
        (2 * move.length() * (controls.rotateSpeed ?? 5)) / width
      );
      const q = new THREE.Quaternion().setFromAxisAngle(axis.normalize(), angle);
      // We intercept the wheel before TrackballControls. Mirror its start/end
      // pair so each orbit step refreshes the same pivot timer as a drag.
      controls.dispatchEvent({ type: 'start' });
      camera.up.applyQuaternion(q);
      camera.position.copy(controls.target).add(eye.applyQuaternion(q));
      controls.dispatchEvent({ type: 'end' });
    }
    camera.lookAt(controls.target);
    this.host.requestRender();
  }
}
