/**
 * 엑셀(.xlsx)·CSV 파일을 표(글자 칸)로 읽는다. 파일은 이 화면에서만 읽고 서버에 보내지 않는다.
 * .xlsx는 압축을 푼 XML에서 글자만 꺼낸다(서식·수식은 보지 않음). 한국 엑셀이 저장한 CSV는 UTF-8이 아니라 CP949일 수 있다.
 */
import { strFromU8, unzipSync } from "fflate";

export type TableRows = string[][];

/** 사장님에게 그대로 보여 줄 이유 */
export class TableFileError extends Error {}

const startsWith = (bytes: Uint8Array, signature: number[]) =>
  signature.every((byte, i) => bytes[i] === byte);
/** .xlsx(압축 파일) */
const ZIP = [0x50, 0x4b];
/** 옛 .xls, 또는 비밀번호를 건 .xlsx */
const OLE = [0xd0, 0xcf, 0x11, 0xe0];

/** 쉼표로 나눈 글을 표로. 따옴표 안의 쉼표·줄바꿈은 글자로 본다 */
export function parseCsv(text: string): TableRows {
  const rows: TableRows = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && !cell) quoted = true;
    else if (char === ",") endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  if (cell || row.length > 0) endRow();
  return rows;
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("euc-kr").decode(bytes);
  }
}

// 만든 프로그램에 따라 이름 앞에 "x:"가 붙어 이름공간은 보지 않는다
const elements = (node: Document | Element, name: string) =>
  Array.from(node.getElementsByTagNameNS("*", name));
const textOf = (node: Element) =>
  elements(node, "t")
    .map((t) => t.textContent ?? "")
    .join("");

/** "C7" → 2 */
const columnOf = (ref: string) =>
  [...ref.replace(/\d/g, "")].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;

function cellText(cell: Element, sharedTexts: string[]): string {
  const type = cell.getAttribute("t");
  if (type === "inlineStr") return textOf(cell);
  const value = elements(cell, "v")[0]?.textContent ?? "";
  if (type === "s") return sharedTexts[Number(value)] ?? "";
  // 긴 번호가 "1.0123E+10"으로 적혀 있어도 번호 그대로
  return type || !value || Number.isNaN(Number(value)) ? value : String(Number(value));
}

function readXlsx(bytes: Uint8Array): TableRows[] {
  const files = unzipSync(bytes, {
    filter: ({ name }) => /^xl\/(worksheets\/[^/]+|sharedStrings)\.xml$/.test(name),
  });
  const parse = (name: string) =>
    new DOMParser().parseFromString(strFromU8(files[name]), "application/xml");
  const { "xl/sharedStrings.xml": shared, ...sheets } = files;
  const sharedTexts = shared ? elements(parse("xl/sharedStrings.xml"), "si").map(textOf) : [];
  return Object.keys(sheets)
    .sort()
    .map((name) =>
      elements(parse(name), "row").map((row) => {
        const cells: string[] = [];
        elements(row, "c").forEach((cell, i) => {
          const ref = cell.getAttribute("r");
          cells[ref ? columnOf(ref) : i] = cellText(cell, sharedTexts);
        });
        return Array.from(cells, (text) => text ?? "");
      }),
    );
}

/** 파일 안의 표들(.xlsx는 시트마다 하나, CSV는 하나) */
export function readTables(bytes: Uint8Array): TableRows[] {
  if (startsWith(bytes, OLE)) {
    throw new TableFileError(
      "이 엑셀 파일은 열 수 없어요. 비밀번호를 풀고 .xlsx로 다시 저장해 올려 주세요",
    );
  }
  if (!startsWith(bytes, ZIP)) return [parseCsv(decodeText(bytes))];
  try {
    return readXlsx(bytes);
  } catch {
    throw new TableFileError("파일이 깨져 있어요. 엑셀에서 다시 저장해 올려 주세요");
  }
}
