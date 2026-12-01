/** Read-only viewer for retained recording facts; preference writes are in memory. */
import { serveRecording } from "./recording_browser_fixture.mjs";
const recording = process.argv[2];
if (!recording) throw new Error("Pass a saved recording JSON path");
const fixture = await serveRecording(recording, { port: Number(process.argv[3] || 0) });
console.log(JSON.stringify({ url: fixture.url, recording: fixture.recording.id }));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await fixture.close();
    process.exit(0);
  });
