export interface PerformCleanOptions {
  aggressive?: boolean;
}

export interface CleanStats {
  nbspCount: number;
  narrowNbspCount: number;
  zeroWidthCount: number;
  bomCount: number;
  bidiCount: number;
  otherInvisibleCount: number;
  exoticSpaceCount: number;
  formatControlCount: number;
  tagCharCount: number;
  suppVariationSelectorCount: number;
  reservedIgnorableCount: number;
  noncharacterCount: number;
  confusableCount: number;
  totalCleaned: number;
}

const ZERO_WIDTH: ReadonlySet<number> = new Set([0x200B, 0x200C, 0x200D]);
const BIDI: ReadonlySet<number> = new Set([0x061C, 0x200E, 0x200F]);
const OTHER_INVISIBLE: ReadonlySet<number> = new Set([0x00AD, 0x2060, 0x180E]);
const EXOTIC_SPACES: ReadonlySet<number> = new Set([
  0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200A, 0x205F, 0x3000,
]);

function isExoticSpace(cp: number): boolean { return EXOTIC_SPACES.has(cp); }

function isFormatControl(cp: number): boolean {
  if (cp === 0x034F || cp === 0x115F || cp === 0x1160 || cp === 0x17B4 || cp === 0x17B5 || cp === 0x180F || cp === 0x3164 || cp === 0xFFA0) return true;
  if (cp >= 0x180B && cp <= 0x180D) return true;
  if (cp >= 0x202A && cp <= 0x202E) return true;
  if (cp >= 0x2061 && cp <= 0x2064) return true;
  if (cp >= 0x2066 && cp <= 0x2069) return true;
  if (cp >= 0x206A && cp <= 0x206F) return true;
  if (cp >= 0xFE00 && cp <= 0xFE0F) return true;
  if (cp >= 0xFFF9 && cp <= 0xFFFB) return true;
  return false;
}

function isTagChar(cp: number): boolean { return cp >= 0xE0001 && cp <= 0xE007F; }
function isSuppVS(cp: number): boolean { return cp >= 0xE0100 && cp <= 0xE01EF; }
function isReservedIgnorable(cp: number): boolean {
  if (cp === 0x2065 || cp === 0xE0000) return true;
  if (cp >= 0xFFF0 && cp <= 0xFFF8) return true;
  if (cp >= 0xE0080 && cp <= 0xE00FF) return true;
  if (cp >= 0xE01F0 && cp <= 0xE0FFF) return true;
  return false;
}

const NONCHARACTERS: ReadonlySet<number> = (() => {
  const s = new Set<number>();
  for (let cp = 0xFDD0; cp <= 0xFDEF; cp++) s.add(cp);
  for (let plane = 0; plane <= 0x10; plane++) {
    s.add((plane << 16) | 0xFFFE);
    s.add((plane << 16) | 0xFFFF);
  }
  return s;
})();

const CONFUSABLES: ReadonlyMap<number, string> = new Map([
  [0x0410, "A"], [0x0412, "B"], [0x0415, "E"], [0x041A, "K"], [0x041C, "M"],
  [0x041D, "H"], [0x041E, "O"], [0x0420, "P"], [0x0421, "C"], [0x0422, "T"],
  [0x0425, "X"], [0x0430, "a"], [0x0435, "e"], [0x043E, "o"], [0x0440, "p"],
  [0x0441, "c"], [0x0443, "y"], [0x0445, "x"], [0x0456, "i"],
  [0xFF21, "A"], [0xFF22, "B"], [0xFF23, "C"], [0xFF24, "D"], [0xFF25, "E"],
  [0xFF26, "F"], [0xFF27, "G"], [0xFF28, "H"], [0xFF29, "I"], [0xFF2A, "J"],
  [0xFF2B, "K"], [0xFF2C, "L"], [0xFF2D, "M"], [0xFF2E, "N"], [0xFF2F, "O"],
  [0xFF30, "P"], [0xFF31, "Q"], [0xFF32, "R"], [0xFF33, "S"], [0xFF34, "T"],
  [0xFF35, "U"], [0xFF36, "V"], [0xFF37, "W"], [0xFF38, "X"], [0xFF39, "Y"],
  [0xFF3A, "Z"], [0xFF41, "a"], [0xFF42, "b"], [0xFF43, "c"], [0xFF44, "d"],
  [0xFF45, "e"], [0xFF46, "f"], [0xFF47, "g"], [0xFF48, "h"], [0xFF49, "i"],
  [0xFF4A, "j"], [0xFF4B, "k"], [0xFF4C, "l"], [0xFF4D, "m"], [0xFF4E, "n"],
  [0xFF4F, "o"], [0xFF50, "p"], [0xFF51, "q"], [0xFF52, "r"], [0xFF53, "s"],
  [0xFF54, "t"], [0xFF55, "u"], [0xFF56, "v"], [0xFF57, "w"], [0xFF58, "x"],
  [0xFF59, "y"], [0xFF5A, "z"],
]);

/** Nettoyage complet des caracteres invisibles (Layer A). 100% local. */
export function performClean(inputText: string, options?: PerformCleanOptions): { cleanedText: string; stats: CleanStats } {
  const aggressive = options?.aggressive === true;
  const counts: CleanStats = {
    nbspCount: 0, narrowNbspCount: 0, zeroWidthCount: 0, bomCount: 0, bidiCount: 0,
    otherInvisibleCount: 0, exoticSpaceCount: 0, formatControlCount: 0, tagCharCount: 0,
    suppVariationSelectorCount: 0, reservedIgnorableCount: 0, noncharacterCount: 0,
    confusableCount: 0, totalCleaned: 0,
  };
  const chars = Array.from(inputText);
  let out = "";
  for (const ch of chars) {
    const cp = ch.codePointAt(0)!;
    let handled = false;
    if (cp === 0x00A0) { counts.nbspCount++; handled = true; }
    else if (cp === 0x202F) { counts.narrowNbspCount++; handled = true; }
    else if (isExoticSpace(cp)) { counts.exoticSpaceCount++; handled = true; }
    else if (ZERO_WIDTH.has(cp)) { counts.zeroWidthCount++; handled = true; }
    else if (cp === 0xFEFF) { counts.bomCount++; handled = true; }
    else if (BIDI.has(cp)) { counts.bidiCount++; handled = true; }
    else if (OTHER_INVISIBLE.has(cp)) { counts.otherInvisibleCount++; handled = true; }
    else if (isFormatControl(cp)) { counts.formatControlCount++; handled = true; }
    else if (isTagChar(cp)) { counts.tagCharCount++; handled = true; }
    else if (isSuppVS(cp)) { counts.suppVariationSelectorCount++; handled = true; }
    else if (isReservedIgnorable(cp)) { counts.reservedIgnorableCount++; handled = true; }
    else if (NONCHARACTERS.has(cp)) { counts.noncharacterCount++; handled = true; }
    else if (aggressive) {
      const repl = CONFUSABLES.get(cp);
      if (repl !== undefined) { counts.confusableCount++; out += repl; handled = true; }
    }
    if (handled && !(aggressive && CONFUSABLES.has(cp))) {
      out += " ";
    } else if (!handled) {
      out += ch;
    }
  }
  counts.totalCleaned = counts.nbspCount + counts.narrowNbspCount + counts.zeroWidthCount + counts.bomCount +
    counts.bidiCount + counts.otherInvisibleCount + counts.exoticSpaceCount + counts.formatControlCount +
    counts.tagCharCount + counts.suppVariationSelectorCount + counts.reservedIgnorableCount +
    counts.noncharacterCount + counts.confusableCount;
  return { cleanedText: out, stats: counts };
}
