// Stub of the gpui-base host module: it throws unless a render test installed globalThis.fakeHerdr.
import { element, host } from "./chain.js";

export const h_flex = host("element", "gpui-base.h_flex");
export const v_flex = host("element", "gpui-base.v_flex");
export { element };

// A fake scroll handle: it records `scroll_to_item` and `release`, and answers the offset, viewport and content
// size a test sets (script px, as the real one does).
export const ScrollHandle = {
  new() {
    const handle = {
      y: 0,
      viewport: { width: 0, height: 0 },
      content: { width: 0, height: 0 },
      requests: [],
      released: false,
      offset: () => ({ x: 0, y: handle.y }),
      viewport_size: () => handle.viewport,
      content_size: () => handle.content,
      scroll_to_item: (index) => { handle.requests.push(index); },
      release: () => { handle.released = true; return true; },
    };
    globalThis.fakeHerdr?.scrolls?.push(handle);
    return handle;
  },
};
