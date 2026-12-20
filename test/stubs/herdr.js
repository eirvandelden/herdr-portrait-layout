// Stub of the herdr host module: every export throws unless a render test installed globalThis.fakeHerdr.
import { host } from "./chain.js";

const call = (name) => host(name, `herdr.${name}`);

export const spaces = call("spaces");
export const machines = call("machines");
export const agents = call("agents");
export const panes = call("panes");
export const run = call("run");
export const exec = call("exec");
export const theme = call("theme");
export const shared = call("shared");
export const setShared = call("setShared");
export const openOverlay = call("openOverlay");
export const setAgentOrder = call("setAgentOrder");
export const settings = call("settings");
export const home = call("home");
export const terminals = call("terminals");
export const appHome = call("appHome");
export const props = call("props");
export const layout = call("layout");
