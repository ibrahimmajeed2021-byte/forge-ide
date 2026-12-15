# Forge IDE roadmap

Forge IDE aims to be an accessibility-first editor that is dependable enough for university assignments and comfortable to use throughout the day. Apple Silicon M3 with 16 GB RAM is the initial reference hardware.

## Current status

**v0.1.5 Branding & Identity** was merged into `forge-main` at `8d615540e3e57366c75596fe9e1dc9ca24bfc58e`. The upstream API version remains 1.149.1 for extension compatibility. See the [branding report](V0.1.5.md).

**v0.1.6 Application Data Isolation** was merged into `forge-main` at `4c9b2c02cc08a7ae2ff7e8a582e019db9c47abda`. Development, packaged and disposable desktop profiles have independent defaults. See the [storage layout](DEVELOPMENT.md#desktop-profile-storage) and [isolation report](V0.1.6.md).

**v0.1.7 Standalone macOS Application** completed Foundation and was merged into `forge-main` at `79a5c943a6a8b0fc214301de40e2a9a0e5ef0ec4`. It produces a self-contained, locally signed Forge IDE app for Apple Silicon. Developer ID distribution, notarisation and signed upgrades remain future work. See the [packaging report](V0.1.7.md).

**v0.2.1 Open VSX Extension Marketplace** uses Open VSX for extension discovery through the Code - OSS gallery and retains the 1.149.1 extension API. See the [marketplace report](V0.2.1.md).

**v0.2.2 Extension Lifecycle Management** requires registry signatures for Open VSX installs, updates and reinstalls. A rejected shared dependency leaves all affected extensions at their previous versions. See the [implementation report](V0.2.2.md) for the native regression results and the eight manual desktop checks.

**v0.2.3 Git and GitHub Validation** passed all 12 manual acceptance checks without modifying the existing Git implementation. See [validation report](V0.2.3.md).

**v0.4.1 Central Design System and Theme Architecture** is approved for review. The three Forge interface styles, Automatic syntax, gradients, existing editor themes, restart persistence, appearance restoration, and Git, terminal, and editing workflows passed all nine user-reported manual checks. The implementation recorded 156 passing automated tests. See the [implementation report](V0.4.1.md#validation).

**v0.4.2 Original Window and Toolbar** brings Forge's branded macOS title bar, workspace search, and appearance shortcut together in a single toolbar. The implementation recorded 226 passing automated tests and eight platform-specific skips. See the [validation and manual acceptance record](V0.4.2.md#validation-and-manual-acceptance).

## Milestones

| Version | Milestone | Scope |
| --- | --- | --- |
| v0.2.3 | Git and GitHub validation | Exercise the built-in Git and GitHub integration in Forge. Verify local repository workflows, GitHub sign-in, and remote operations through the existing extensions and authentication paths. |
| v0.3 | Performance baseline | Record repeatable startup, memory, CPU, GPU, battery, and thermal measurements on the reference hardware. |
| v0.4 | Modern macOS-inspired interface | Refine the interface using native macOS design conventions and establish a central theme architecture for workbench and editor colours. Preserve familiar editor workflows and keyboard access. |
| v0.4.1 | Central Design System and Theme Architecture | Introduce Forge Glass, Minimal, and OLED for selected workbench surfaces, a versioned theme configuration, and Automatic, Preset, and Custom syntax modes. Manual acceptance passed and the implementation is ready for review. |
| v0.4.2 | Original Window and Toolbar | Introduce the branded macOS toolbar, centered workspace search, and Forge Appearance shortcut. Derive accent and Automatic syntax colours from solid or gradient backgrounds. |
| v0.4.3 | Workspace and Navigation Redesign | Integrate the Activity Bar into the workspace sidebar, add accessible view overflow and quick settings access, and start fresh layouts with the inherited chat sidebar hidden. |
| v0.4.5 | Forge Settings Centre | Build a dedicated, searchable settings interface with clearly organised categories, visual controls, and plain-English descriptions. Provide direct access to the original advanced Settings editor and User Settings JSON. |
| v0.5 | Integrated Theme and Syntax Studio | Provide solid colours, multi-stop gradients, and photographic themes with live previews. Offer 30 background presets and 30 syntax presets, with automatic matching, per-token locking, and contrast-checked overrides. |
| Forge Next | Original macOS workspace | Deliver a unified toolbar, labelled workspace navigation, project browser, document controls, development console, and grouped status. The structural workbench redesign is in development and awaits visual acceptance. See the [implementation report](FORGE-NEXT.md). |
| v0.6 | Accessibility and typography | Provide independent typography controls for the editor and interface areas. Validate keyboard navigation, VoiceOver, contrast, and layout at larger text sizes. |
| v0.7 | Performance optimisation | Optimise workloads against the v0.3 baseline and report measured changes. |
| v0.8 | Final regression testing and stability | Validate editing, Git and GitHub, language tooling, extensions, themes, accessibility, file integrity, and recovery in real coursework and development workflows. Ship a stable application once the release criteria pass. |

Across milestones, preserve editing, language support, Git, extension APIs, terminal behaviour, keyboard shortcuts, accessibility, and file integrity. Measure battery, memory, CPU, GPU, and thermal effects before reporting performance changes. Keep Forge-specific work modular so upstream fixes remain practical to integrate.

## Long-term ambitions

These optional future updates have no assigned release versions.

- **Terminal Studio** would provide a dedicated integrated-terminal customisation experience.
- **IntelliComplete** would provide free, offline local AI code completion with inline ghost text, Tab to accept, Esc to dismiss, and an option to turn it off.
- **AI Model Manager** would provide one-click model and runtime installation, hardware-based recommendations, benchmarking, storage management, and compatible custom GGUF imports.
- **Copilot and Codex compatibility** would validate supported extension distribution and authentication paths, subject to provider access and entitlements.
- **Distribution and support** would add Developer ID signing, notarisation, signed upgrades, and documented support, recovery, and upgrade paths for a daily-driver release.
- **Cross-platform expansion** would add supported Windows and Linux distributions and secure remote mobile access.
