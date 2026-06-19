export type ToolMode = "draw" | "erase";

export type Point = {
  x: number;
  y: number;
};

export type TrackedHandPoint = Point & {
  id: "left" | "right";
  confidence: number;
};

export type HandPoint = TrackedHandPoint;

export type TrackerStatus = "booting" | "requesting-camera" | "loading-model" | "ready" | "lost" | "error";

export type DrawingSettings = {
  color: string;
  size: number;
  mode: ToolMode;
  mirrored: boolean;
};

export type P5Instance = import("./vendor").P5Instance;
export type P5Capture = import("./vendor").P5Capture;
export type Ml5Hand = import("./vendor").Ml5Hand;
