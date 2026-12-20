// Stub of the gpui-base host module: every function throws, because no test renders a clone.
const host = (name) => () => {
  throw new Error(`host module gpui-base.${name} called in a node test`);
};

export const h_flex = host("h_flex");
export const v_flex = host("v_flex");
