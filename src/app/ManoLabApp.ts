import { DrawingSurface, VIDEO_SIZE } from "../drawing/DrawingSurface";
import { HandTracker } from "../tracking/HandTracker";
import type { DrawingSettings, P5Capture, P5Instance, TrackedHandPoint, TrackerStatus } from "../shared/types";

const COLORS = ["#111827", "#ef4444", "#f59e0b", "#10b981", "#2563eb", "#7c3aed"];

const PROMPTS = [
  {
    title: "Segno e ritmo",
    text: "Disegna una linea che cambia ritmo: lenta, veloce, poi di nuovo lenta."
  },
  {
    title: "Mappa immaginaria",
    text: "Crea una mappa fatta solo di sentieri, isole e punti di incontro."
  },
  {
    title: "Forma sonora",
    text: "Immagina un suono e trasformalo in una forma visibile."
  }
];

export class ManoLabApp {
  private drawingSurface: DrawingSurface | null = null;
  private tracker: HandTracker | null = null;
  private video: P5Capture | null = null;
  private latestPoints: TrackedHandPoint[] = [];
  private hasFingerPoint = false;
  private status: TrackerStatus = "booting";
  private renderedStatusLabel = "";
  private settings: DrawingSettings = {
    color: COLORS[0],
    size: 8,
    mode: "draw",
    mirrored: true
  };

  private readonly statusElement = document.querySelector<HTMLDivElement>("#trackingStatus");
  private readonly colorSwatches = document.querySelector<HTMLDivElement>("#colorSwatches");
  private readonly brushSize = document.querySelector<HTMLInputElement>("#brushSize");
  private readonly brushSizeValue = document.querySelector<HTMLOutputElement>("#brushSizeValue");
  private readonly drawMode = document.querySelector<HTMLButtonElement>("#drawMode");
  private readonly eraseMode = document.querySelector<HTMLButtonElement>("#eraseMode");
  private readonly mirrorToggle = document.querySelector<HTMLInputElement>("#mirrorToggle");
  private readonly promptSelect = document.querySelector<HTMLSelectElement>("#promptSelect");
  private readonly promptText = document.querySelector<HTMLParagraphElement>("#promptText");
  private readonly clearCanvas = document.querySelector<HTMLButtonElement>("#clearCanvas");
  private readonly saveCanvas = document.querySelector<HTMLButtonElement>("#saveCanvas");
  private readonly mount = document.querySelector<HTMLDivElement>("#canvasMount");

  constructor(private readonly p: P5Instance) {}

  setup(): void {
    if (!this.mount) {
      throw new Error("Canvas mount mancante");
    }

    const canvas = this.p.createCanvas(this.mount.clientWidth, this.calculateCanvasHeight());
    canvas.parent(this.mount);
    this.p.frameRate(30);

    this.drawingSurface = new DrawingSurface(this.p, this.mount);
    this.drawingSurface.setup();
    this.bindControls();
    this.startCamera();
  }

  draw(): void {
    const isReady = this.status === "ready";
    this.drawingSurface?.render(this.video, this.settings, isReady);
  }

  resize(): void {
    this.drawingSurface?.resize(this.mount?.clientWidth ?? 960, this.calculateCanvasHeight());
  }

  private bindControls(): void {
    this.renderSwatches();
    this.renderPrompts();

    this.brushSize?.addEventListener("input", () => {
      this.settings.size = Number(this.brushSize?.value ?? 8);
      if (this.brushSizeValue) {
        this.brushSizeValue.value = String(this.settings.size);
      }
    });

    this.drawMode?.addEventListener("click", () => this.setMode("draw"));
    this.eraseMode?.addEventListener("click", () => this.setMode("erase"));
    this.mirrorToggle?.addEventListener("change", () => {
      this.settings.mirrored = Boolean(this.mirrorToggle?.checked);
      this.latestPoints = [];
      this.hasFingerPoint = false;
    });

    this.clearCanvas?.addEventListener("click", () => this.drawingSurface?.clear());
    this.saveCanvas?.addEventListener("click", () => this.drawingSurface?.save());
  }

  private startCamera(): void {
    this.setStatus("requesting-camera");

    this.video = this.p.createCapture(this.p.VIDEO, () => {
      if (!this.video) {
        return;
      }

      this.video.size(VIDEO_SIZE.width, VIDEO_SIZE.height);
      this.video.hide();
      this.tracker = new HandTracker({
        onStatusChange: (status, detail) => this.setStatus(status, detail),
        onPoints: (points) => {
          this.latestPoints = points;
          this.hasFingerPoint = points.length > 0;
          this.drawingSurface?.update(points, this.settings);
          this.refreshStatusLabel();
        }
      });
      void this.tracker.start(this.video);
    });
  }

  private setMode(mode: DrawingSettings["mode"]): void {
    this.settings.mode = mode;
    this.drawMode?.classList.toggle("active", mode === "draw");
    this.eraseMode?.classList.toggle("active", mode === "erase");
    this.latestPoints = [];
    this.hasFingerPoint = false;
  }

  private setStatus(status: TrackerStatus, detail?: string): void {
    this.status = status;

    const labels: Record<TrackerStatus, string> = {
      booting: "Inizializzazione",
      "requesting-camera": "Attendo webcam",
      "loading-model": "Carico ml5",
      ready: "Mano rilevata",
      lost: "Mostra la mano",
      error: detail ?? "Errore webcam"
    };

    this.refreshStatusLabel(labels[status]);
  }

  private refreshStatusLabel(fallback?: string): void {
    if (!this.statusElement) {
      return;
    }

    const label =
      this.status === "ready" && this.hasFingerPoint
        ? `${this.latestPoints.length} ${this.latestPoints.length === 1 ? "mano agganciata" : "mani agganciate"}`
        : fallback;
    const nextLabel = label ?? this.statusElement.textContent;
    if (nextLabel !== this.renderedStatusLabel) {
      this.statusElement.textContent = nextLabel;
      this.renderedStatusLabel = nextLabel;
    }
    this.statusElement.dataset.status = this.status;
  }

  private renderSwatches(): void {
    if (!this.colorSwatches) {
      return;
    }

    this.colorSwatches.replaceChildren(
      ...COLORS.map((color) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = color === this.settings.color ? "swatch active" : "swatch";
        button.style.setProperty("--swatch-color", color);
        button.setAttribute("aria-label", `Colore ${color}`);
        button.addEventListener("click", () => {
          this.settings.color = color;
          this.renderSwatches();
          this.setMode("draw");
        });
        return button;
      })
    );
  }

  private renderPrompts(): void {
    if (!this.promptSelect || !this.promptText) {
      return;
    }

    this.promptSelect.replaceChildren(
      ...PROMPTS.map((prompt, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = prompt.title;
        return option;
      })
    );

    const updatePrompt = () => {
      const selectedPrompt = PROMPTS[Number(this.promptSelect?.value ?? 0)];
      if (this.promptText && selectedPrompt) {
        this.promptText.textContent = selectedPrompt.text;
      }
    };

    this.promptSelect.addEventListener("change", updatePrompt);
    updatePrompt();
  }

  private calculateCanvasHeight(): number {
    const width = this.mount?.clientWidth ?? 960;
    return Math.round(width * (VIDEO_SIZE.height / VIDEO_SIZE.width));
  }
}
