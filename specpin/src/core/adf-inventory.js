// Development-only diagnostic: what is a REAL Confluence page made of? (stage-3-app.md 12)
//
// The 12 test fixtures were written by hand from the published ADF schema. This counts the
// node and mark types and attribute NAMES of a real page, so the team can compare.
//
// PRIVACY: reads type names and attribute names only. Never reads `text`, never reads an
// attribute value, never recurses into `attrs`. A name is recorded only if it looks like an
// identifier, so page content cannot reach the log through an odd `type` value.

/** Node types the engine's rules name (contract 5.3), plus the four it handles structurally. */
export const KNOWN_NODE_TYPES = [
  'text', 'hardBreak', 'mention', 'date', 'status', 'emoji', 'inlineCard', 'inlineExtension',
  'mediaInline', 'placeholder', 'paragraph', 'heading', 'codeBlock', 'caption', 'decisionItem',
  'taskItem', 'blockTaskItem', 'bulletList', 'orderedList', 'listItem', 'taskList', 'decisionList',
  'blockquote', 'panel', 'layoutSection', 'layoutColumn', 'mediaGroup', 'mediaSingle',
  'bodiedSyncBlock', 'expand', 'nestedExpand', 'table', 'extension', 'bodiedExtension', 'media',
  'blockCard', 'embedCard', 'syncBlock', 'rule',
  'doc', 'tableRow', 'tableHeader', 'tableCell',
];

/** Mark types the contract names: 'strike' is read, the rest are ignored on purpose (5.4). */
export const KNOWN_MARK_TYPES = [
  'strike', 'strong', 'em', 'underline', 'code', 'subsup', 'textColor', 'backgroundColor',
  'border', 'fontSize', 'alignment', 'indentation', 'breakout', 'link', 'annotation',
];

const WRAPPER_ATTRS = ['order', 'panelType', 'panelIcon', 'panelIconId', 'panelIconText', 'panelColor', 'width', 'layout'];
const TABLE_ATTRS = ['layout', 'width', 'displayMode', 'isNumberColumnEnabled', 'colwidth', 'background', 'colspan', 'rowspan'];
const TEXT_BLOCK_ATTRS = ['level', 'language'];

/**
 * Per node type, the attribute names the contract lists as read or as ignored (5.3).
 * '*' means the contract says "all attributes" are ignored. `localId` is known on every type
 * (added in isKnownAttr, not repeated here).
 */
export const KNOWN_ATTRS = {
  mention: ['id', 'text', 'userType', 'accessLevel'],
  date: ['timestamp'],
  status: ['text', 'color', 'style'],
  emoji: ['shortName', 'id', 'text'],
  inlineCard: ['url', 'data'],
  inlineExtension: ['extensionType', 'extensionKey', 'parameters', 'text'],
  mediaInline: ['*'],
  media: ['*'],
  paragraph: TEXT_BLOCK_ATTRS,
  heading: TEXT_BLOCK_ATTRS,
  codeBlock: TEXT_BLOCK_ATTRS,
  caption: TEXT_BLOCK_ATTRS,
  decisionItem: TEXT_BLOCK_ATTRS,
  taskItem: ['state'],
  blockTaskItem: ['state'],
  bulletList: WRAPPER_ATTRS,
  orderedList: WRAPPER_ATTRS,
  listItem: WRAPPER_ATTRS,
  taskList: WRAPPER_ATTRS,
  decisionList: WRAPPER_ATTRS,
  blockquote: WRAPPER_ATTRS,
  panel: WRAPPER_ATTRS,
  layoutSection: WRAPPER_ATTRS,
  layoutColumn: WRAPPER_ATTRS,
  mediaGroup: WRAPPER_ATTRS,
  mediaSingle: WRAPPER_ATTRS,
  bodiedSyncBlock: WRAPPER_ATTRS,
  expand: ['title'],
  nestedExpand: ['title'],
  table: TABLE_ATTRS,
  tableRow: TABLE_ATTRS,
  tableHeader: TABLE_ATTRS,
  tableCell: TABLE_ATTRS,
  extension: ['extensionType', 'extensionKey', 'parameters', 'text', 'layout'],
  bodiedExtension: ['extensionType', 'extensionKey', 'parameters', 'text', 'layout'],
  blockCard: ['url', '*'],
  embedCard: ['url', '*'],
  syncBlock: ['resourceId'],
};

/** Safety rule: a name from the document is recorded only if it looks like this. */
const NAME_RULE = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
/** At most this many distinct names per map. */
const MAX_NAMES = 100;

const KNOWN_NODES = new Set(KNOWN_NODE_TYPES);
const KNOWN_MARKS = new Set(KNOWN_MARK_TYPES);

function isKnownAttr(nodeType, name) {
  if (name === 'localId') return true;
  const list = KNOWN_ATTRS[nodeType];
  return Array.isArray(list) && (list.includes('*') || list.includes(name));
}

/** A fresh, empty inventory. Also the answer for input that is not a document. */
function emptyInventory() {
  return {
    nodes: 0, maxDepth: 0, nodeTypes: {}, markTypes: {}, attrNames: {}, markAttrNames: {},
    unknownNodeTypes: [], unknownMarkTypes: [], unlistedAttrs: {}, invalidNames: 0,
  };
}

/**
 * Count what an ADF document is made of. Reads type names and attribute NAMES only.
 * Never throws: a value that is not a document gives zero counts.
 *
 * @param {Object} adfDoc
 * @returns {{
 *   nodes: number, maxDepth: number,
 *   nodeTypes: Object<string, number>, markTypes: Object<string, number>,
 *   attrNames: Object<string, string[]>, markAttrNames: Object<string, string[]>,
 *   unknownNodeTypes: string[], unknownMarkTypes: string[],
 *   unlistedAttrs: Object<string, string[]>, invalidNames: number
 * }}
 */
export function inventoryAdf(adfDoc) {
  const inv = emptyInventory();
  try {
    if (adfDoc === null || typeof adfDoc !== 'object' || Array.isArray(adfDoc)) return inv;
    // An explicit stack, not recursion: a very deep page cannot overflow the call stack.
    const stack = [{ node: adfDoc, depth: 1 }];
    while (stack.length > 0) {
      const { node, depth } = stack.pop();
      visitNode(node, depth, inv);
      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          if (child !== null && typeof child === 'object' && !Array.isArray(child)) {
            stack.push({ node: child, depth: depth + 1 });
          }
        }
      }
    }
    return finish(inv);
  } catch {
    return emptyInventory();
  }
}

function visitNode(node, depth, inv) {
  inv.nodes += 1;
  inv.maxDepth = Math.max(inv.maxDepth, depth);
  const type = safeName(node.type, inv);
  if (type !== null) {
    countName(inv.nodeTypes, type, inv);
    if (!KNOWN_NODES.has(type)) addUnique(inv.unknownNodeTypes, type);
    recordAttrNames(node.attrs, type, inv);
  }
  if (Array.isArray(node.marks)) {
    for (const mark of node.marks) visitMark(mark, inv);
  }
}

function visitMark(mark, inv) {
  if (mark === null || typeof mark !== 'object') return;
  const type = safeName(mark.type, inv);
  if (type === null) return;
  countName(inv.markTypes, type, inv);
  if (!KNOWN_MARKS.has(type)) addUnique(inv.unknownMarkTypes, type);
  for (const name of attrKeys(mark.attrs, inv)) addToList(inv.markAttrNames, type, name, inv);
}

function recordAttrNames(attrs, nodeType, inv) {
  for (const name of attrKeys(attrs, inv)) {
    addToList(inv.attrNames, nodeType, name, inv);
    // Unlisted attributes only make sense for a type we know: for an unknown type, all are unlisted.
    if (!isKnownAttr(nodeType, name)) addToList(inv.unlistedAttrs, nodeType, name, inv);
  }
}

/** The valid attribute NAMES of an attrs object. Values are never touched. */
function attrKeys(attrs, inv) {
  if (attrs === null || typeof attrs !== 'object' || Array.isArray(attrs)) return [];
  return Object.keys(attrs).map((key) => safeName(key, inv)).filter((name) => name !== null);
}

/** The name if it passes the safety rule. Otherwise null, and it is counted. */
function safeName(value, inv) {
  if (typeof value === 'string' && NAME_RULE.test(value)) return value;
  inv.invalidNames += 1;
  return null;
}

function countName(map, name, inv) {
  if (name in map) map[name] += 1;
  else if (Object.keys(map).length < MAX_NAMES) map[name] = 1;
  else inv.invalidNames += 1;
}

function addToList(map, key, name, inv) {
  if (!(key in map)) {
    if (Object.keys(map).length >= MAX_NAMES) {
      inv.invalidNames += 1;
      return;
    }
    map[key] = [];
  }
  if (map[key].length >= MAX_NAMES) inv.invalidNames += 1;
  else addUnique(map[key], name);
}

function addUnique(list, name) {
  if (!list.includes(name) && list.length < MAX_NAMES) list.push(name);
}

/** Sort every list so the output is stable and easy to diff. */
function finish(inv) {
  inv.unknownNodeTypes.sort();
  inv.unknownMarkTypes.sort();
  for (const map of [inv.attrNames, inv.markAttrNames, inv.unlistedAttrs]) {
    for (const key of Object.keys(map)) map[key].sort();
  }
  return inv;
}

/**
 * The one log line (stage-3-app.md 12).
 * @param {string} pageId
 * @param {number} version
 * @param {Object} inventory  From inventoryAdf.
 * @returns {string}
 */
export function formatInventoryLine(pageId, version, inventory) {
  return `[specpin] adf-inventory ${JSON.stringify({ pageId, version, ...inventory })}`;
}
