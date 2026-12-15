# Forge Next

Forge Next uses the existing Forge theme service and Code - OSS workbench actions. The design target is a focused Mac application with a unified toolbar, clear workspace navigation, readable controls, and enough space for editing. The first shell failed the user's visual acceptance review because it still looked like VS Code. The structural redesign below is ready for a new review.

## Development checkpoint

The audit started on `feature/forge-theme-studio-v0.5` at `561a47f5a30` with 11 modified tracked files and two untracked files. The checkpoint contains the base commit, a binary-capable tracked patch, and a tar archive of both untracked files. The reverse application check passed against the starting checkout, and the archived files matched the originals byte for byte. The Studio and test-runner changes remain in the working tree.

## Source audit and first shell

| Area | Finding and implementation |
| --- | --- |
| Toolbar | Workspace identity was embedded in the search widget. The unified toolbar now exposes a project switcher with the existing Open Recent, Open Folder, and Open Workspace actions. Search has its own control, and enabled history arrows use the title surface's protected foreground. Native macOS context menus are the default, and the existing menu-style setting still applies. |
| Workspace navigation | The existing sidebar view host now has an independent surface and five original symbols for Explorer, Search, Source Control, Run and Debug, and Extensions. Settings → Appearance → Workspace navigation labels switches the rail to text. View overflow, built-in and extension-contributed views, and configured product icon themes continue through the existing workbench paths. |
| Controls and terminal | Common focus colours come from the Forge palette with a 3:1 contrast target. Inactive panel labels and terminal hints receive contrast protection, and terminal tab descriptions retain full opacity. Terminal ANSI handling stays with xterm. Local photos keep their existing rendering and palette derivation, and adjustments to their framing can update CSS without generating a new palette. |
| Onboarding and identity | Agent status, Agents window promotion, status-bar sign-in promotion, AI setup in general onboarding, and the terminal's AI hint are opt-in. The built-in setup walkthrough uses Forge shortcut guidance and original artwork for settings and extensions. Localised built-in extension notices use the product name. |
| Theme and Syntax Studio | Both 30-preset libraries, gradients, photo settings, per-token locking, and explicit overrides were present at the checkpoint. The automatic syntax engine uses separated colour families and checks token contrast against the resolved editor background. Forge Glass and Automatic syntax remain the fresh-profile defaults, and Classic still uses `forge.appearance.interfaceStyle: "off"`. |

The branding inventory covered the toolbar, workspace navigation, status bar, terminal hints, welcome and walkthrough content, Settings, and the extension surface. Further passes need to cover inherited text and illustrations in advanced settings, secondary walkthroughs, feature-specific dialogs, remote tooling, and bundled extension content. Code - OSS attribution, upstream licences, extension IDs, configuration keys, command IDs, and API versioning retain their original meaning.

## Validation

- 21 focused Node checks passed. Coverage includes both preset catalogues, deterministic automatic syntax, token contrast and separation, colour locking, gradients, and persisted settings.
- 32 focused Electron checks passed across Forge appearance, project menu keyboard behaviour and commands, sidebar, AI status, and the terminal hint.
- The client type check, targeted TypeScript and CSS lint, incremental client build, and `git diff --check` passed.
- A fresh macOS development profile, with no settings file, showed Glass, the project switcher, separate search, the original navigation symbols, and no sign-in banner in the toolbar or status bar. The preview exercised Back and Forward, switched to Minimal with labels and black OLED, then verified high contrast and Classic restoration.
- A second disposable workspace showed three untracked files in Source Control and rendered command output in the integrated terminal. A three-stop gradient rendered at the configured angle. A local JPEG fixture painted the Welcome banner, updated its position live, and rendered with blur removed under reduced transparency.
- The renderer screenshots show the workbench. Native menu presentation and traffic lights, VoiceOver, full Git and debugging workflows, and battery use remain pending for acceptance.

To preview, run `./scripts/forge-dev.sh --disposable` and open a project. Switch styles and navigation labels in **Forge Settings → Appearance**. Use **Theme** and **Syntax** to exercise presets, photos, gradients, and locks.

## Structural redesign

The second pass saved another verified working-tree checkpoint at `561a47f5a30` before editing. It reorders the workbench through the existing part and view layout APIs.

| Area | What changed |
| --- | --- |
| Workspace navigation | A vertical list with labels and Forge symbols is the default above the primary sidebar. Its height is bounded in shorter windows, and the existing overflow, pinning, view dragging and extension view registration stay with the composite bar. The explicit compact icon preference and activity bar location still apply. |
| Project browser | The existing Explorer outline now has Finder-inspired **Name & Order** and **Filter** controls above it and a clickable folder path at the bottom. Sorting updates the existing Explorer setting. Filtering and folder selection use the existing tree, including its accessibility, context menus, and file operations. |
| Document area | The document picker, breadcrumb path, New Document button, and existing editor actions occupy a separate toolbar above the multi-document tab strip. Editor tabs retain their existing selection, pinning, dragging, and close behavior. Explicit single-tab, separate pinned-row, and hidden-tab layouts keep their existing controls. |
| Development console | The Console menu opens registered panel views. Terminal sessions use a labelled, resizable navigator on the left by default, even with a single session. Existing terminal locations, visibility preferences, commands and session state still apply. Sidebar, editor and console surfaces have separate palette roles. |
| Status area | Workspace, activity, document and service entries have group boundaries. Entry order and commands remain owned by the original status model, including entries supplied by extensions. |
| Branding | Replaced inherited product references in the desktop shell, file and terminal settings, Marketplace messages, keyboard layout editor, issue reporter, and onboarding copy. Existing licences, command IDs, extension identifiers, and compatibility fields retain their meaning. Other feature-specific strings and third-party content are outside the verified branding sweep. |

The structural pass passed 89 Electron regressions and 21 Node checks for palettes, both preset libraries and syntax. Type checking, targeted TypeScript and CSS lint, the incremental client build, and `git diff --check` passed.

A disposable macOS window at 1440 × 900 opened with all five labelled workspace views before a settings file existed. The preview checked folder-path updates, the separate document toolbar, New Document, terminal session creation and command output, grouped status, and the Glass, Minimal and OLED layouts. Live switching restored the inherited layout in Classic and high contrast. Explicit icon navigation and right-hand terminal tabs were also verified.

Review the **Minimal** preview first to assess the structure without Glass's accent treatment. Open a project and two documents, then use **View → Terminal** to inspect the session navigator. Select **Classic** in Forge Settings to return to the inherited layout. Narrow windows, larger interface text, macOS VoiceOver, native menu appearance, and visual acceptance remain pending.

## Remaining design phases

1. Review the structural shell at narrow widths, at larger text sizes, and with VoiceOver. Refine the tree's empty states and any navigation or document controls that need additional work after review.
2. Carry the same component design and icon family into forms, menus and the command palette. Prefer native menus, file panels and interaction conventions where the platform provides an equivalent. Use the existing workbench controls for contextual content that needs custom presentation.
3. Complete the Settings Centre, extension marketplace and welcome dashboard redesigns, and finish the user-facing branding and artwork audit.
4. Validate Glass, Minimal, OLED and Classic with solid, gradient and photographic themes. Exercise explicit overrides, high contrast, reduced motion, reduced transparency, keyboard navigation, editing, Git, terminal, debugging, and extensions before manual acceptance.
