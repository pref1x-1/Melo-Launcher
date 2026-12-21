# Melo Launcher for Windows

Build on Windows x64 with Node.js 24, Yarn Classic 1.22.22, Rust stable using the MSVC target, Visual Studio Build Tools 2022 with the C++ workload and Windows SDK, and Git. Use the supplied lockfile. The build uses the existing native and Legendary preparation scripts. Electron's standard runtime licensing files and the repository's MIT license must accompany distribution.

Set the upstream API and authentication values documented by Hydra in the environment or in the ignored local .env file. For public service integrations use their authorized endpoints and credentials. Leave MAIN_VITE_LAUNCHER_SUBDOMAIN unset. Melo loads its installed renderer bundle.

Run from a clean source checkout:

```powershell
yarn install --frozen-lockfile
yarn typecheck
yarn test
yarn build:win
```

Expected installer and portable names are Melo-Setup.exe and Melo-Portable.exe. The installer registers a Windows uninstaller, asks for the install path and keeps app data on uninstall. The installer and portable executable are unsigned without valid Authenticode credentials. A public release needs its own authorized feed, an Authenticode publisher, and a successfully verified upgrade. Lab builds must not be published.

For isolated functional testing, start Melo.exe with --melo-profile followed by an absolute path using the equals form. It bypasses registration of the upstream deep-link scheme. The normal Windows launch uses the existing Hydra database profile to preserve records, searches, settings, and integration state. Do not run both products against the same profile concurrently. A portable executable uses the same profile unless an isolated profile is explicitly selected.

To exercise an unpacked package in a clean profile, run:

```powershell
node scripts/melo-smoke.mjs dist/win-unpacked/Melo.exe dist/melo-smoke.json
```

The smoke script opens a local Chromium debugging pipe to that isolated process, checks initial UI, sandboxing, settings, and Hebrew layout, and captures screenshots. Its single startup sample is a sanity check. For acceptance, use 20 launches of each type, normalize idle CPU over 60 seconds, measure peak process-tree private working set alongside working set and commit, test the requested scenarios with empty and populated libraries, and conduct the requested 30-minute test. Keep project binaries and helper processes in the measurement.

[Hydra build reference](https://hydralauncher.gg/docs/building-from-source)
