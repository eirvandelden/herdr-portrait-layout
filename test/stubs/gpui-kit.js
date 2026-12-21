// Stub of the gpui-kit host module: it throws unless a render test installed globalThis.fakeHerdr.
import { host } from "./chain.js";

export class View {}
export const div = host("element", "gpui-kit.div");
export const svg = host("element", "gpui-kit.svg");
export const image = host("element", "gpui-kit.image");
