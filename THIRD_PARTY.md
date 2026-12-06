# Third-party software

No third-party images, audio, fonts, 3D models or brand assets are used. Art is inline SVG and procedural Three.js geometry; sound is synthesised with the Web Audio API; fonts are the system stack. The app makes no calls to external APIs or services.

Licences below were read from the installed packages' own `package.json` (direct dependencies only). Exact resolved versions including transitive packages: `package-lock.json`.

## Runtime (shipped in the app)
| Package | Version | Licence | Use |
|---|---|---|---|
| devvit | 0.15.4 | BSD-3-Clause | Reddit Developer Platform CLI |
| @devvit/web | 0.15.4 | BSD-3-Clause | Devvit Web client and server SDK |
| @devvit/start | 0.15.4 | BSD-3-Clause | Devvit build plugin for Vite |
| hono | 4.13.17 | MIT | Server routing |
| @hono/node-server | 2.1.6 | MIT | Node adapter for Hono |
| react | 19.3.1 | MIT | UI |
| react-dom | 19.3.1 | MIT | UI |
| three | 0.187.0 | MIT | 3D corridor view (lazy-loaded) |

## Build, test and lint (not shipped)
| Package | Version | Licence |
|---|---|---|
| vite | 8.3.7 | MIT |
| @vitejs/plugin-react | 6.3.0 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| vitest | 4.1.0 | MIT |
| eslint | 10.14.0 | MIT |
| @eslint/js | 10.0.1 | MIT |
| typescript-eslint | 8.72.2 | MIT |
| eslint-plugin-react-hooks | 7.1.1 | MIT |
| eslint-plugin-react-refresh | 0.5.7 | MIT |
| globals | 17.14.0 | MIT |
| prettier | 3.9.10 | MIT |
| @types/node, @types/react, @types/react-dom, @types/three | 24.19.2 / 19.3.0 / 19.3.0 / 0.187.0 | MIT |

Documentation tooling used on the developer machine only (not in this repository's dependencies): Mermaid CLI (MIT) for diagrams, Playwright (Apache-2.0) for screenshots.

Original code in this repository is licensed under AGPL-3.0-only ([LICENSE](LICENSE)).
