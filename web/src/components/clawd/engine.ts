// Clawd 像素引擎 — 移植自 ~/.claude/skills/clawd-animation-skill
// 画布 720x720，逻辑网格 36x36，每格 20x20。所有绘制基于 px(gx, gy, color)。
// 核心约束：身体纯色 #CD6E58，无嘴巴，靠眼神 + 粒子 + 气泡表达情绪。

export const PALETTE = {
  background: { bg: "#F9F7F4", dot: "#E0DDD8", page: "#E8E5E0" },
  stars: { dark: "#333333", mid: "#888888", light: "#BBBBBB" },
  clawd: { body: "#CD6E58", eye: "#000000" },
  ui: { white: "#FFFFFF", bubbleBorder: "#888888", textDark: "#333333" },
  blush: { light: "#F5A89B" },
  heart: { pink: "#E8748A", red: "#D14A6B" },
} as const;

export const PX = 20;
export const GW = 36;
export const GH = 36;
export const CANVAS_SIZE = PX * GW; // 720

// Clawd 身体 14x8 — 直接照抄 skill 中的 CLAWD_BODY
export const CLAWD_BODY = {
  width: 14,
  height: 8,
  data: [
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
    [0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
  ],
  anchors: {
    eyeLeft: { x: 4, y: 1 },
    eyeRight: { x: 9, y: 1 },
  },
} as const;

export type EyeVariant =
  | "forward"
  | "look_right"
  | "look_left"
  | "look_down"
  | "look_up"
  | "blink";

export const EYES: Record<
  EyeVariant,
  { left: { dx: number; dy: number }; right: { dx: number; dy: number }; hidden?: boolean }
> = {
  forward: { left: { dx: 0, dy: 0 }, right: { dx: 0, dy: 0 } },
  look_right: { left: { dx: 1, dy: 0 }, right: { dx: 1, dy: 0 } },
  look_left: { left: { dx: -1, dy: 0 }, right: { dx: -1, dy: 0 } },
  look_down: { left: { dx: 0, dy: 1 }, right: { dx: 0, dy: 1 } },
  look_up: { left: { dx: 0, dy: -1 }, right: { dx: 0, dy: -1 } },
  blink: { left: { dx: 0, dy: 0 }, right: { dx: 0, dy: 0 }, hidden: true },
};

const HEART = [
  [1, 0, 1, 0, 0],
  [1, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0],
];

const STAR_POSITIONS = [
  { x: 4, y: 3, type: "dark" },
  { x: 14, y: 2, type: "dark" },
  { x: 27, y: 1, type: "dark" },
  { x: 31, y: 3, type: "mid" },
  { x: 6, y: 7, type: "dark" },
  { x: 19, y: 5, type: "light" },
  { x: 24, y: 6, type: "mid" },
  { x: 9, y: 10, type: "dark" },
  { x: 2, y: 13, type: "dark" },
  { x: 33, y: 8, type: "dark" },
  { x: 29, y: 12, type: "dark" },
  { x: 7, y: 16, type: "mid" },
  { x: 3, y: 20, type: "dark" },
  { x: 30, y: 18, type: "mid" },
  { x: 1, y: 25, type: "dark" },
  { x: 33, y: 24, type: "dark" },
  { x: 5, y: 30, type: "light" },
  { x: 28, y: 28, type: "mid" },
  { x: 15, y: 9, type: "light" },
  { x: 21, y: 14, type: "mid" },
] as const;

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
  kind: "dot" | "heart";
};

// ─── 工厂：把所有绘制函数绑定到 ctx ──────────────────────────────
export function createRenderer(ctx: CanvasRenderingContext2D) {
  function px(gx: number, gy: number, col: string) {
    ctx.fillStyle = col;
    ctx.fillRect(gx * PX, gy * PX, PX, PX);
  }

  function drawBg() {
    ctx.fillStyle = PALETTE.background.bg;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    for (let gy = 1; gy < GH; gy += 2) {
      for (let gx = 1; gx < GW; gx += 2) {
        ctx.fillStyle = PALETTE.background.dot;
        ctx.beginPath();
        ctx.arc(gx * PX + PX / 2, gy * PX + PX / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStars(f: number) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of STAR_POSITIONS) {
      const twinkle = Math.sin(f * 0.08 + s.x * 0.5 + s.y * 0.3);
      let col: string;
      if (s.type === "dark") col = twinkle > 0 ? PALETTE.stars.dark : PALETTE.stars.mid;
      else if (s.type === "mid") col = twinkle > 0.3 ? PALETTE.stars.mid : PALETTE.stars.light;
      else col = twinkle > 0 ? PALETTE.stars.light : PALETTE.background.dot;
      ctx.fillStyle = col;
      const size = s.type === "dark" ? 14 : 10;
      ctx.font = `bold ${size}px serif`;
      ctx.fillText("✳", s.x * PX + PX / 2, s.y * PX + PX / 2);
    }
  }

  function drawClawd(ox: number, oy: number, opts: { eyes?: EyeVariant } = {}) {
    const eyeVariant = opts.eyes || "forward";
    const bodyCol = PALETTE.clawd.body;
    const eyeCol = PALETTE.clawd.eye;

    for (let r = 0; r < CLAWD_BODY.height; r++) {
      for (let c = 0; c < CLAWD_BODY.width; c++) {
        if (CLAWD_BODY.data[r][c] === 1) px(ox + c, oy + r, bodyCol);
      }
    }
    const ev = EYES[eyeVariant];
    if (!ev.hidden) {
      const el = CLAWD_BODY.anchors.eyeLeft;
      const er = CLAWD_BODY.anchors.eyeRight;
      px(ox + el.x + ev.left.dx, oy + el.y + ev.left.dy, eyeCol);
      px(ox + er.x + ev.right.dx, oy + er.y + ev.right.dy, eyeCol);
    }
  }

  // 腮红：眼睛下方两侧的粉色像素 — 用于 comforting 状态
  function drawBlush(ox: number, oy: number, alpha: number) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    px(ox + 3, oy + 2, PALETTE.blush.light);
    px(ox + 10, oy + 2, PALETTE.blush.light);
    ctx.globalAlpha = 1;
  }

  function drawHeart(hx: number, hy: number, col: string) {
    for (let r = 0; r < HEART.length; r++) {
      for (let c = 0; c < HEART[r].length; c++) {
        if (HEART[r][c] === 1) px(hx + c - 1, hy + r, col);
      }
    }
  }

  // 圆角对话气泡 — 接受像素网格坐标，text 用 Courier 字体
  function drawBubble(bxGrid: number, byGrid: number, text: string) {
    const tw = Math.max(text.length + 2, 4);
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < tw; x++) {
        if ((y === 0 || y === 2) && (x === 0 || x === tw - 1)) continue;
        const isEdge = y === 0 || y === 2 || x === 0 || x === tw - 1;
        px(bxGrid + x, byGrid + y, isEdge ? PALETTE.stars.mid : PALETTE.ui.white);
      }
    }
    px(bxGrid + 1, byGrid + 3, PALETTE.stars.mid);
    ctx.fillStyle = PALETTE.stars.dark;
    ctx.font = "bold 12px Courier New, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(text, (bxGrid + 1) * PX + 3, byGrid * PX + 7);
  }

  function tickParticles(particles: Particle[]) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.life -= 0.02;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.life > 0.15) {
        if (p.kind === "heart") {
          drawHeart(Math.round(p.x), Math.round(p.y), p.col);
        } else {
          px(Math.round(p.x), Math.round(p.y), p.col);
        }
      }
    }
  }

  return { px, drawBg, drawStars, drawClawd, drawBlush, drawHeart, drawBubble, tickParticles };
}

// ─── 通用工具 ────────────────────────────────────────────────
export function addDotParticle(particles: Particle[], x: number, y: number, col: string) {
  particles.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 0.8,
    vy: -Math.random() * 0.8 - 0.3,
    life: 1.0,
    col,
    kind: "dot",
  });
}

export function addHeartParticle(particles: Particle[], x: number, y: number, col: string) {
  particles.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -Math.random() * 0.6 - 0.4,
    life: 1.0,
    col,
    kind: "heart",
  });
}

export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
