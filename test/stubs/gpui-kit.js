// Stub of the gpui-kit host module: every function throws, because no test renders a clone.
const host = (name) => () => {
  throw new Error(`host module gpui-kit.${name} called in a node test`);
};

export class View {}
export const div = host("div");
export const svg = host("svg");
export const image = host("image");
