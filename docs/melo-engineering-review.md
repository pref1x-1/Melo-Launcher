# Melo engineering review

The supplied source snapshot identifies itself as Hydra 4.4.2 and carries the MIT license and Los Broxas copyright. Melo is an independent derivative. Retain the upstream license, the Electron Chromium notices, and bundled component licenses. Review Legendary, the UnRAR restrictions, the libtorrent bridge, the 7-Zip components and fonts before public distribution. Service access, credentials and branding have separate ownership from the source license.

## Architecture and compatibility

Electron 41 runs a React 18 and Redux desktop renderer, a Big Picture route tree, and detached windows. The preload defines the renderer IPC surface. Main owns ClassicLevel, file operations, downloads, local playtime, network integrations, OS notifications and the tray. Rust N-API adds process tracking, extraction, torrent and platform functions. Windows packaging uses electron-builder, NSIS and platform helper binaries. The source snapshot contains no Git revision.

Keep the product installation identifier separate from Hydra while retaining its established application-data directory, database keys, authentication deep-link scheme and app protocols. The shared user profile means the applications should never run concurrently against it. Use distinct temporary profiles for testing. Default English is the fallback for Hebrew strings that have not yet been translated.

## Threat model

| Boundary | Threat | Control and residual risk |
| --- | --- | --- |
| Electron and IPC | Untrusted navigation, subframes, remote scripts or unexpected inputs reach privileged methods | Isolate renderers, use a sandbox-compatible preload, validate frame and document identity at registered handlers, deny external protocol launches and constrain inputs. Review remaining direct handlers and the broad application preload before release. |
| Local data and credentials | A local process or renderer reads service credentials | Keep private database keys out of generic renderer access. Review existing integrations that intentionally display their own credentials and the remaining legacy at-rest formats. OS credential storage is a capability check, not evidence every credential is protected. |
| Downloads and artwork | Untrusted files, archives, external URLs, or paths cross into privileged filesystem or execution operations | Retain user-driven workflows. Audit archive entries, symlinks and junctions, save and extraction roots, and explicit launches separately. A hash without trusted provenance provides integrity only. |
| Updates and installation | Upstream or untrusted update replaces the fork | Melo needs its own HTTPS feed and Windows signing publisher. Until provisioned, automatic installation is unavailable. Preserve Electron ASAR integrity fuses. Measure and test installed updates before release. |
| Network and privacy | Credentials or private files are exposed through logs, third-party windows, or overbroad CSP | Keep TLS validation, avoid logging rejected addresses, deny unneeded permissions in isolated sessions, and audit third-party hosted assets and log scopes. |
| Dependencies | Locked npm and native components contain vulnerable or unsupported versions | The initial Yarn production scan returned 8 low, 18 moderate, 48 high and zero critical advisory occurrences across 452 dependencies. The full graph returned 42 low, 144 moderate, 373 high and 14 critical occurrences across 1,397 dependencies. Occurrences are not unique advisories. Resolve and retest affected runtime and build-time paths before release. |

References: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security), [NSIS configuration](https://www.electron.build/docs/nsis/), [Hydra build configuration](https://hydralauncher.gg/docs/building-from-source).
