process.env.OPENLEARN_LOCAL_DEMO = "1";
process.env.OPENLEARN_ORIGIN = "http://127.0.0.1:3102";
process.argv = [
  process.execPath,
  "next",
  "start",
  "--hostname",
  "127.0.0.1",
  "--port",
  "3102",
];
await import("next/dist/bin/next");
