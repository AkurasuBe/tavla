import { engine, hits } from "./engine";
self.onmessage = ({ data: { p, s, r, bot } }) =>
  self.postMessage(
    bot === undefined ? hits(p, s) : engine.decision(p, s, r, bot),
  );
