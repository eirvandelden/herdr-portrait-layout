import { PullRequest } from "./pull_request.js";

const [base, head] = process.argv.slice(2);
if (!base || !head) {
  console.error("usage: node script/semver/fragments.js <base> <head>");
  process.exit(2);
}

const verdict = new PullRequest({ base, head }).verdict();
process.stdout.write(`${verdict.lines.join("\n")}\n`);
process.exit(verdict.passed ? 0 : 1);
