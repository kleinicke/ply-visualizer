import * as THREE from 'three';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { createNavigationState } from './state/navigation.svelte';

// Based on @deivse's flyNavigation in #16. Movement follows the current view
// even when a scan is tilted. The ordinary shortcuts stay in place until the
// user explicitly enables flight in this viewer.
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
    staticMoving?: boolean;
    rotateSpeed?: number;
  };
  controlType: string;
  initializeControls(): void;
  requestRender(): void;
}

function editing(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(
      'input,select,textarea,[contenteditable="true"],[role="textbox"],[role="dialog"],[role="menu"]'
    )
  );
}

export class FlyNavigation {
  readonly state = createNavigationState();
  private held = new Set<string>();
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
      if (editing(event.target)) {
        this.stop();
      }
    });
    lifetime.listen(
      document,
      'keydown',
      event => {
        if (!this.state.fly || event.defaultPrevented || event.isComposing) {
          return;
        }
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          editing(event.target) ||
          document.querySelector('dialog[open],[aria-modal="true"]')
        ) {
          this.stop();
          return;
        }
        if (event.key === 'Escape') {
          const comparison = this.host.comparison.state;
          if (comparison.open || comparison.selecting) {
            this.stop();
            return;
          }
          this.setMode('fly', false);
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        this.sprint = event.shiftKey;
        if (!movement.has(event.code) || !this.host.controls.enabled) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (!this.held.size) {
          this.last = performance.now();
        }
        this.held.add(event.code);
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
      },
      true
    );
    lifetime.listen(
      canvas,
      'pointerdown',
      event => {
        if (
          !this.aiming ||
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
    this.held.clear();
    this.sprint = false;
    this.release();
  }

  setMode(mode: 'fly' | 'trackpad', on: boolean): void {
    if (this.host.controlType !== 'legacy-trackball' || this.state[mode] === on) {
      return;
    }
    this.stop();
    this.state[mode] = on;
    // Discard any prior gesture and make the next one non-inertial. Reuse
    // the viewer's public reset so we never edit Three.js private deltas.
    const enabled = this.host.controls.enabled;
    this.host.initializeControls();
    this.host.controls.enabled = enabled;
    this.host.requestRender();
  }

  controlsChanged(): void {
    this.stop();
    if (this.host.controlType !== 'legacy-trackball') {
      this.state.fly = false;
      this.state.trackpad = false;
    } else if (this.state.fly || this.state.trackpad) {
      this.host.controls.staticMoving = true;
    }
  }

  private get aiming(): boolean {
    return this.state.fly && (this.state.alwaysAim || this.held.size > 0);
  }

  update(now: number): void {
    if (!this.held.size) {
      return;
    }
    const { camera, controls } = this.host;
    if (!controls.enabled || document.hidden) {
      this.stop();
      return;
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
    move.multiplyScalar(distance * 0.6 * this.state.speed * (this.sprint ? 4 : 1) * dt);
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
      !this.state.trackpad ||
      !controls.enabled ||
      event.defaultPrevented ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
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
      const pixel =
        (2 * eye.length() * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2)) /
        height;
      const offset = new THREE.Vector3(dx, -dy, 0)
        .multiplyScalar(pixel)
        .applyQuaternion(camera.quaternion);
      controls.target.add(offset);
      camera.position.add(offset);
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
      camera.up.applyQuaternion(q);
      camera.position.copy(controls.target).add(eye.applyQuaternion(q));
    }
    camera.lookAt(controls.target);
    this.host.requestRender();
  }
}
