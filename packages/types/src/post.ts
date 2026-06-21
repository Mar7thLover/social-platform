/**
 * Content unit kinds.
 *
 * - note:    short post           -> ActivityPub `Note`
 * - article: long-form Markdown   -> ActivityPub `Article`
 */
export const POST_TYPES = ['note', 'article'] as const;

export type PostType = (typeof POST_TYPES)[number];

/** Source format stored for a post body. We persist source + rendered HTML. */
export const CONTENT_FORMATS = ['plain', 'markdown'] as const;

export type ContentFormat = (typeof CONTENT_FORMATS)[number];
