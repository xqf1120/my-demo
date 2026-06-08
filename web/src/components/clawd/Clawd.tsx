"use client";

import { useEffect, useRef } from "react";
import { CANVAS_SIZE, createRenderer, Particle } from "./engine";
import { ClawdState, STATE_RENDERERS } from "./states";

type Props = {
  state: ClawdState;
  audioLevel?: number;
  size?: number; // 屏幕像素大小（CSS 控制）
};

export default function Clawd({ state, audioLevel = 0, size = 360 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<ClawdState>(state);
  const audioRef = useRef<number>(audioLevel);
  const stateFrameRef = useRef<number>(0); // 当前状态内的帧计数

  useEffect(() => {
    stateRef.current = state;
    stateFrameRef.current = 0; // 切状态时帧归零，让动画从头放
  }, [state]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const renderer = createRenderer(ctx);
    const particles: Particle[] = [];
    let raf = 0;
    let lastT = performance.now();
    let acc = 0;
    const FPS = 30;
    const STEP = 1000 / FPS;

    function loop(now: number) {
      const dt = now - lastT;
      lastT = now;
      acc += dt;
      // 控制在 30fps
      while (acc >= STEP) {
        stateFrameRef.current += 1;
        acc -= STEP;
      }
      const renderFn = STATE_RENDERERS[stateRef.current];
      renderFn({
        r: renderer,
        f: stateFrameRef.current,
        particles,
        audioLevel: audioRef.current,
      });
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_SIZE}
      height={CANVAS_SIZE}
      style={{
        width: size,
        height: size,
        imageRendering: "pixelated",
        borderRadius: 12,
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        display: "block",
      }}
    />
  );
}
