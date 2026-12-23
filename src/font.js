// 5x7 bitmap font. Each glyph is five column bytes, lowest bit at the top.
const HEX = {
  '!': '00005F0000', '"': '0007000700', '%': '2313086462', '&': '3649552250', "'": '0005030000',
  '(': '001C224100', ')': '0041221C00', '*': '14083E0814', '+': '08083E0808', ',': '0050300000',
  '-': '0808080808', '.': '0060600000', '/': '2010080402', ':': '0036360000', ';': '0056360000',
  '?': '0201510906',
  0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10',
  5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E',
  A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941',
  F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01',
  K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E',
  P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101',
  U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807',
  Z: '6151494543',
  a: '2054545478', b: '7F48444438', c: '3844444420', d: '384444487F', e: '3854545418',
  f: '087E090102', g: '18A4A4A47C', h: '7F08040478', i: '00447D4000', j: '2040443D00',
  k: '7F10284400', l: '00417F4000', m: '7C04180478', n: '7C08040478', o: '3844444438',
  p: 'FC24242418', q: '18242424FC', r: '7C08040408', s: '4854545420', t: '043F444020',
  u: '3C4040207C', v: '1C2040201C', w: '3C4030403C', x: '4428102844', y: '1CA0A0A07C',
  z: '4464544C44',
  à: '2055565478', è: '3855565418', é: '3854565518', ì: '00457E4000', ò: '3845464438',
  ù: '3C4142207C', È: '7C55565444',
};

const GLYPHS = new Map([[' ', [0, 0, 0]]]);
for (const [char, hex] of Object.entries(HEX)) {
  const columns = hex.match(/../g).map((h) => parseInt(h, 16));
  while (columns[0] === 0) columns.shift();
  while (columns.at(-1) === 0) columns.pop();
  GLYPHS.set(char, columns);
}

export const LINE_HEIGHT = 10;
export const hasGlyph = (char) => GLYPHS.has(char);
export const glyph = (char) => GLYPHS.get(char) ?? GLYPHS.get('?');

export function textWidth(text) {
  let width = 0;
  for (const char of text) width += glyph(char).length + 1;
  return Math.max(0, width - 1);
}

export function wrapText(text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
