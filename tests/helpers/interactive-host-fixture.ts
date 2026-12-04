/**
 * @fileoverview Synthetic terminal host for exercising real PTY startup and slash-command input.
 */
const {prompts, showSummary} = JSON.parse(process.argv[2]!) as {
  prompts: string[];
  showSummary: boolean;
};
let promptIndex = 0;
let command = "";

process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.on("data", (chunk: Buffer) => {
  const input = chunk.toString("utf8");
  if (promptIndex < prompts.length) {
    if (input !== "\r") {
      process.stderr.write("Command input arrived before all startup confirmations.\n");
      process.exit(1);
    }
    const previousPrompt = prompts[promptIndex++];
    if (promptIndex < prompts.length) {
      // A redraw can repeat a prompt already accepted; it must not authorize the next step.
      process.stdout.write(`${previousPrompt}\n`);
      process.stdout.write(`${prompts[promptIndex]}\n`);
    } else {
      process.stdout.write("commands ready\n");
    }
    return;
  }

  command += input;
  if (command === "/codex-limits") {
    process.stdout.write("Check Codex limits, resets, and credits\n");
  } else if (command === "/codex-limits\r") {
    if (showSummary) {
      process.stdout.write("Live usage requires Codex authentication\n");
    } else {
      process.exit(0);
    }
  }
});

// Neither an old summary nor readiness wording inside a prompt proves command dispatch.
process.stdout.write("Live usage requires Codex authentication\ncommands\n");
if (prompts.length > 0) {
  process.stdout.write(`${prompts[0]}\n`);
}
