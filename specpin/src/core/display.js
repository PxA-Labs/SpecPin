/**
 * Turn an engine section key into text a person can read.
 *
 * The engine writes non-text content in headings as markers such as ⟦emoji::calendar_spiral:⟧
 * so that two headings compare reliably (contract 5.3). Those markers are right for hashing
 * and wrong for a label: Confluence templates put an emoji in most headings, and the panel
 * would show the raw marker. This function is for display only. Never hash or match its output.
 */

const MARKER = /⟦([a-z]+):([^⟧]*)⟧/g;

/**
 * @param {string} key A label from the engine's sectionKey(), which may contain markers.
 * @returns {string} The same label with markers removed. A status keeps its words.
 */
export function displayLabel(key) {
  const text = String(key ?? '')
    .replace(MARKER, (_all, kind, value) => (kind === 'status' ? value : ''))
    .replace(/\s+/g, ' ')
    .trim();
  // A heading made only of an emoji or a mention would otherwise become an empty label.
  return text === '' ? '(untitled section)' : text;
}
