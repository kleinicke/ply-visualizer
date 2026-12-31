import { loadScalarFields } from '../deferredFields';
import { validateAgentCommand } from './agentValidation';
import { localSessionState } from '../state/localSession.svelte';
import { agentBuild } from './agentBuild';
import { updateAgentLegend } from './agentLegend';
import { captureAgentCanvas } from './agentCapture';
import { compactAgentReply } from './agentReplies';
import { setAgentCamera } from './agentTransforms';
/* eslint-disable @typescript-eslint/naming-convention -- Python MCP wire-format keys */
import * as THREE from 'three';
import { alignmentStatus, agentAlignmentBusy } from './agentAlignment';
import { applyAgentControl, fitAgentView, type ControlHost } from './agentControls';
import { agentAttributes, rememberAgentCamera } from './agentInspection';
import { agentViewState, objectPresentation } from './agentViewState';
import type { SpatialData } from '../interfaces';

export interface AgentViewerHost {
  camera: THREE.PerspectiveCamera;
  controls: { target: THREE.Vector3; update(): void };
  renderer: { domElement: HTMLCanvasElement };
  spatialFiles: readonly SpatialData[];
  meshes: readonly (THREE.Object3D | null)[];
  fitCameraToAllObjects(): void;
  performRender(): void;
  /** Absent on backends that never release their context. */
  gpuResidency?: { ensureResident(): Promise<void> } | null;
}

const rendererId = Array.from(crypto.getRandomValues(new Uint8Array(16)), n =>
  n.toString(16).padStart(2, '0')
).join('');

let previousReply: { id: string; result?: unknown; error?: string } | undefined;

export async function handleAgentCommand(host: AgentViewerHost): Promise<boolean> {
  const response = await fetch(`agent/command?renderer_id=${rendererId}`);
  if (!response.ok) {
    return false;
  }
  const command = await response.json();
  if (!command) {
    return false;
  }
  // A wake-up can race the server clearing an acknowledged command. Replay
  // the reply instead of applying non-idempotent navigation/transforms twice.
  if (previousReply?.id === command.id) {
    await fetch('agent/result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...previousReply, renderer_id: rendererId }),
    });
    return true;
  }
  const reply = await executeAgentCommand(host, command, true);
  previousReply = reply;
  await fetch('agent/result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...reply, renderer_id: rendererId }),
  });
  return true;
}

/** Transport-independent executor shared by MCP and the native VS Code viewer. */
export async function executeAgentCommand(
  host: AgentViewerHost,
  command: { id: string; operation: string; arguments: Record<string, any> },
  requireLocalSession = false
): Promise<{ id: string; result?: any; error?: string }> {
  let reply: { id: string; result?: unknown; error?: string } = { id: command.id };
  try {
    validateAgentCommand(command.operation, command.arguments);
    // A hidden tab or editor may have handed its WebGL context back; captures
    // and readbacks need it live.
    await host.gpuResidency?.ensureResident();
    // Agents list, query and export every attribute, so none may be left undecoded.
    await Promise.all(host.spatialFiles.map(file => loadScalarFields(file)));
    if (requireLocalSession && document.documentElement.dataset.localSession !== 'loaded') {
      throw new Error(
        localSessionState.error
          ? `Scene loading failed: ${localSessionState.error}`
          : 'The scene has not loaded successfully yet.'
      );
    }
    if (command.operation === 'camera' && agentAlignmentBusy(host as unknown as ControlHost)) {
      throw new Error('Alignment is running; wait before changing the camera');
    }
    if (command.operation === 'camera') {
      rememberAgentCamera(host as unknown as ControlHost);
      const args = command.arguments;
      setAgentCamera(host as unknown as ControlHost, args);
      if (args.fit) {
        fitAgentView(host);
      }
    }
    const controlResult = !['camera', 'inspect', 'capture'].includes(command.operation)
      ? await applyAgentControl(
          host as unknown as ControlHost,
          command.operation,
          command.arguments
        )
      : undefined;
    await updateAgentLegend(host as unknown as ControlHost);
    host.performRender();
    const bounds = new THREE.Box3();
    for (const mesh of host.meshes) {
      if (mesh) {
        bounds.expandByObject(mesh);
      }
    }
    const attributes = await agentAttributes(host.spatialFiles);
    reply.result = {
      alignment: alignmentStatus(host as unknown as ControlHost),
      renderer_build: agentBuild,
      rendering: {
        webgl: !!(
          host.renderer.domElement.getContext('webgl2') ||
          host.renderer.domElement.getContext('webgl')
        ),
      },
      renderer_id: rendererId,
      rendered_revision: Number(document.documentElement.dataset.sessionRevision),
      objects: host.spatialFiles.map(file => ({
        ...objectPresentation(host as unknown as ControlHost, host.spatialFiles.indexOf(file)),
        object_index: host.spatialFiles.indexOf(file),
        name: file.fileName,
        source_points: file.sourcePointCount ?? null,
        sample_points: file.sampledPointCount,
        filtered_points:
          file.sourcePointCount === undefined || file.copcScan
            ? null
            : (file.sampledPointCount ?? file.sourcePointCount) - file.vertexCount,
        // `vertices` are then only the points loaded for the current view.
        streamed_from_points: file.copcScan?.pointCount,
        scalar_fields: Object.keys(file.scalarFields ?? {}),
        attributes: attributes[host.spatialFiles.indexOf(file)],
        vertices: file.vertexCount,
        faces: file.faceCount,
        has_colors: file.hasColors,
        has_normals: file.hasNormals,
        visible: (host as unknown as ControlHost).fileEntries.require(
          host.spatialFiles.indexOf(file)
        ).state.visible,
        point_size: (host as unknown as ControlHost).fileEntries.require(
          host.spatialFiles.indexOf(file)
        ).state.pointSize,
        color_mode: (host as unknown as ControlHost).fileEntries.require(
          host.spatialFiles.indexOf(file)
        ).state.colorMode,
        points: (host as unknown as ControlHost).fileEntries.require(
          host.spatialFiles.indexOf(file)
        ).state.pointsVisible,
        mesh: (host as unknown as ControlHost).fileEntries.require(host.spatialFiles.indexOf(file))
          .state.solidVisible,
      })),
      bounds: bounds.isEmpty() ? null : { min: bounds.min.toArray(), max: bounds.max.toArray() },
      ...agentViewState(host as unknown as ControlHost),
    };
    if (controlResult !== undefined) {
      reply.result = {
        ...(reply.result as object),
        ...(controlResult as object),
        camera: {
          ...agentViewState(host as unknown as ControlHost).camera,
          ...(controlResult as { camera?: object }).camera,
        },
      };
    }
    if (command.arguments.detail !== 'full' && command.operation !== 'capture') {
      reply.result = compactAgentReply(
        command.operation,
        reply.result as Record<string, any>,
        command.arguments
      );
    }
    if (
      command.operation === 'capture' ||
      (command.operation === 'selection' && command.arguments.preview)
    ) {
      const canvas = captureAgentCanvas(host as unknown as ControlHost);
      reply.result = {
        ...(command.operation === 'selection' ? (reply.result as object) : {}),
        png: canvas.toDataURL('image/png').split(',')[1],
        width: canvas.width,
        height: canvas.height,
      };
    }
  } catch (error) {
    reply = { id: command.id, error: error instanceof Error ? error.message : String(error) };
  }
  return reply;
}
