import type { DrawingSettings, P5Capture, P5Instance, Point, TrackedHandPoint } from "../shared/types";

const VIDEO_WIDTH = 480;
const VIDEO_HEIGHT = 360;
const MAX_JUMP_DISTANCE = 180;
const INTERPOLATION_STEP = 10;
const HAND_COLORS: Record<TrackedHandPoint["id"], string> = {
  left: "#2563eb",
  right: "#ef4444"
};

export class DrawingSurface {
  private overlay: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private previousPoints = new Map<TrackedHandPoint["id"], Point>();
  private currentPoints = new Map<TrackedHandPoint["id"], Point>();

  constructor(
    private readonly p: P5Instance,
    mount: HTMLElement
  ) {
    this.overlay = document.createElement("canvas");
    this.overlay.className = "drawing-layer";
    this.overlay.setAttribute("aria-hidden", "true");

    const context = this.overlay.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D non disponibile");
    }

    this.context = context;
    mount.append(this.overlay);
  }

  setup(): void {
    this.p.pixelDensity(1);
    this.resize(this.p.width, this.p.height);
  }

  resize(width: number, height: number): void {
    this.p.resizeCanvas(width, height);
    const snapshot = document.createElement("canvas");
    snapshot.width = this.overlay.width;
    snapshot.height = this.overlay.height;
    snapshot.getContext("2d")?.drawImage(this.overlay, 0, 0);

    this.overlay.width = Math.max(1, Math.floor(width));
    this.overlay.height = Math.max(1, Math.floor(height));
    this.context.lineCap = "round";
    this.context.lineJoin = "round";

    if (snapshot.width > 0 && snapshot.height > 0) {
      this.context.drawImage(snapshot, 0, 0, this.overlay.width, this.overlay.height);
    }
  }

  clear(): void {
    this.context.clearRect(0, 0, this.overlay.width, this.overlay.height);
    this.previousPoints.clear();
    this.currentPoints.clear();
  }

  save(): void {
    const link = document.createElement("a");
    link.download = `manolab-${new Date().toISOString().slice(0, 10)}.png`;
    link.href = this.overlay.toDataURL("image/png");
    link.click();
  }

  update(points: TrackedHandPoint[], settings: DrawingSettings): void {
    if (points.length === 0) {
      this.previousPoints.clear();
      this.currentPoints.clear();
      return;
    }

    const activeIds = new Set(points.map((point) => point.id));
    for (const id of this.previousPoints.keys()) {
      if (!activeIds.has(id)) {
        this.previousPoints.delete(id);
        this.currentPoints.delete(id);
      }
    }

    for (const point of points) {
      const mappedPoint = this.mapHandPoint(point, settings.mirrored);
      this.currentPoints.set(point.id, mappedPoint);
      const previousPoint = this.previousPoints.get(point.id);

      if (!previousPoint) {
        this.drawDot(mappedPoint, settings, point.id);
        this.previousPoints.set(point.id, mappedPoint);
        continue;
      }

      const jump = this.p.dist(previousPoint.x, previousPoint.y, mappedPoint.x, mappedPoint.y);
      if (jump > MAX_JUMP_DISTANCE) {
        this.drawDot(mappedPoint, settings, point.id);
        this.previousPoints.set(point.id, mappedPoint);
        continue;
      }

      this.drawStroke(previousPoint, mappedPoint, settings, point.id);
      this.previousPoints.set(point.id, mappedPoint);
    }
  }

  render(video: P5Capture | null, settings: DrawingSettings, isReady: boolean): void {
    this.p.background("#f8f5ef");

    if (video) {
      this.p.push();
      this.p.translate(0, 0);
      if (settings.mirrored) {
        this.p.translate(this.p.width, 0);
        this.p.scale(-1, 1);
      }
      this.p.image(video, 0, 0, this.p.width, this.p.height);
      this.p.pop();
    }

    if (isReady) {
      this.renderPointers(settings);
    }
  }

  private drawStroke(
    from: Point,
    to: Point,
    settings: DrawingSettings,
    handId: TrackedHandPoint["id"]
  ): void {
    this.context.save();
    this.context.lineWidth = settings.mode === "erase" ? settings.size * 1.8 : settings.size;

    if (settings.mode === "erase") {
      this.context.globalCompositeOperation = "destination-out";
      this.context.strokeStyle = "rgba(0, 0, 0, 1)";
      this.context.beginPath();
      this.context.moveTo(from.x, from.y);
      this.context.lineTo(to.x, to.y);
      this.context.stroke();
      this.context.restore();
      return;
    }

    this.context.globalCompositeOperation = "source-over";
    this.context.strokeStyle = this.getStrokeColor(settings, handId);
    this.strokeInterpolatedPath(from, to);
    this.context.restore();
  }

  private strokeInterpolatedPath(from: Point, to: Point): void {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / INTERPOLATION_STEP));

    this.context.beginPath();
    this.context.moveTo(from.x, from.y);

    for (let index = 1; index <= steps; index += 1) {
      const t = index / steps;
      const previousT = (index - 1) / steps;
      const controlT = (previousT + t) / 2;
      const control = this.interpolate(from, to, controlT);
      const point = this.interpolate(from, to, t);
      this.context.quadraticCurveTo(control.x, control.y, point.x, point.y);
    }

    this.context.stroke();
  }

  private interpolate(from: Point, to: Point, amount: number): Point {
    return {
      x: from.x + (to.x - from.x) * amount,
      y: from.y + (to.y - from.y) * amount
    };
  }

  private drawDot(point: Point, settings: DrawingSettings, handId: TrackedHandPoint["id"]): void {
    if (settings.mode === "erase") {
      return;
    }

    this.context.save();
    this.context.fillStyle = this.getStrokeColor(settings, handId);
    this.context.beginPath();
    this.context.arc(point.x, point.y, settings.size / 2, 0, Math.PI * 2);
    this.context.fill();
    this.context.restore();
  }

  private renderPointers(settings: DrawingSettings): void {
    this.p.push();
    for (const [handId, point] of this.currentPoints) {
      this.p.noStroke();
      this.p.fill(settings.mode === "erase" ? "#f8f5ef" : this.getStrokeColor(settings, handId));
      this.p.circle(point.x, point.y, settings.mode === "erase" ? settings.size * 2 : settings.size + 10);
      this.p.noFill();
      this.p.stroke("#111827");
      this.p.strokeWeight(2);
      this.p.circle(point.x, point.y, settings.mode === "erase" ? settings.size * 2.4 : settings.size + 16);
    }
    this.p.pop();
  }

  private getStrokeColor(settings: DrawingSettings, handId: TrackedHandPoint["id"]): string {
    return settings.color === "#111827" ? HAND_COLORS[handId] : settings.color;
  }

  private mapHandPoint(point: TrackedHandPoint, mirrored: boolean): Point {
    const rawX = point.x <= 1 ? point.x * VIDEO_WIDTH : point.x;
    const rawY = point.y <= 1 ? point.y * VIDEO_HEIGHT : point.y;
    const x = mirrored ? VIDEO_WIDTH - rawX : rawX;
    const canvasX = (this.p.constrain(x, 0, VIDEO_WIDTH) / VIDEO_WIDTH) * this.overlay.width;
    const canvasY = (this.p.constrain(rawY, 0, VIDEO_HEIGHT) / VIDEO_HEIGHT) * this.overlay.height;

    return {
      x: canvasX,
      y: canvasY
    };
  }
}

export const VIDEO_SIZE = {
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT
};
