// Stub of the herdr host module: every export throws, because no test renders a mod.
const host = (name) => () => {
  throw new Error(`host module herdr.${name} called in a node test`);
};

export const spaces = host("spaces");
export const machines = host("machines");
export const agents = host("agents");
export const panes = host("panes");
export const run = host("run");
export const theme = host("theme");
export const shared = host("shared");
export const setShared = host("setShared");
export const openOverlay = host("openOverlay");
export const setAgentOrder = host("setAgentOrder");
export const settings = host("settings");
export const home = host("home");
export const terminals = host("terminals");
export const appHome = host("appHome");
export const props = host("props");
export const layout = host("layout");
