// A fake gpui element for the render test: every method returns the element, `when` and `hover` run their callback,
// the handlers a mod registers are kept by element id so a test can fire them, and every chained call is recorded
// with its arguments in `state.calls` (sizes such as `h(34)`, `w_full`, `overflow_y_scrollbar`, `track_scroll`).
export function element() {
  const state = { id: null, handlers: {}, children: [], calls: [] };
  const proxy = new Proxy(function chain() {}, {
    get(_target, name) {
      if (name === "state") return state;
      return (...args) => {
        state.calls.push([name, args]);
        if (name === "id") state.id = args[0];
        else if (name === "when") { if (args[0]) args[1](proxy); } else if (name === "hover") args[0](proxy);
        else if (name === "child") state.children.push(args[0]);
        else if (name === "children") state.children.push(...args[0]);
        else if (name.startsWith("on_")) state.handlers[name === "on_mouse_down" || name === "on_mouse_up" ? `${name}:${args[0]}` : name] = args[args.length - 1];
        return proxy;
      };
    },
  });
  if (globalThis.fakeHerdr) globalThis.fakeHerdr.made.push(proxy);
  return proxy;
}

/** @type {(name: string) => (...args: unknown[]) => unknown} */
export function host(name, module) {
  return (...args) => {
    const fake = globalThis.fakeHerdr?.[name];
    if (!fake) throw new Error(`host module ${module}.${name} called in a node test`);
    return fake(...args);
  };
}
