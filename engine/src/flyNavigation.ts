import * as THREE from 'three';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import type { ControlType } from './controlSchemeSwitcher';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { createNavigationState } from './state/navigation.svelte';
import { alignTurnAxisToView, panCamera, stopCameraMomentum } from './utils/navigationMotion';
import { WheelGesture } from './wheelGesture';

// Based on @deivse's flyNavigation in #16. At 1×, travel this many
// camera-to-pivot distances per second.
const FLIGHT_SPEED = 0.6;
const TURN_RATE = Math.PI / 2; // radians per second
const travelKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
const turnKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

interface Host {
  controlType: ControlType;
  comparison: { state: { open: boolean; selecting: boolean } };
  camera: THREE.PerspectiveCamera;
  renderer: { domElement: HTMLElement };
  controls: {
    target: THREE.Vector3;
    enabled: boolean;
    rotateSpeed?: number;
  };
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

export class FlyNavigation extends THREE.EventDispatcher<{ start: object; end: object }> {
  readonly state = createNavigationState();
  private travel = new Set<string>();
  private turns = new Set<string>();
  private scrollGesture = new WheelGesture();
  private sprint = false;
  private drag?: { id: number; x: number; y: number };
  private last = 0;
  constructor(private readonly host: Host) {
    super();
  }

  install(lifetime: ViewerLifetime): void {
    const canvas = this.host.renderer.domElement;
    const stop = () => this.stop();
    lifetime.add(stop);
    lifetime.listen(window, 'blur', stop);
    lifetime.listen(document, 'visibilitychange', stop);
    lifetime.listen(document, 'focusin', event => {
      if (editingNavigationTarget(event.target) || this.panelUsesArrows(event.target)) {
        this.stop();
      }
    });
    lifetime.listen(
      document,
      'keydown',
      event => {
        if (event.defaultPrevented || event.isComposing) {
          return;
        }
        if (this.blocked(event)) {
          this.stop();
          return;
        }
        if (event.key === 'Escape') {
          const comparison = this.host.comparison.state;
          const active = this.travel.size || this.turns.size || this.drag;
          this.stop();
          if (!active || comparison.open || comparison.selecting) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (!this.host.controls.enabled) {
          return;
        }
        this.sprint = event.shiftKey;
        // Match letters by physical position, but leave Fn+arrow (Page Up,
        // Home, etc.) and keyboard navigation within the panel alone.
        const turning = turnKeys.has(event.key);
        if (
          turning
            ? this.panelUsesArrows(event.target)
            : !this.state.flight || !travelKeys.has(event.code)
        ) {
          return;
        }
        const keys = turning ? this.turns : this.travel;
        const key = turning ? event.key : event.code;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat || keys.has(key)) {
          return;
        }
        this.beginMotion(performance.now());
        if (this.host.controlType !== 'aim' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          alignTurnAxisToView(this.host.camera, this.host.controls);
        }
        if (turning && !keys.size && this.host.controlType !== 'aim') {
          this.dispatchEvent({ type: 'start' });
        }
        keys.add(key);
        this.host.requestRender();
      },
      true
    );
    lifetime.listen(
      window,
      'keyup',
      event => {
        const arrow = this.turns.has(event.code) ? event.code : event.key;
        if (this.turns.has(arrow) || this.travel.has(event.code)) {
          // A quick tap can start and finish between two rendered frames.
          this.update(performance.now());
          this.travel.delete(event.code);
          if (this.turns.delete(arrow) && !this.turns.size) {
            this.endTurn();
          }
        }
        this.sprint = event.shiftKey;
      },
      true
    );
    lifetime.listen(
      canvas,
      'pointerdown',
      event => {
        if (
          event.pointerType === 'touch' ||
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
        this.beginMotion(performance.now());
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
    this.travel.clear();
    if (this.turns.size) {
      this.turns.clear();
      this.endTurn();
    }
    this.scrollGesture.reset();
    this.sprint = false;
    this.release();
  }

  private endTurn(): void {
    if (this.host.controlType !== 'aim') {
      this.dispatchEvent({ type: 'end' });
    }
  }

  controlsChanged(): void {
    this.stop();
  }

  private panelUsesArrows(target: EventTarget | null): boolean {
    return (
      target instanceof Element && target.matches('[role="tab"],[role="separator"],.tab-content')
    );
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

  private get aiming(): boolean {
    return this.host.controlType === 'aim' || this.travel.size > 0;
  }

  private beginMotion(now: number): void {
    if (!this.travel.size && !this.turns.size) {
      stopCameraMomentum(this.host.controls);
      this.last = now;
    }
  }

  update(now: number): void {
    if (!this.travel.size && !this.turns.size) {
      return;
    }
    const { camera, controls } = this.host;
    if (!controls.enabled || document.hidden) {
      this.stop();
      return;
    }
    const dt = Math.max(0, Math.min((now - this.last) / 1000, 0.08));
    this.last = now;
    if (!dt) {
      return;
    }
    if (this.turns.size) {
      const dx = Number(this.turns.has('ArrowRight')) - Number(this.turns.has('ArrowLeft'));
      const dy = Number(this.turns.has('ArrowDown')) - Number(this.turns.has('ArrowUp'));
      const step = (TURN_RATE * dt) / Math.max(1, Math.hypot(dx, dy));
      if (this.host.controlType === 'aim') {
        this.lookAround(dx * step * this.state.sensitivity, dy * step * this.state.sensitivity);
      } else {
        this.orbit(-dx * step, -dy * step);
      }
    }
    if (!this.travel.size) {
      return;
    }
    const right = Number(this.travel.has('KeyD')) - Number(this.travel.has('KeyA'));
    const up = Number(this.travel.has('KeyE')) - Number(this.travel.has('KeyQ'));
    const forward = Number(this.travel.has('KeyW')) - Number(this.travel.has('KeyS'));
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

  aim(dx: number, dy: number): void {
    const scale = 0.003 * this.state.sensitivity;
    this.lookAround(dx * scale, dy * scale);
  }

  private lookAround(yaw: number, pitch: number): void {
    if (!yaw && !pitch) {
      return;
    }
    const { camera, controls } = this.host;
    const distance = camera.position.distanceTo(controls.target);
    if (!distance) {
      return;
    }
    // Rotate the whole view in camera space. Carrying the screen vertical
    // through the poles avoids both a pitch stop and a sudden 180° flip.
    const axis = new THREE.Vector3(-pitch, -yaw, 0);
    const angle = axis.length();
    camera.rotateOnAxis(axis.normalize(), angle);
    alignTurnAxisToView(camera, controls);
    controls.target.set(0, 0, -distance).applyQuaternion(camera.quaternion).add(camera.position);
    this.host.requestRender();
  }

  private orbit(yaw: number, pitch: number): void {
    if (!yaw && !pitch) {
      return;
    }
    const { camera, controls } = this.host;
    const up = camera.up.clone().normalize();
    const dir = controls.target.clone().sub(camera.position).applyAxisAngle(up, -yaw);
    if (!dir.lengthSq()) {
      return;
    }
    const side = new THREE.Vector3().crossVectors(dir, up);
    if (pitch && side.lengthSq() > 0) {
      const polar = dir.angleTo(up);
      const next = THREE.MathUtils.clamp(polar + pitch, 0.01, Math.PI - 0.01);
      dir.applyAxisAngle(side.normalize(), polar - next);
    }
    camera.position.copy(controls.target).sub(dir);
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
    if (
      (this.host.controlType !== 'legacy-trackball' || this.state.scroll !== 'rotate') &&
      !pinch
    ) {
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
