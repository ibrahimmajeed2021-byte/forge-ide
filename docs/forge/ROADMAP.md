# Forge IDE roadmap

Forge IDE aims to be an accessibility-first editor that is dependable enough for university assignments and comfortable to use throughout the day. Apple Silicon M3 with 16 GB RAM is the initial reference hardware.

## Current status

**v0.1.5 Branding & Identity** is the current development milestone on `feature/forge-branding-v0.1.5`. The baseline is Code - OSS 1.149.1. Forge v0.1.5 identifies the distribution in product configuration and About. The upstream API version remains 1.149.1 for extension compatibility. See the [implementation report](V0.1.5.md) for validation and remaining checks.

**v0.1.6 Application Data Isolation** is the next Foundation milestone. The [proposed isolation design](DEVELOPMENT.md#v016-application-data-isolation-proposal) covers development and packaged profiles, side-by-side operation, credentials, and optional imports. Extension service compatibility, production packaging, and daily-driver readiness remain release work.

## Milestones

| Version | Milestone | Scope |
| --- | --- | --- |
| v0.1 | Foundation | Establish an upstream-compatible Code - OSS fork, Apple Silicon development workflow, Forge identity, and isolated application data. |
| v0.2 | Compatibility | Validate Git, GitHub, Open VSX, language tooling, Copilot, and Codex through supported extension and authentication paths. |
| v0.3 | Performance baseline | Record repeatable startup, memory, CPU, GPU, battery, and thermal measurements on the reference hardware. |
| v0.4 | Modern macOS interface | Refine the interface for macOS while preserving familiar editor workflows and keyboard access. |
| v0.5 | Accessibility Centre | Provide independent font sizes for editor and interface areas, with usable layouts that minimise wasted workspace. |
| v0.6 | Theme Studio | Provide classic, gradient, photographic, and custom themes with live previews. |
| v0.7 | Syntax Studio | Automatically match syntax to the active theme and provide approximately 30 presets, custom token colours, and contrast validation. |
| v0.8 | Terminal Studio | Provide a dedicated integrated-terminal customisation experience. |
| v0.9 | IntelliComplete | Provide free, offline local AI completion with inline ghost text, Tab to accept, Esc to dismiss, and an option to turn it off. |
| v0.10 | AI Model Manager | Provide one-click model and runtime installation, hardware-based recommendations, benchmarking, storage management, and compatible custom GGUF imports. |
| v0.11 | Performance optimisation | Optimise workloads against the baseline and report measured changes. |
| v0.12 | Reliability and security | Validate file integrity, recovery, storage, dependencies, and security controls. |
| v0.13 | Daily-driver beta | Test real coursework and development workflows, with stability and compatibility tracked against release criteria. |
| v1.0 | Stable release | Ship a validated daily-driver build with documented support, recovery, and upgrade paths. |
| v2.0 | Cross-platform expansion | Add supported Windows and Linux distributions and secure remote mobile access. |

Across milestones, preserve editing, language support, Git, extension APIs, terminal behaviour, keyboard shortcuts, accessibility, and file integrity. Measure battery, memory, CPU, GPU, and thermal effects before reporting performance changes. Keep Forge-specific work modular so upstream fixes remain practical to integrate.
