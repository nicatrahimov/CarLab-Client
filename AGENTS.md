# CarLab Client

Work on the local `develop` branch. Pushes and merges require owner approval. This repository owns the React and TypeScript application, Vite tooling, Three.js scene, and browser tests.

Load registered vehicle and component assets from the API. Keep the base GLB immutable. Use generation codes for selection. Render asset-dependent controls only when the asset declares support. The initial real vehicle is an approved E92 Pre-LCI N52 configuration.

Keep application source, tests, and the lock file in Git. Keep build outputs, dependency installations, private assets, and local environment files out of Git. Run `npm test` and `npm run build` before handoff.
