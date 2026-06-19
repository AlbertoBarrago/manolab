import { ManoLabApp } from "./app/ManoLabApp";
import "./styles/styles.css";

const start = () => {
  const sketch = (p: import("./shared/types").P5Instance) => {
    let app: ManoLabApp;

    p.setup = () => {
      app = new ManoLabApp(p);
      app.setup();
    };

    p.draw = () => {
      app.draw();
    };

    p.windowResized = () => {
      app.resize();
    };
  };

  new window.p5(sketch);
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
