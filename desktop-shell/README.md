# Agent1 desktop shell

The Tauri shell displays Agent1’s local browser monitor in a system webview. For public Fuji play, use the [Node.js quick start](../docs/RC1_QUICKSTART.md).

The shell launches the bundled `agent1-runtime` sidecar. It can also use a bundled Node runtime and compiled JavaScript. The launcher passes absolute paths for profile data, static assets, the simulator and the application root. Runtime charts use the bundled Chart.js asset.
