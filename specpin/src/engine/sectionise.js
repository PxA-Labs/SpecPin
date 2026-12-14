// sectionise: split an ADF page into sections (contract docs/contracts/README.md, 4.1 to 4.5).
// Pure function. No I/O, no Forge imports, never mutates its input, never throws on unknown nodes.

/**
 * One section of a page. Full field documentation: contract section 3.2.
 *
 * @typedef {Object} Section
 * @property {string[]} path
 * @property {string} title
 * @property {number} level
 * @property {number} occurrence
 * @property {number} index
 * @property {Object[]} body
 */

// ---- heading titles (4.3 says: "run through the same rules as a paragraph", section 5) ----
//
// NOTE: normalise.js owns the full section 5 rules. Titles only need the inline half,
// so a small copy lives here to keep sectionise independent of that file. If section 5.2
// or the inline table in 5.3 changes, change this copy too (see inlineText below).

/** 5.2 step 1: clean one piece of text. */
function cleanText(str) {
  return str
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ') // control characters become spaces
    .replace(/[​⁠﻿­]/g, '') // invisible characters are deleted
    .replace(/[⟦⟧␞␟]/g, ''); // marker characters can never come from page text
}

/** 5.3.1: a missing attribute is '', numbers and booleans use String(), anything else is missing. */
function attr(node, name) {
  const v = node.attrs && typeof node.attrs === 'object' ? node.attrs[name] : undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

function marker(kind, value) {
  return '⟦' + kind + ':' + cleanText(value) + '⟧';
}

/** 5.3 inline table: what one inline node contributes (no separator between nodes, 5.2 step 2). */
function inlineText(node) {
  if (!node || typeof node !== 'object') return '';
  switch (node.type) {
    case 'text': {
      if (typeof node.text !== 'string') return '';
      const struck = Array.isArray(node.marks) && node.marks.some((m) => m && m.type === 'strike');
      return struck ? '' : cleanText(node.text); // 5.4: struck-through text counts as deleted
    }
    case 'hardBreak': return ' ';
    case 'placeholder': return '';
    case 'mention': return marker('mention', attr(node, 'id'));
    case 'date': return marker('date', attr(node, 'timestamp'));
    case 'status': return marker('status', attr(node, 'text'));
    case 'emoji': return marker('emoji', attr(node, 'shortName'));
    case 'inlineCard': return marker('card', attr(node, 'url'));
    case 'inlineExtension': return marker('ext', attr(node, 'extensionType') + '/' + attr(node, 'extensionKey'));
    case 'mediaInline': return '⟦media:⟧';
    default: // 5.3.1: unknown inline node
      if (typeof node.text === 'string') return cleanText(node.text);
      if (Array.isArray(node.content)) return node.content.map(inlineText).join('');
      return marker('node', String(node.type));
  }
}

/** 4.3: the title of a heading node, whitespace-collapsed and trimmed. '' if it has no text. */
function headingTitle(node) {
  const content = Array.isArray(node.content) ? node.content : [];
  return content.map(inlineText).join('').replace(/\s+/g, ' ').trim();
}

// ---- structure ----

/** 4.1: a heading only splits the page if its level is an integer from 1 to 6. */
function hasValidLevel(node) {
  const level = node.attrs && node.attrs.level;
  return node.type === 'heading' && Number.isInteger(level) && level >= 1 && level <= 6;
}

/**
 * 4.1 step 2: replace each layoutSection by the content of its layoutColumn children.
 * Layouts are visual wrappers, so a heading in a column is a normal heading.
 * @param {Object[]} blocks
 * @returns {Object[]}
 */
function flattenLayouts(blocks) {
  const flat = [];
  for (const block of blocks) {
    if (block && block.type === 'layoutSection' && Array.isArray(block.content)) {
      for (const column of block.content) {
        if (column && column.type === 'layoutColumn' && Array.isArray(column.content)) {
          flat.push(...column.content);
        } else {
          flat.push(column); // not a column: keep it rather than lose content silently
        }
      }
    } else {
      flat.push(block);
    }
  }
  return flat;
}

/**
 * Split a page into sections (contract 3.3 and section 4).
 *
 * @param {Object} adfDoc  A parsed ADF document: { version: 1, type: 'doc', content: [...] }.
 * @returns {Section[]}    In document order. Element 0 is always the introduction (4.4).
 * @throws {TypeError}     If adfDoc is not an object with type 'doc' and an array `content`.
 */
export function sectionise(adfDoc) {
  if (!adfDoc || typeof adfDoc !== 'object' || adfDoc.type !== 'doc' || !Array.isArray(adfDoc.content)) {
    throw new TypeError("sectionise: expected an ADF document { type: 'doc', content: [...] }");
  }

  // 4.1: flatten layouts, then drop empty headings (they start nothing and add nothing).
  const blocks = flattenLayouts(adfDoc.content).filter(
    (b) => b && typeof b === 'object' && !(hasValidLevel(b) && headingTitle(b) === '')
  );

  // First pass: find each splitting heading and where its body starts.
  const starts = []; // { blockIndex, level, title, path, occurrence }
  const stack = []; // 4.3: ancestors of the current heading, as { level, title }
  const seen = new Map(); // 4.3: path -> how many sections have had it
  blocks.forEach((block, blockIndex) => {
    if (!hasValidLevel(block)) return;
    const level = block.attrs.level;
    const title = headingTitle(block);
    // 4.3: pop every heading whose level is the same or deeper, then push this one.
    while (stack.length > 0 && stack[stack.length - 1].level >= level) stack.pop();
    stack.push({ level, title });
    const path = stack.map((s) => s.title);
    const key = JSON.stringify(path); // JSON, not join(): titles may contain any character
    const occurrence = (seen.get(key) || 0) + 1;
    seen.set(key, occurrence);
    starts.push({ blockIndex, level, title, path, occurrence });
  });

  // 4.4: the introduction always exists, even when empty.
  const firstHeading = starts.length > 0 ? starts[0].blockIndex : blocks.length;
  const sections = [
    { path: [], title: '', level: 0, occurrence: 1, index: 0, body: blocks.slice(0, firstHeading) },
  ];

  // Second pass: 4.2, the body runs to the next heading of the same or a higher level
  // (level number <=), so sub-sections and their headings are part of the parent body.
  starts.forEach((start, i) => {
    let end = blocks.length;
    for (let j = i + 1; j < starts.length; j++) {
      if (starts[j].level <= start.level) {
        end = starts[j].blockIndex;
        break;
      }
    }
    sections.push({
      path: start.path,
      title: start.title,
      level: start.level,
      occurrence: start.occurrence,
      index: i + 1,
      body: blocks.slice(start.blockIndex + 1, end),
    });
  });

  return sections;
}
