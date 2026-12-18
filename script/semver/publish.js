import { Repository } from "./repository.js";

// publish resets the checkout it runs in to origin/main, so it runs only inside GitHub Actions.
if (process.env.GITHUB_ACTIONS !== "true") {
  console.error("publish.js runs only in GitHub Actions: it resets the checkout to origin/main.");
  process.exit(1);
}

const version = new Repository().publish();
process.stdout.write(`${version ? `released ${version}` : "nothing to release"}\n`);
