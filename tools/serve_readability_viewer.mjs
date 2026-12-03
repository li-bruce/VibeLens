/** Serve an immutable recording with either frozen or current viewer assets. */
import { serveRecording } from "./recording_browser_fixture.mjs";
import { readFile } from "node:fs/promises";

const recording = process.argv[2];
if (!recording) throw new Error("Expected a recording path");
const preferences = process.argv[4] ? JSON.parse(await readFile(process.argv[4], "utf8")) : null;
const fixture = await serveRecording(recording, {
  assetsPath: process.argv[3] || null,
  preferences,
});
console.log(JSON.stringify({ url: fixture.url, recording: fixture.recording.id }));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await fixture.close();
    process.exit(0);
  });
}
