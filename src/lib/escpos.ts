/**
 * Gerador mínimo de comandos ESC/POS para impressoras térmicas de 58 mm
 * (32 colunas na fonte padrão). Só usa comandos que praticamente todas as
 * impressoras genéricas entendem.
 */

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export const LINE_WIDTH = 32;

/**
 * As impressoras genéricas usam tabelas de caracteres diferentes entre si, então
 * acentos sairiam como lixo. Removemos os acentos ("Pastel de Frango à Moda" →
 * "Pastel de Frango a Moda"), o que funciona em qualquer uma.
 */
export function toPrintable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7e\n]/g, '?');
}

export class EscPos {
  private bytes: number[] = [];

  init() {
    this.bytes.push(ESC, 0x40);
    return this;
  }

  align(a: 'left' | 'center' | 'right') {
    this.bytes.push(ESC, 0x61, a === 'left' ? 0 : a === 'center' ? 1 : 2);
    return this;
  }

  bold(on: boolean) {
    this.bytes.push(ESC, 0x45, on ? 1 : 0);
    return this;
  }

  /** Tamanho do texto: 1 = normal, 2 = dobro de largura e altura. */
  size(n: 1 | 2) {
    this.bytes.push(GS, 0x21, n === 2 ? 0x11 : 0x00);
    return this;
  }

  text(t: string) {
    for (const ch of toPrintable(t)) this.bytes.push(ch.charCodeAt(0));
    return this;
  }

  line(t = '') {
    return this.text(t).newline();
  }

  newline() {
    this.bytes.push(LF);
    return this;
  }

  separator(char = '-') {
    return this.line(char.repeat(LINE_WIDTH));
  }

  feed(lines: number) {
    this.bytes.push(ESC, 0x64, lines);
    return this;
  }

  /** Corte parcial. Impressoras sem guilhotina simplesmente ignoram. */
  cut() {
    this.bytes.push(GS, 0x56, 0x01);
    return this;
  }

  toBase64() {
    return bytesToBase64(this.bytes);
  }
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : B64[c & 63];
  }
  return out;
}
