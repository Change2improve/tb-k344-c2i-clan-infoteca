/** Pure text formatter. No browser, game, network or storage dependencies. */
export type CountUnit = 'utf16' | 'codepoint';
export interface TextProfile {
  readonly replacements: Readonly<Record<string, string>>;
  readonly suspicious: (character: string) => boolean;
}
export interface FormatOptions {
  readonly limit: number;
  readonly numberMessages: boolean;
  readonly normalize: boolean;
  readonly countUnit?: CountUnit;
  readonly profile?: TextProfile;
}
export interface Change { readonly from: string; readonly to: string; readonly count: number }
export interface CharacterWarning { readonly character: string; readonly count: number }
export interface FormatResult {
  readonly inputCount: number;
  readonly normalizedCount: number;
  readonly text: string;
  readonly changes: readonly Change[];
  readonly warnings: readonly CharacterWarning[];
  readonly messages: readonly { readonly text: string; readonly body: string; readonly count: number }[];
  readonly splitWithinWord: boolean;
}
export const PLAIN_CHAT_PROFILE: TextProfile = {
  replacements: Object.freeze({
    '\u00a0': ' ', '\u202f': ' ', '\u2007': ' ', '\t': ' ',
    '\u200b': '', '\ufeff': '', '\u00ad': '', '\u2060': '',
    '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"',
    '\u2013': '-', '\u2014': '-', '\u2212': '-', '\u2026': '...',
    '\u2192': '->', '\u2190': '<-', '\u2022': '-', '\u2028': '\n', '\u2029': '\n\n',
  }),
  // Heuristic, not a game character whitelist. Preserve accents and common Latin punctuation.
  // Flag symbols, control characters, joiners and non-Latin characters for manual review.
  suspicious: c => !/^[\p{Script=Latin}\p{M}\p{N}\x20-\x7e\n¡¿«»ºª°€£]$/u.test(c)
    || /[\p{Cc}\p{Cf}]/u.test(c) && c !== '\n',
};
export function countText(text: string, unit: CountUnit = 'utf16'): number {
  return unit === 'utf16' ? text.length : Array.from(text).length;
}

export function prepareText(input: string, normalize = true, profile = PLAIN_CHAT_PROFILE) {
  const changeMap = new Map<string, {from: string; to: string; count: number}>();
  function note(from: string, to: string) {
    const key = JSON.stringify([from,to]);
    const entry = changeMap.get(key);
    if (entry) entry.count++;
    else changeMap.set(key,{from,to,count:1});
  }
  // Normalize line endings for consistent multiline browser input.
  let text = input.replace(/\r\n|\r/g, x => { note(x, '\n'); return '\n'; });
  if (normalize) {
    text = Array.from(text, c => {
      if (!Object.hasOwn(profile.replacements,c)) return c;
      const replacement = profile.replacements[c];
      if (replacement !== c) note(c,replacement);
      return replacement;
    }).join('');
  }
  const warningMap = new Map<string,number>();
  for (const c of text) {
    if (profile.suspicious(c) || Object.hasOwn(profile.replacements,c) && profile.replacements[c] !== c) {
      warningMap.set(c,(warningMap.get(c)??0)+1);
    }
  }
  return {text, changes:[...changeMap.values()], warnings:[...warningMap].map(([character,count])=>({character,count}))};
}

/** Split on grapheme boundaries, preferring paragraphs, then lines, then whitespace.
 * Every character of prepared text is preserved in the message bodies, in order.
 */
function divide(text: string, capacity: number, unit: CountUnit) {
  if (capacity < 1) throw new RangeError('LIMIT_TOO_SMALL');
  const graphemes = [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(x=>x.segment);
  const sizes = graphemes.map(g=>countText(g,unit));
  const parts: string[] = [];
  let start=0, splitWithinWord=false;
  while (start<graphemes.length) {
    let end=start, length=0, paragraph=-1, line=-1, space=-1, anySpace=-1;
    while(end<graphemes.length && length+sizes[end]<=capacity) {
      length+=sizes[end]; end++;
      const last=graphemes[end-1];
      // Prefer a natural boundary in the latter half of usable space.
      if(/^\s+$/u.test(last)) anySpace=end;
      if(length >= capacity/2) {
        if(last==='\n' && graphemes[end-2]==='\n') paragraph=end;
        if(last==='\n') line=end;
        if(/^\s+$/u.test(last)) space=end;
      }
    }
    if(end===start) throw new RangeError('GRAPHEME_TOO_LONG');
    if(end<graphemes.length) {
      const chosen=paragraph>start ? paragraph : line>start ? line : space>start ? space : anySpace>start ? anySpace : end;
      if(chosen===end && !/\s$/u.test(graphemes[end-1]) && !/^\s/u.test(graphemes[end])) splitWithinWord=true;
      end=chosen;
    }
    parts.push(graphemes.slice(start,end).join(''));
    start=end;
  }
  return {parts, splitWithinWord};
}
function header(index: number, total: number) { return '['+index+'/'+total+']\n'; }

export function formatText(input: string, options: FormatOptions): FormatResult {
  const {limit,numberMessages,normalize,profile=PLAIN_CHAT_PROFILE,countUnit:unit='utf16'}=options;
  if (!Number.isSafeInteger(limit)||limit<1||limit>10000) throw new RangeError('INVALID_LIMIT');
  if (unit!=='utf16' && unit!=='codepoint') throw new RangeError('INVALID_UNIT');
  const prepared=prepareText(input,normalize,profile);
  const result={inputCount:countText(input,unit),normalizedCount:countText(prepared.text,unit),...prepared};
  if (!prepared.text.trim()) return {...result,messages:[],splitWithinWord:false};
  let {parts,splitWithinWord}=divide(prepared.text,limit,unit);
  if(numberMessages && parts.length>1) {
    // Re-evaluate only when the header width grows (9->10, 99->100, etc).
    // Reserve the largest possible header for every message, including both numbers.
    let width=String(parts.length).length;
    for(;;) {
      const reserve=2*width+4;
      ({parts,splitWithinWord}=divide(prepared.text,limit-reserve,unit));
      const nextWidth=String(parts.length).length;
      if(nextWidth<=width) break;
      width=nextWidth;
    }
  }
  const messages=parts.map((body,i)=>{
    const text=numberMessages && parts.length>1?header(i+1,parts.length)+body:body;
    const count=countText(text,unit);
    if(count>limit) throw new Error('INTERNAL_LIMIT');
    return {text,body,count};
  });
  return {...result,messages,splitWithinWord};
}
