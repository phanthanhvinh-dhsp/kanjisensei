// Fast Hepburn & Nihon-shiki Romaji -> Hiragana live converter (WaniKani-style)

const ROMAJI_TABLE: Record<string, string> = {
  // 4-char & 3-char clusters
  ltsu: 'っ', xtsu: 'っ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
  dya: 'ぢゃ', dyu: 'ぢゅ', dyo: 'ぢょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  shi: 'し', chi: 'ち', tsu: 'つ',
  ltu: 'っ', xtu: 'っ',
  lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ',
  xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ',
  // 2-char syllables
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を', nn: 'ん', "n'": 'ん',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  // 1-char vowels
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー',
};

const DOUBLE_CONSONANTS = new Set([
  'k', 'g', 's', 'z', 'j', 't', 'd', 'c', 'h', 'f', 'b', 'p', 'm', 'r', 'w',
]);

/**
 * Converts Romaji input live to Hiragana as the user types.
 * Keeps incomplete trailing Romaji intact so typing feels smooth.
 * Pass `finalize = true` on Submit to convert trailing standalone `n` to `ん`.
 */
export function convertRomajiToHiragana(input: string, finalize = false): string {
  const s = input.toLowerCase();
  let out = '';
  let i = 0;

  while (i < s.length) {
    // 1. Check double consonant -> small tsu (っ), e.g., kk, tt, pp, ss, tch -> っち
    if (
      i + 1 < s.length &&
      s[i] === s[i + 1] &&
      DOUBLE_CONSONANTS.has(s[i])
    ) {
      out += 'っ';
      i += 1;
      continue;
    }
    if (s.slice(i, i + 3) === 'tch') {
      out += 'っ';
      i += 1;
      continue;
    }

    // 2. Try longest match (4 -> 3 -> 2 -> 1)
    let matched = false;
    for (let len = 4; len >= 1; len--) {
      if (i + len > s.length) continue;
      const slice = s.slice(i, i + len);
      if (ROMAJI_TABLE[slice]) {
        out += ROMAJI_TABLE[slice];
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    // 3. Single 'n' followed by non-vowel / non-y / non-n (or at end when finalizing) -> ん
    if (s[i] === 'n') {
      const next = s[i + 1];
      if (!next) {
        out += finalize ? 'ん' : 'n';
        i += 1;
        continue;
      }
      if (!/[aiueoyn']/.test(next)) {
        out += 'ん';
        i += 1;
        continue;
      }
    }

    out += s[i];
    i += 1;
  }

  return out;
}

export function kataToHiragana(s: string): string {
  return (s || '').replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function normalizeJapaneseReading(raw: string): string {
  const finalized = convertRomajiToHiragana(raw.trim(), true);
  return kataToHiragana(finalized)
    .replace(/[\s\-‐・.．()（）〜～]/g, '')
    .trim();
}

export function normalizeVietnameseText(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
