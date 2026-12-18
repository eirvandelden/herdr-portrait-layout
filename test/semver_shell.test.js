import assert from "node:assert/strict";
import { test } from "node:test";
import { Shell } from "../script/semver/shell.js";

const shell = new Shell();

test("call returns stdout", () => {
  assert.equal(shell.call(["node", "-e", "process.stdout.write('hi')"]), "hi");
});

test("call throws Failed with the command and output", () => {
  assert.throws(
    () => shell.call(["node", "-e", "console.error('nope'); process.exit(3)"]),
    (error) => error instanceof Shell.Failed && error.message.includes("node -e") && error.message.includes("nope"),
  );
});

test("call passes the given environment", () => {
  const env = { PATH: process.env.PATH, PROBE: "seen" };
  assert.equal(shell.call(["node", "-e", "process.stdout.write(process.env.PROBE)"], { env }), "seen");
});

test("call returns output over 1 MiB", () => {
  const output = shell.call(["node", "-e", "process.stdout.write('x'.repeat(2 * 1024 * 1024))"]);
  assert.equal(output.length, 2 * 1024 * 1024);
});
