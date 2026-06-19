import type { Ml5Hand, P5Capture, TrackedHandPoint, TrackerStatus } from "../shared/types";

type HandTrackerOptions = {
  onStatusChange: (status: TrackerStatus, detail?: string) => void;
  onPoints: (points: TrackedHandPoint[]) => void;
};

const INDEX_TIP_INDEX = 8;
const MIN_CONFIDENCE = 0.35;

export class HandTracker {
  private handPoseModel: ReturnType<NonNullable<typeof window.ml5>["handPose"]> | null = null;
  private lastStablePoints = new Map<TrackedHandPoint["id"], TrackedHandPoint>();

  constructor(private readonly options: HandTrackerOptions) {}

  async start(video: P5Capture): Promise<void> {
    try {
      this.options.onStatusChange("loading-model");
      await this.waitForMl5();
      const ml5 = window.ml5;
      if (!ml5) {
        throw new Error("ml5.js non disponibile");
      }

      this.handPoseModel = await this.createModel(ml5);
      this.handPoseModel.detectStart(video.elt, (hands) => this.handleHands(hands));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Errore sconosciuto";
      this.options.onStatusChange("error", message);
      this.options.onPoints([]);
    }
  }

  stop(): void {
    this.handPoseModel?.detectStop?.();
  }

  private createModel(ml5: NonNullable<typeof window.ml5>): Promise<ReturnType<typeof ml5.handPose>> {
    return new Promise((resolve) => {
      const model = ml5.handPose({ flipped: false, maxHands: 2 }, () => {
        this.options.onStatusChange("ready");
        resolve(model);
      });
    });
  }

  private handleHands(hands: Ml5Hand[]): void {
    const points = hands
      .map((hand) => this.extractIndexTip(hand))
      .filter((point): point is Omit<TrackedHandPoint, "id"> => Boolean(point))
      .sort((a, b) => a.x - b.x)
      .slice(0, 2)
      .map((point, index) => this.smoothPoint({ ...point, id: index === 0 ? "left" : "right" }));

    if (points.length === 0) {
      this.lastStablePoints.clear();
      this.options.onStatusChange("lost");
      this.options.onPoints([]);
      return;
    }

    this.options.onStatusChange("ready");
    this.options.onPoints(points);
  }

  private extractIndexTip(hand: Ml5Hand | undefined): Omit<TrackedHandPoint, "id"> | null {
    if (!hand) {
      return null;
    }

    const keypoint = hand.index_finger_tip ?? hand.keypoints?.[INDEX_TIP_INDEX];
    const confidence = keypoint?.confidence ?? hand.confidence ?? 1;

    if (!keypoint || confidence < MIN_CONFIDENCE) {
      return null;
    }

    return {
      x: keypoint.x,
      y: keypoint.y,
      confidence
    };
  }

  private smoothPoint(point: TrackedHandPoint): TrackedHandPoint {
    const lastPoint = this.lastStablePoints.get(point.id);
    if (!lastPoint) {
      this.lastStablePoints.set(point.id, point);
      return point;
    }

    const smoothness = 0.55;
    const nextPoint = {
      id: point.id,
      x: lastPoint.x + (point.x - lastPoint.x) * smoothness,
      y: lastPoint.y + (point.y - lastPoint.y) * smoothness,
      confidence: point.confidence
    };

    this.lastStablePoints.set(point.id, nextPoint);
    return nextPoint;
  }

  private waitForMl5(): Promise<void> {
    return new Promise((resolve, reject) => {
      const startedAt = performance.now();
      const check = () => {
        if (window.ml5?.handPose) {
          resolve();
          return;
        }

        if (performance.now() - startedAt > 8000) {
          reject(new Error("ml5.js non disponibile"));
          return;
        }

        window.setTimeout(check, 100);
      };

      check();
    });
  }
}
