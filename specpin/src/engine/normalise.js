// Normalisation: reduce a Section to its canonical text, then hash it.
// Contract: docs/contracts/README.md, section 5 (rules) and 3.3 (interface).
//
// The idea (5.1): build the text from an ALLOW-LIST of fields we chose to read.
// We never "strip" known-volatile attributes, because a deny-list breaks the day
// Atlassian adds a new attribute. Anything we do not read cannot raise a false flag.
//
// Pure functions. Node built-ins only (node:crypto). No I/O, no @forge imports.

import { createHash } from 'node:crypto';

/** Version of the normalisation rules in section 5. Add 1 whenever a rule changes. */
export const NORMALISER_VERSION = 1;

/** SHA-256 of the empty string. The hash of a section with no meaning-bearing content. */
export const EMPTY_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// Marker characters (5.2 step 1.4). They are removed from page text so that text
// can never be confused with a marker.
const MARKER_OPEN = '⟦'; // ⟦
const MARKER_CLOSE = '⟧'; // ⟧
const ROW_MARK = '␞'; // ␞ before each table row
const CELL_MARK = '␟'; // ␟ before each table cell

// Inline node types listed in the first table of 5.3. Used to decide whether an
// unknown block holds inline content (5.3.1) and to read a stray inline node.
const INLINE_TYPES = new Set([
  'text', 'hardBreak', 'mention', 'date', 'status', 'emoji',
  'inlineCard', 'inlineExtension', 'mediaInline', 'placeholder',
]);

// Blocks whose inline content becomes one block string (5.3).
const INLINE_BLOCK_TYPES = new Set(['paragraph', 'heading', 'codeBlock', 'caption', 'decisionItem']);

// Wrappers: they contribute only their children (5.3). List style, panel colour
// and column layout are presentation.
const WRAPPER_TYPES = new Set([
  'bulletList', 'orderedList', 'listItem', 'taskList', 'decisionList', 'blockquote',
  'panel', 'layoutSection', 'layoutColumn', 'mediaGroup', 'mediaSingle', 'bodiedSyncBlock',
]);

// ---------- small helpers ----------

/** True for a non-null object (ADF nodes are objects; anything else is junk we skip). */
function isObject(value) {
  return typeof value === 'object' && value !== null;
}

/** The node's children as an array, or [] (never throws on junk). */
function childrenOf(node) {
  return isObject(node) && Array.isArray(node.content) ? node.content : [];
}

/**
 * Step 1 of 5.2: clean one piece of text.
 * NFC, control characters to spaces, invisible characters and marker characters deleted.
 *
 * @param {string} text
 * @returns {string}
 */
function cleanText(text) {
  return text
    .normalize('NFC') // 5.2.1.1: "é" as one or two code points must compare equal
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ') // 5.2.1.2 (includes tab and newline)
    .replace(/[​⁠﻿­]/g, '') // 5.2.1.3 (U+200C and U+200D are kept on purpose)
    .replace(/[⟦⟧␞␟]/g, ''); // 5.2.1.4
}

/**
 * 5.3.1: read an attribute as a string. Strings are kept, numbers and booleans are
 * converted with String(), anything else counts as missing and gives ''.
 * The caller runs the result through cleanText (via marker()).
 *
 * @param {object} node
 * @param {string} name
 * @returns {string}
 */
function attrString(node, name) {
  const value = isObject(node.attrs) ? node.attrs[name] : undefined;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/** Write a marker such as ⟦mention:abc⟧. The value goes through cleanText (5.2 "Markers"). */
function marker(kind, value) {
  return `${MARKER_OPEN}${kind}:${cleanText(value)}${MARKER_CLOSE}`;
}

/** Marker for a macro: ⟦ext:<extensionType>/<extensionKey>⟧ (5.3, 7.8). */
function extensionMarker(node) {
  return marker('ext', `${attrString(node, 'extensionType')}/${attrString(node, 'extensionKey')}`);
}

/** Marker for a card: ⟦card:<url>⟧, or ⟦card:⟧ without a url (5.3). */
function cardMarker(node) {
  return marker('card', attrString(node, 'url'));
}

/** Step 2 of 5.2: collapse every whitespace run (including NBSP) to one space and trim. */
function collapseWhitespace(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/** True if a text node carries a `strike` mark (5.3, 7.11). */
function isStruck(node) {
  return Array.isArray(node.marks) && node.marks.some((m) => isObject(m) && m.type === 'strike');
}

/** The type name for the unknown-node marker, cleaned (5.3.1). */
function unknownMarker(node) {
  const type = typeof node.type === 'string' ? node.type : '';
  return marker('node', type);
}

// ---------- inline content ----------

/**
 * Read a list of inline nodes and join what they contribute with NO separator
 * (5.2 step 2). Bold in the middle of a word splits one text node into several;
 * joining with nothing gives the original word back.
 *
 * @param {object[]} nodes
 * @returns {string}  Not yet whitespace-collapsed.
 */
function inlineRun(nodes) {
  return nodes.map(inlineText).join('');
}

/**
 * The text of a run of inline nodes as a heading title (4.3): exactly what a paragraph
 * holding the same nodes would give (5.2 steps 1 and 2). sectionise.js uses this so titles
 * and bodies can never follow different rules.
 *
 * @param {object[]} nodes  Inline nodes (the content of a heading).
 * @returns {string}
 */
export function inlineTitle(nodes) {
  return collapseWhitespace(inlineRun(Array.isArray(nodes) ? nodes : []));
}

/**
 * What one inline node contributes (first table of 5.3).
 *
 * @param {object} node
 * @returns {string}
 */
function inlineText(node) {
  if (!isObject(node)) return '';
  switch (node.type) {
    case 'text':
      // A non-string text, or struck-through text, contributes nothing (5.3.1, 7.11).
      return typeof node.text === 'string' && !isStruck(node) ? cleanText(node.text) : '';
    case 'hardBreak': return ' '; // a line break is whitespace
    case 'mention': return marker('mention', attrString(node, 'id')); // id is stable, display name is not
    case 'date': return marker('date', attrString(node, 'timestamp')); // copied, never interpreted
    case 'status': return marker('status', attrString(node, 'text')); // label counts, colour does not
    case 'emoji': return marker('emoji', attrString(node, 'shortName'));
    case 'inlineCard': return cardMarker(node);
    case 'inlineExtension': return extensionMarker(node);
    case 'mediaInline': return marker('media', ''); // 7.9
    case 'placeholder': return ''; // template hint, not page content
    default: return unknownInline(node);
  }
}

/** Unknown inline node (5.3.1): string text, else its content as inline, else a marker. */
function unknownInline(node) {
  if (typeof node.text === 'string') return cleanText(node.text);
  if (Array.isArray(node.content)) return inlineRun(node.content);
  return unknownMarker(node);
}

// ---------- block content ----------

/**
 * Turn a node into its block strings (step 2 of 5.2). Empty strings are dropped
 * here, which implements "drop empty block strings" of step 3 early.
 *
 * @param {object} node
 * @returns {string[]}
 */
function blockStrings(node) {
  return rawBlockStrings(node).filter((s) => s !== '');
}

/** Block strings of all children, in order. */
function childrenStrings(node) {
  return childrenOf(node).flatMap(blockStrings);
}

/** One block string from the inline children of `node`, with a prefix (e.g. a task marker). */
function inlineBlock(node, prefix = '') {
  return collapseWhitespace(prefix + inlineRun(childrenOf(node)));
}

function rawBlockStrings(node) {
  if (!isObject(node)) return [];
  const type = node.type;

  if (INLINE_BLOCK_TYPES.has(type)) return [inlineBlock(node)];
  if (WRAPPER_TYPES.has(type)) return childrenStrings(node);

  switch (type) {
    case 'taskItem': return [inlineBlock(node, marker('task', attrString(node, 'state')))];
    case 'blockTaskItem': return [marker('task', attrString(node, 'state')), ...childrenStrings(node)];
    case 'expand':
    case 'nestedExpand':
      // The title is text the reader sees. A missing title gives '' and is dropped.
      return [collapseWhitespace(cleanText(attrString(node, 'title'))), ...childrenStrings(node)];
    case 'table': return tableStrings(node);
    case 'extension': return [extensionMarker(node)];
    case 'bodiedExtension': return [extensionMarker(node), ...childrenStrings(node)];
    case 'media': return [marker('media', '')];
    case 'blockCard':
    case 'embedCard': return [cardMarker(node)];
    case 'syncBlock': return [marker('sync', attrString(node, 'resourceId'))];
    case 'rule': return [];
    default: return unknownBlockStrings(node);
  }
}

/**
 * "Any other type" (5.3, 5.3.1), plus known inline nodes met at block level.
 * Order: string text, then children, then a marker. If an unknown block has at
 * least one inline child, ALL children are read as inline content (one block string).
 */
function unknownBlockStrings(node) {
  if (INLINE_TYPES.has(node.type)) return [collapseWhitespace(inlineText(node))]; // stray inline node
  if (typeof node.text === 'string') return [collapseWhitespace(cleanText(node.text))];
  if (Array.isArray(node.content)) {
    const hasInlineChild = node.content.some((c) => isObject(c) && INLINE_TYPES.has(c.type));
    return hasInlineChild ? [inlineBlock(node)] : childrenStrings(node);
  }
  return [unknownMarker(node)];
}

// ---------- tables (5.3, 7.7) ----------

/**
 * A table is ONE block string: ␞ before each row, ␟ before each cell. Row and
 * cell boundaries are kept because in a tick matrix the column IS the meaning
 * (7.7). Rows in which every cell is empty are dropped (5.4); empty cells inside
 * a non-empty row stay, so moving text past empty cells is a change (5.5).
 * All table, row and cell attributes are never read, and header cells equal normal cells.
 *
 * Children that are not rows (e.g. a table caption) are not covered by the
 * contract; we read them as ordinary blocks after the table string (unverified choice).
 *
 * @param {object} table
 * @returns {string[]}
 */
function tableStrings(table) {
  const rows = [];
  const extras = [];
  for (const child of childrenOf(table)) {
    if (isObject(child) && child.type === 'tableRow') rows.push(rowString(child));
    else extras.push(...blockStrings(child));
  }
  const tableText = collapseWhitespace(rows.join(''));
  return [tableText, ...extras];
}

/** One row: '' when every cell is empty, else ␞ then ␟cell for each cell. */
function rowString(row) {
  const cells = childrenOf(row).map((cell) => childrenStrings(cell).join(' '));
  if (cells.every((c) => c === '')) return '';
  return ROW_MARK + cells.map((c) => CELL_MARK + c).join('');
}

// ---------- public API ----------

/**
 * Reduce a section to its canonical text (contract section 5).
 * Reads only `section.body`; the section's own heading is not part of the result.
 * Never throws on unknown or malformed nodes (section 3).
 *
 * @param {import('./index.js').Section} section
 * @returns {string}  Canonical text. '' when the section has no meaning-bearing content.
 */
export function normalise(section) {
  const body = isObject(section) && Array.isArray(section.body) ? section.body : [];
  // Step 3 of 5.2: join block strings with one space (empty ones are already dropped).
  return body.flatMap(blockStrings).join(' ');
}

/**
 * Hash a section: SHA-256 of the UTF-8 bytes of normalise(section), 64 lowercase hex characters.
 * A section with no meaning-bearing content hashes to EMPTY_HASH.
 *
 * @param {import('./index.js').Section} section
 * @returns {string}
 */
export function hashSection(section) {
  return createHash('sha256').update(normalise(section), 'utf8').digest('hex');
}
