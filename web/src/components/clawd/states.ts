// Clawd 状态机：每个状态定义自己的渲染逻辑
// 所有状态都接收 frame 计数器和共享的粒子数组
import {
  PALETTE,
  EyeVariant,
  Particle,
  addDotParticle,
  addHeartParticle,
  easeInOut,
  easeOut,
} from "./engine";

export type ClawdState =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "talking"
  | "comforting"
  | "celebrating";

// Clawd 居中位置（grid 坐标）
const CX = 11; // 居中 x：(36 - 14) / 2 = 11
const CY = 14; // 略偏上的居中 y

type Renderer = ReturnType<typeof import("./engine").createRenderer>;

type StateCtx = {
  r: Renderer;
  f: number; // 当前帧（在状态内单调递增，无总长循环约束）
  particles: Particle[];
  audioLevel?: number; // 0-1，用于 talking/listening 时的呼吸节奏
};

// ─── idle: 缓慢眨眼 + 微浮动 ─────────────────────────────
export function renderIdle({ r, f, particles }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  const float = Math.round(Math.sin(f * 0.04) * 0.5);
  const blinkPhase = f % 90;
  const eyes: EyeVariant = blinkPhase >= 85 ? "blink" : "forward";
  r.drawClawd(CX, CY + float, { eyes });
  r.tickParticles(particles);
}

// ─── greeting: 弹跳两下 + !! 气泡 ─────────────────────────
export function renderGreeting({ r, f, particles }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  // 两次弹跳，前 60 帧
  const t = Math.min(1, f / 60);
  let bounce = 0;
  if (t < 0.5) {
    const p = t / 0.5;
    bounce = -Math.sin(p * Math.PI) * 2;
  } else if (t < 1) {
    const p = (t - 0.5) / 0.5;
    bounce = -Math.sin(p * Math.PI) * 1.2;
  }
  r.drawClawd(CX, CY + Math.round(bounce), { eyes: "forward" });
  if (f > 5 && f < 60) {
    r.drawBubble(CX + 13, CY - 3, "!!");
  }
  r.tickParticles(particles);
}

// ─── listening: 眼神聚焦 + 呼吸式粒子 ─────────────────────
export function renderListening({ r, f, particles, audioLevel = 0 }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  // 呼吸：随音量 + 缓慢正弦
  const breath = Math.sin(f * 0.12) * 0.5 + audioLevel * 1.5;
  const float = Math.round(breath);
  r.drawClawd(CX, CY + float, { eyes: "look_up" });
  // 嘴边/上方升起的浅粒子，象征"在听"
  if (f % 8 === 0) {
    const baseX = (CX + 7) * 1 + (Math.random() - 0.5) * 4;
    addDotParticle(
      particles,
      baseX,
      CY - 1 + (Math.random() - 0.5) * 2,
      PALETTE.stars.light,
    );
  }
  r.tickParticles(particles);
}

// ─── thinking: 看下方 + 省略号气泡 ───────────────────────
export function renderThinking({ r, f, particles }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  r.drawClawd(CX, CY, { eyes: "look_down" });
  // 省略号气泡按节奏长出来
  const phase = Math.floor(f / 20) % 4;
  const dots = ".".repeat(phase);
  if (dots) r.drawBubble(CX + 13, CY - 3, dots);
  r.tickParticles(particles);
}

// ─── talking: 随音量节奏轻跳 ────────────────────────────
export function renderTalking({ r, f, particles, audioLevel = 0 }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  // 嘴部节奏：音量+正弦合成
  const beat = Math.sin(f * 0.45) * 0.5 + 0.5;
  const bounce = -Math.round(beat * audioLevel * 2);
  // 眨眼穿插
  const blinkPhase = f % 110;
  const eyes: EyeVariant = blinkPhase >= 105 ? "blink" : "forward";
  r.drawClawd(CX, CY + bounce, { eyes });
  r.tickParticles(particles);
}

// ─── comforting: 腮红 + 缓慢爱心粒子 ─────────────────────
// 参考 clawd-kiss.html 的腮红+爱心表达温暖
export function renderComforting({ r, f, particles }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  const float = Math.round(Math.sin(f * 0.05) * 0.4);
  // 眨眼周期更长更慢
  const blinkPhase = f % 140;
  const eyes: EyeVariant = blinkPhase >= 130 ? "blink" : "forward";
  r.drawClawd(CX, CY + float, { eyes });
  // 腮红渐显
  const alpha = Math.min(0.85, easeInOut(Math.min(1, f / 45)) * 0.85);
  r.drawBlush(CX, CY + float, alpha);
  // 间或飘出爱心
  if (f > 30 && f % 35 === 0) {
    const side = Math.random() < 0.5 ? -1 : 1;
    addHeartParticle(
      particles,
      CX + 7 + side * (3 + Math.random() * 2),
      CY - 1,
      Math.random() < 0.5 ? PALETTE.heart.pink : PALETTE.heart.red,
    );
  }
  r.tickParticles(particles);
}

// ─── celebrating: 大跳 + 星星粒子 ───────────────────────
export function renderCelebrating({ r, f, particles }: StateCtx) {
  r.drawBg();
  r.drawStars(f);
  // 大幅弹跳
  const phase = (f % 40) / 40;
  const bounce = -Math.round(easeOut(Math.sin(phase * Math.PI)) * 3);
  r.drawClawd(CX, CY + bounce, { eyes: "forward" });
  if (f % 6 === 0) {
    addDotParticle(
      particles,
      CX + 1 + Math.random() * 12,
      CY - 2,
      PALETTE.stars.dark,
    );
  }
  r.tickParticles(particles);
}

export const STATE_RENDERERS: Record<ClawdState, (c: StateCtx) => void> = {
  idle: renderIdle,
  greeting: renderGreeting,
  listening: renderListening,
  thinking: renderThinking,
  talking: renderTalking,
  comforting: renderComforting,
  celebrating: renderCelebrating,
};
