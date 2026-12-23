/**
 * Draws what drifts through the air: grain chaff or points of light, plus
 * fireworks. It touches no DOM, so the same class runs inside a Web Worker
 * (the normal case) or on the main thread in browsers without OffscreenCanvas.
 */
export type ParticleShape = "chaff" | "mote";

export type ParticleConfig = {
  width: number;
  height: number;
  dpr: number;
  count: number;
  shape: ParticleShape;
  colors: string[];
  sparkColors: string[];
  /** Pixels per second. Negative blows left, as the north-easterly Harmattan does. */
  wind: number;
  fall: number;
};

export type Burst = { x: number; y: number; size: number; delay: number; instant?: boolean };

export type ParticleCommand =
  | { type: "resize"; width: number; height: number; dpr: number }
  | { type: "scroll"; dy: number; presence: number }
  | { type: "pointer"; x: number; y: number; vx: number; vy: number }
  | { type: "gust"; strength: number }
  | { type: "fireworks"; bursts: Burst[] }
  | { type: "running"; value: boolean };

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type Drifter = {
  x: number;
  y: number;
  /** 0.35 is far away, 1 is close: scales size, speed and opacity together. */
  depth: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  tumble: number;
  phase: number;
  color: string;
};

type Shell = Burst & { age: number; fromX: number };

type Spark = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  age: number;
  life: number;
  color: string;
  width: number;
};

const TAU = Math.PI * 2;
const RISE_SECONDS = 0.95;
const POINTER_REACH = 120;
const SLOW_FRAME = 1 / 34;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

export class ParticleEngine {
  private readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  private readonly ctx: Context;
  private readonly config: ParticleConfig;
  private drifters: Drifter[] = [];
  private shells: Shell[] = [];
  private sparks: Spark[] = [];
  private frame = 0;
  private last = 0;
  private time = 0;
  private gust = 0;
  private presence = 0;
  private presenceTarget = 1;
  private pace = 1 / 60;
  private paceFrames = 0;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, config: ParticleConfig) {
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    if (!ctx) throw new Error("Festive particles need a 2D canvas");
    this.canvas = canvas;
    this.ctx = ctx;
    this.config = { ...config };
    this.resize(config.width, config.height, config.dpr);
    this.drifters = Array.from({ length: config.count }, () => this.createDrifter());
    this.start();
  }

  handle(command: ParticleCommand) {
    switch (command.type) {
      case "resize":
        this.resize(command.width, command.height, command.dpr);
        break;
      case "scroll":
        this.presenceTarget = command.presence;
        // Nearer pieces slide further, which gives the air some depth.
        for (const d of this.drifters) d.y -= command.dy * 0.14 * d.depth;
        break;
      case "pointer":
        this.stir(command.x, command.y, command.vx, command.vy);
        break;
      case "gust":
        this.gust += this.config.wind * 9 * command.strength;
        break;
      case "fireworks":
        for (const burst of command.bursts) {
          this.shells.push({ ...burst, age: -burst.delay, fromX: burst.x + random(-60, 60) });
        }
        break;
      case "running":
        if (command.value) this.start();
        else this.stop();
        break;
    }
  }

  destroy() {
    this.stop();
    this.drifters = [];
    this.shells = [];
    this.sparks = [];
  }

  private start() {
    if (this.frame) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private resize(width: number, height: number, dpr: number) {
    const scaleX = width / this.config.width;
    const scaleY = height / this.config.height;
    for (const d of this.drifters) {
      d.x *= scaleX;
      d.y *= scaleY;
    }
    Object.assign(this.config, { width, height, dpr });
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  private createDrifter(): Drifter {
    const { width, height, colors, shape, wind, fall } = this.config;
    const depth = random(0.35, 1);
    return {
      x: random(0, width),
      y: random(0, height),
      depth,
      vx: wind * depth,
      vy: fall * depth,
      size: (shape === "chaff" ? random(4, 7.5) : random(1.4, 3)) * depth,
      angle: random(0, TAU),
      spin: random(-0.9, 0.9),
      tumble: random(0.8, 2.2),
      phase: random(0, TAU),
      color: pick(colors),
    };
  }

  private stir(x: number, y: number, vx: number, vy: number) {
    for (const d of this.drifters) {
      const distance = Math.hypot(d.x - x, d.y - y);
      if (distance > POINTER_REACH) continue;
      const pull = (1 - distance / POINTER_REACH) * 0.22;
      d.vx += Math.max(-900, Math.min(900, vx)) * pull;
      d.vy += Math.max(-900, Math.min(900, vy)) * pull;
      d.spin += pull * 4 * Math.sign(vx || 1);
    }
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const elapsed = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    const dt = Math.min(elapsed, 0.05);
    this.time += dt;
    this.easeOff(elapsed);

    this.presence += (this.presenceTarget - this.presence) * Math.min(1, dt * 2);
    this.gust *= Math.exp(-1.5 * dt);

    const { ctx, config } = this;
    ctx.setTransform(config.dpr, 0, 0, config.dpr, 0, 0);
    ctx.clearRect(0, 0, config.width, config.height);
    this.drawDrifters(dt);
    this.drawShells(dt);
    this.drawSparks(dt);
    ctx.globalAlpha = 1;
  };

  /** Sheds a third of the pieces whenever a device can't hold a smooth frame rate. */
  private easeOff(elapsed: number) {
    if (elapsed > 0.25) return; // A paused tab, not a slow one.
    this.pace += (elapsed - this.pace) * 0.05;
    this.paceFrames += 1;
    if (this.paceFrames < 90) return;
    this.paceFrames = 0;
    if (this.pace > SLOW_FRAME && this.drifters.length > 6) {
      this.drifters.length = Math.ceil(this.drifters.length * 0.66);
    }
  }

  private drawDrifters(dt: number) {
    const { ctx, config, time } = this;
    const breeze =
      config.wind * (1 + 0.4 * Math.sin(time * 0.23) + 0.25 * Math.sin(time * 0.61 + 1.3));
    const follow = Math.min(1, dt * 1.8);
    const margin = 24;

    for (const d of this.drifters) {
      const lift = Math.sin(time * d.tumble * 0.7 + d.phase) * 9;
      d.vx += ((breeze + this.gust) * d.depth - d.vx) * follow;
      d.vy += (config.fall * d.depth + lift - Math.abs(this.gust) * 0.12 - d.vy) * follow;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.spin += (Math.sign(d.spin || 1) * 0.6 - d.spin) * dt;
      d.angle += d.spin * dt;

      if (d.x < -margin) d.x = config.width + margin;
      else if (d.x > config.width + margin) d.x = -margin;
      if (d.y > config.height + margin) d.y = -margin;
      else if (d.y < -margin) d.y = config.height + margin;

      ctx.fillStyle = d.color;
      if (config.shape === "chaff") this.drawChaff(d);
      else this.drawMote(d);
    }
  }

  private drawChaff(d: Drifter) {
    const { ctx, config } = this;
    // Turning edge-on narrows the husk, which reads as tumbling in 3D.
    const turn = Math.cos(this.time * d.tumble + d.phase);
    const cos = Math.cos(d.angle) * config.dpr;
    const sin = Math.sin(d.angle) * config.dpr;
    const flat = 0.18 + 0.82 * Math.abs(turn);
    ctx.setTransform(cos, sin, -sin * flat, cos * flat, d.x * config.dpr, d.y * config.dpr);
    ctx.globalAlpha = this.presence * (0.3 + 0.6 * d.depth) * (0.72 + 0.28 * turn);
    ctx.beginPath();
    ctx.moveTo(-d.size, 0);
    ctx.quadraticCurveTo(0, -d.size * 0.78, d.size, 0);
    ctx.quadraticCurveTo(0, d.size * 0.78, -d.size, 0);
    ctx.fill();
    ctx.setTransform(config.dpr, 0, 0, config.dpr, 0, 0);
  }

  private drawMote(d: Drifter) {
    const { ctx } = this;
    const glow = 0.62 + 0.38 * Math.sin(this.time * d.tumble + d.phase);
    ctx.globalAlpha = this.presence * d.depth * glow * 0.16;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size * 3.4, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = this.presence * d.depth * glow;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, TAU);
    ctx.fill();
  }

  private drawShells(dt: number) {
    const { ctx, config } = this;
    ctx.lineCap = "round";
    this.shells = this.shells.filter((shell) => {
      shell.age += dt;
      if (shell.age < 0) return true;
      const progress = shell.instant ? 1 : shell.age / RISE_SECONDS;
      if (progress >= 1) {
        this.burst(shell);
        return false;
      }
      const at = (p: number) => {
        const eased = 1 - Math.pow(1 - Math.max(0, p), 3);
        return {
          x: shell.fromX + (shell.x - shell.fromX) * eased,
          y: config.height + (shell.y - config.height) * eased,
        };
      };
      const head = at(progress);
      const tail = at(progress - 0.09);
      ctx.globalAlpha = 0.9 * (1 - progress * 0.5);
      ctx.strokeStyle = config.sparkColors[0];
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
      return true;
    });
  }

  /** Every firework opens as Nsoromma, the eight-pointed Adinkra star. */
  private burst({ x, y, size }: Burst) {
    const { sparkColors } = this.config;
    const tilt = random(-0.12, 0.12) - Math.PI / 2;
    const add = (angle: number, reach: number, color: string, width: number, life: number) =>
      this.sparks.push({
        x,
        y,
        dx: Math.cos(angle),
        dy: Math.sin(angle),
        speed: reach,
        age: 0,
        life,
        color,
        width,
      });

    const spokes = 96;
    for (let i = 0; i < spokes; i++) {
      const angle = (i / spokes) * TAU;
      const point = Math.pow((1 + Math.cos(angle * 8)) / 2, 2.2);
      const color = sparkColors[Math.round((angle / TAU) * 8) % sparkColors.length];
      add(angle + tilt, size * (0.4 + 0.6 * point), color, 1.6 + point, random(1.25, 1.7));
    }
    for (let i = 0; i < 20; i++) {
      add((i / 20) * TAU, size * 0.22, sparkColors[0], 1.8, 1.2);
    }
  }

  private drawSparks(dt: number) {
    const { ctx } = this;
    this.sparks = this.sparks.filter((spark) => {
      spark.age += dt;
      if (spark.age >= spark.life) return false;
      const at = (age: number) => {
        const reach = spark.speed * (1 - Math.exp(-3.4 * Math.max(0, age)));
        return {
          x: spark.x + spark.dx * reach,
          y: spark.y + spark.dy * reach + 26 * age * age,
        };
      };
      const head = at(spark.age);
      const tail = at(spark.age - 0.06);
      const fade = 1 - spark.age / spark.life;
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = spark.width * (0.4 + 0.6 * fade);
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x + 0.01, head.y);
      ctx.stroke();
      return true;
    });
  }
}
