export type P5Color = unknown;

export type P5Graphics = {
  background(color: string | number): void;
  stroke(color: string | number): void;
  strokeWeight(weight: number): void;
  strokeCap(cap: string): void;
  line(x1: number, y1: number, x2: number, y2: number): void;
  image(source: P5Graphics | P5Capture, x: number, y: number, width?: number, height?: number): void;
  push(): void;
  pop(): void;
  translate(x: number, y: number): void;
  scale(x: number, y?: number): void;
  noFill(): void;
  fill(color: string | number): void;
  noStroke(): void;
  circle(x: number, y: number, diameter: number): void;
  rect(x: number, y: number, width: number, height: number, radius?: number): void;
  textAlign(horizontal: string, vertical?: string): void;
  textSize(size: number): void;
  text(text: string, x: number, y: number): void;
  drawingContext: CanvasRenderingContext2D;
};

export type P5Capture = {
  width: number;
  height: number;
  size(width: number, height: number): void;
  hide(): void;
  elt: HTMLVideoElement;
};

export type P5Canvas = {
  parent(element: HTMLElement): void;
};

export type P5Instance = P5Graphics & {
  width: number;
  height: number;
  windowWidth: number;
  windowHeight: number;
  VIDEO: string;
  ROUND: string;
  CENTER: string;
  createCanvas(width: number, height: number): P5Canvas;
  resizeCanvas(width: number, height: number): void;
  createCapture(type: string, callback?: () => void): P5Capture;
  createVector(x: number, y: number): { x: number; y: number };
  dist(x1: number, y1: number, x2: number, y2: number): number;
  constrain(value: number, min: number, max: number): number;
  pixelDensity(value: number): void;
  frameRate(fps: number): void;
  saveCanvas(graphics: P5Graphics, filename: string, extension: string): void;
  setup?: () => void;
  draw?: () => void;
  windowResized?: () => void;
};

export type P5Sketch = (p: P5Instance) => void;

export type P5Constructor = new (sketch: P5Sketch) => P5Instance;

declare global {
  interface Window {
    p5: P5Constructor;
    ml5?: {
      handPose(options?: Record<string, unknown>, modelReady?: () => void): {
        detectStart(video: HTMLVideoElement, callback: (results: Ml5Hand[]) => void): void;
        detectStop?: () => void;
      };
    };
  }
}

export type Ml5Hand = {
  confidence?: number;
  keypoints?: Array<{
    x: number;
    y: number;
    confidence?: number;
    name?: string;
  }>;
  index_finger_tip?: {
    x: number;
    y: number;
    confidence?: number;
  };
};
