import { useEffect, useRef, useState } from "react";
import {
  AdventureScene,
  type HoverTooltip,
  type SceneSpeechState,
  type SceneWorldState,
} from "./scene/AdventureScene.js";
import type { InteractiveMeta } from "./scene/rooms.js";

interface AdventureCanvasProps {
  worldState: SceneWorldState;
  roomName: string;
  speechState: SceneSpeechState;
  animationsEnabled: boolean;
  forceWebGL: boolean;
  disabled?: boolean;
  onAction: (command: string) => void;
}

export function AdventureCanvas({
  worldState,
  roomName,
  speechState,
  animationsEnabled,
  forceWebGL,
  disabled = false,
  onAction,
}: AdventureCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<AdventureScene | null>(null);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const initialWorldRef = useRef(worldState);
  initialWorldRef.current = worldState;
  const initialSpeechRef = useRef(speechState);
  initialSpeechRef.current = speechState;
  const initialAnimRef = useRef(animationsEnabled);
  initialAnimRef.current = animationsEnabled;

  const [backend, setBackend] = useState<"WebGPU" | "WebGL2" | "Init">("Init");
  const [tooltip, setTooltip] = useState<HoverTooltip | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    setBackend("Init");

    const controller = new AdventureScene(mount, {
      forceWebGL,
      onBackendReady: (activeBackend) => {
        setBackend(activeBackend);
        setRenderError(null);
      },
      onHoverChange: (next) => {
        setTooltip(next);
      },
      onSelectObject: (meta: InteractiveMeta) => {
        if (!disabledRef.current) {
          onActionRef.current(meta.command);
        }
      },
      onError: (msg) => {
        setRenderError(msg);
      },
    });
    controller.syncWorldState(initialWorldRef.current);
    controller.syncSpeechState(initialSpeechRef.current);
    controller.setAnimationsEnabled(initialAnimRef.current);
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, [forceWebGL]);

  useEffect(() => {
    sceneRef.current?.syncWorldState(worldState);
  }, [worldState]);

  useEffect(() => {
    sceneRef.current?.syncSpeechState(speechState);
  }, [speechState]);

  useEffect(() => {
    sceneRef.current?.setAnimationsEnabled(animationsEnabled);
  }, [animationsEnabled]);

  return (
    <div className={`stage-shell ${expanded ? "expanded" : ""}`}>
      <div className="stage-viewport" ref={mountRef} />

      <div className="stage-hud-top">
        <div className="stage-room-pill">
          <span className="stage-room-dot" />
          <span className="stage-room-title">{roomName}</span>
          <span
            className={`backend-pill ${backend === "WebGPU" ? "webgpu" : ""}`}
          >
            {backend === "Init" ? "Starting 3D..." : backend}
          </span>
          {worldState.potionDrunk ? (
            <span className="status-aura-pill">Warmth Aura</span>
          ) : null}
          {!animationsEnabled ? (
            <span className="backend-pill">Static</span>
          ) : null}
        </div>
        <div className="stage-controls">
          <button
            className="stage-btn"
            onClick={() => sceneRef.current?.resetCamera()}
            type="button"
          >
            Reset View
          </button>
          <button
            className="stage-btn"
            onClick={() => setExpanded((prev) => !prev)}
            type="button"
          >
            {expanded ? "Compact" : "Expand 3D"}
          </button>
        </div>
      </div>

      <div className="stage-hud-bottom">
        <span className="stage-hint">
          Drag to orbit · Scroll to zoom · Click objects to act
        </span>
      </div>

      {tooltip ? (
        <div
          className="stage-tooltip"
          style={{
            left: `${Math.min(Math.max(tooltip.x + 14, 12), 420)}px`,
            top: `${Math.max(tooltip.y - 16, 48)}px`,
            borderColor: tooltip.meta.accent,
          }}
        >
          <div className="tooltip-title">{tooltip.meta.label}</div>
          <div className="tooltip-sub">{tooltip.meta.subtitle}</div>
        </div>
      ) : null}

      {renderError ? (
        <div className="stage-error">3D Renderer: {renderError}</div>
      ) : null}
    </div>
  );
}
