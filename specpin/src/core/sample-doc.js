// The sample page as data (stage-4.md 6). Pure: no I/O, no clock, no randomness.
//
// The page is small on purpose. Two sections are pinned (Refunds, Delivery) and the rest
// give the "edit somewhere else" step something to change. Nothing here imports Forge.
import { AppError } from './errors.js';

export const SAMPLE_TITLE = 'SpecPin sample: Checkout specification';
/** The two sections the sample pins, as engine paths. */
export const SAMPLE_PINNED_PATHS = [['Refunds'], ['Delivery']];
/** Step ids, in the order the panel shows them. */
export const SAMPLE_STEPS = ['formatting', 'other-section', 'requirement'];
/** Refund windows, in days. Index 0 is the page as first created. */
export const REFUND_DAYS = [30, 14, 7, 21, 10];
export const INITIAL_VARIANT = { formatting: false, otherSection: false, requirement: 0 };
/** How many spaces createSample tries before giving up. */
export const MAX_SPACE_TRIES = 3;

const STEP_MESSAGES = {
  formatting: 'SpecPin sample: formatting-only edit',
  'other-section': 'SpecPin sample: edit to a section that is not pinned',
  requirement: 'SpecPin sample: requirement changed',
};

// ---- small ADF builders -------------------------------------------------

const text = (value, marks) => (marks ? { type: 'text', text: value, marks: marks.map((type) => ({ type })) } : { type: 'text', text: value });
const paragraph = (...nodes) => ({ type: 'paragraph', content: nodes });
const para = (value) => paragraph(text(value));
const heading = (value) => ({ type: 'heading', attrs: { level: 2 }, content: [text(value)] });
const listItem = (value) => ({ type: 'listItem', content: [para(value)] });
const cell = (type, ...nodes) => ({ type, attrs: {}, content: [paragraph(...nodes)] });

/** One table row. `emphasise` puts the `em` mark on a cell whose text equals it. */
function row(type, values, emphasise) {
  return {
    type: 'tableRow',
    content: values.map((v) => cell(type, text(v, v === emphasise ? ['em'] : undefined))),
  };
}

/**
 * The sample page for one variant.
 * @param {{ formatting: boolean, otherSection: boolean, requirement: number }} variant
 * @returns {Object} An ADF document: { version: 1, type: 'doc', content: [...] }
 */
export function buildSampleDoc(variant) {
  const days = REFUND_DAYS[variant.requirement % REFUND_DAYS.length];
  const refundParagraph = variant.formatting
    ? paragraph(
        text('Customers can ask for a refund '),
        text(`within ${days} days`, ['strong']),
        text(' of delivery.')
      )
    : para(`Customers can ask for a refund within ${days} days of delivery.`);

  const refundList = {
    type: 'bulletList',
    content: [
      listItem('The item must be unused.'),
      listItem('The customer must show the order number.'),
      listItem('Refunds go back to the original payment method.'),
    ],
  };

  const emphasise = variant.formatting ? 'Standard' : null;
  const table = {
    type: 'table',
    attrs: { isNumberColumnEnabled: false, layout: 'default' },
    content: [
      row('tableHeader', ['Option', 'Arrives in', 'Cost']),
      row('tableCell', ['Standard', '3 to 5 working days', 'Free over 50 euros'], emphasise),
      row('tableCell', ['Express', 'Next working day', '9 euros'], emphasise),
      row('tableCell', ['Pick-up point', '2 to 4 working days', 'Free'], emphasise),
    ],
  };

  const giftCard = variant.otherSection
    ? 'A gift card can pay for part of an order. The rest is paid by card.'
    : 'A gift card can pay for all or part of an order.';

  const content = [
    { type: 'panel', attrs: { panelType: 'info' }, content: [para('This is a sample page made by the SpecPin app. You can edit or delete it.')] },
    heading('Overview'),
    para('This page describes how checkout works in the web shop. It is sample content.'),
    heading('Refunds'),
    refundParagraph,
    refundList,
  ];
  if (variant.formatting) content.push({ type: 'paragraph', content: [] });
  content.push(
    heading('Delivery'),
    para('Every order shows one of these delivery options at checkout.'),
    table,
    heading('Gift cards'),
    para(giftCard),
    heading('Open questions'),
    {
      type: 'orderedList',
      attrs: { order: 1 },
      content: [listItem('Do we offer refunds on gift cards?'), listItem('Which countries get express delivery?')],
    }
  );
  return { version: 1, type: 'doc', content };
}

/**
 * The variant after one step. Pure: returns a new object.
 * @throws {AppError} VALIDATION { field: 'step' } for any other step.
 */
export function nextVariant(variant, step) {
  if (step === 'formatting') return { ...variant, formatting: !variant.formatting };
  if (step === 'other-section') return { ...variant, otherSection: !variant.otherSection };
  if (step === 'requirement') return { ...variant, requirement: (variant.requirement + 1) % REFUND_DAYS.length };
  throw new AppError('VALIDATION', { field: 'step' });
}

/** The text stored with the page version (G2). */
export function stepMessage(step) {
  const message = STEP_MESSAGES[step];
  if (message === undefined) throw new AppError('VALIDATION', { field: 'step' });
  return message;
}

/**
 * Where the two sample sections are in a sectionised page.
 * @param {Array<{ index: number, path: string[] }>} sections  From the engine's sectionise().
 * @returns {number[]|null} The `index` of the first section with each path in SAMPLE_PINNED_PATHS,
 *   in that order. null when either is missing.
 */
export function findSampleSections(sections) {
  const found = [];
  for (const wanted of SAMPLE_PINNED_PATHS) {
    const hit = sections.find((s) => s.path.length === wanted.length && s.path.every((p, i) => p === wanted[i]));
    if (!hit) return null;
    found.push(hit.index);
  }
  return found;
}

/** SAMPLE_TITLE + ' (2026-12-16 09:30:00)', from an ISO time, in UTC. Used after a title clash. */
export function sampleTitleWithTime(nowIso) {
  const stamp = new Date(nowIso).toISOString().slice(0, 19).replace('T', ' ');
  return `${SAMPLE_TITLE} (${stamp})`;
}

const SHARED_TYPES = ['global', 'collaboration', 'knowledge_base'];

/**
 * Which spaces to try, best first: the user's own personal space, then shared spaces in the
 * order given. Other people's personal spaces and system spaces are left out.
 * @param {Array<{ id: string, type: string, ownerId: string|null }>} spaces
 * @param {string} accountId
 * @returns {string[]} At most MAX_SPACE_TRIES space ids.
 */
export function rankSpaces(spaces, accountId) {
  const own = spaces.filter((s) => s.type === 'personal' && s.ownerId === accountId);
  const shared = spaces.filter((s) => SHARED_TYPES.includes(s.type));
  return [...own, ...shared].slice(0, MAX_SPACE_TRIES).map((s) => s.id);
}
