/* Forge Command Centre: presentation only; Quick Access owns providers and results. */
import './media/forgeCommandCentre.css';
import { localize } from '../../../nls.js';

export const forgeSearchModes = [
 { prefix: '', label: localize('forge.search.files', "Files"), path: 'M4 5h6l2 2h8v12H4Z' },
 { prefix: '>', label: localize('forge.search.commands', "Commands"), path: 'm5 6 6 6-6 6m9 0h6' },
 { prefix: '@', label: localize('forge.search.symbols', "Symbols"), path: 'M5 8h14M5 16h14M9 4l-2 16M17 4l-2 16' },
 { prefix: '#', label: localize('forge.search.workspace', "Workspace"), path: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z' },
 { prefix: ':', label: localize('forge.search.line', "Go to line"), path: 'M5 5h14M5 12h14M5 19h8m9-3v6m-3-3h6' },
] as const;

interface ForgeSearchPresentation {
 readonly prefix: string;
 readonly available: readonly string[];
 readonly select: (prefix: string) => void;
}
const searchPresentations = new WeakMap<object, ForgeSearchPresentation>();

export function markForgeSearchPicker(picker: object, presentation: ForgeSearchPresentation): void {
 searchPresentations.set(picker, presentation);
}

export function clearForgeCommandCentre(container: HTMLElement): void {
 container.querySelector(':scope > .forge-command-centre-header')?.remove();
 container.classList.remove('forge-command-centre');
}

export function mountForgeCommandCentre(container: HTMLElement, picker: object, focusInput: () => void): void {
 clearForgeCommandCentre(container);
 const presentation = searchPresentations.get(picker);
 const input = container.querySelector(':scope > .quick-input-header');
 if (!presentation || !input) { return; }
 const doc = container.ownerDocument;
 const header = doc.createElement('div');
 header.className = 'forge-command-centre-header';
 const masthead = doc.createElement('div');
 masthead.className = 'forge-command-masthead';
 const mark = doc.createElement('span');
 mark.className = 'forge-command-mark';
 mark.textContent = 'F';
 mark.setAttribute('aria-hidden', 'true');
 const heading = doc.createElement('span');
 heading.className = 'forge-command-heading';
 heading.textContent = localize('forge.search.heading', "Command Centre");
 const hint = doc.createElement('span');
 hint.className = 'forge-command-hint';
 hint.textContent = localize('forge.search.hint', "↑ ↓ Navigate · ↵ Open · Esc Close");
 masthead.append(mark, heading, hint);
 const modes = doc.createElement('div');
 modes.className = 'forge-command-modes';
 modes.setAttribute('role', 'group');
 modes.setAttribute('aria-label', localize('forge.search.modes', "Search mode"));
 for (const mode of forgeSearchModes) {
  if (!presentation.available.includes(mode.prefix)) { continue; }
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'forge-command-mode';
  button.title = mode.label;
  button.setAttribute('aria-label', mode.label);
  button.setAttribute('aria-pressed', String(mode.prefix === presentation.prefix));
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', mode.path);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.65');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  const label = doc.createElement('span');
  label.textContent = mode.label;
  button.append(svg, label);
  button.addEventListener('keydown', e => {
   // Native button activation must not accept a result from the search list.
   if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); }
  });
  button.addEventListener('click', () => {
   if (mode.prefix !== presentation.prefix) { presentation.select(mode.prefix); }
   focusInput();
  });
  modes.append(button);
 }
 header.append(masthead, modes);
 container.insertBefore(header, input);
 container.classList.add('forge-command-centre');
}
