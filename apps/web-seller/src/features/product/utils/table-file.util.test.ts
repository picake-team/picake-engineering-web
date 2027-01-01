// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { TableFileError, parseCsv, readTables } from "./table-file.util";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const xlsx = (files: Record<string, string>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)])));

describe("parseCsv", () => {
  it("따옴표 안의 쉼표·줄바꿈·따옴표는 글자로 읽는다", () => {
    expect(parseCsv('이름,값\r\n"맛, 필링","첫 줄\n""둘째"" 줄"\r\n')).toEqual([
      ["이름", "값"],
      ["맛, 필링", '첫 줄\n"둘째" 줄'],
    ]);
  });

  it("빈 칸과 줄바꿈 없이 끝나는 마지막 줄도 읽는다", () => {
    expect(parseCsv("a,,c\n,b,")).toEqual([
      ["a", "", "c"],
      ["", "b", ""],
    ]);
  });
});

describe("readTables — CSV", () => {
  it("UTF-8(BOM 포함)과 한국 엑셀의 CP949를 모두 읽는다", () => {
    expect(readTables(strToU8("\ufeff상품명,판매가"))).toEqual([[["상품명", "판매가"]]]);
    // "상품명,가"를 CP949로 저장한 것
    const cp949 = new Uint8Array([0xbb, 0xf3, 0xc7, 0xb0, 0xb8, 0xed, 0x2c, 0xb0, 0xa1]);
    expect(readTables(cp949)).toEqual([[["상품명", "가"]]]);
  });
});

describe("readTables — .xlsx", () => {
  it("공유 글자·칸에 적힌 글자·숫자를 읽고, 건너뛴 칸은 비운다", () => {
    const file = xlsx({
      "xl/sharedStrings.xml": `<sst ${NS}><si><t>상품명</t></si><si><r><t>판매</t></r><r><t>가</t></r></si></sst>`,
      "xl/worksheets/sheet1.xml": `<worksheet ${NS}><sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
        <row r="2"><c r="A2" t="inlineStr"><is><t>떡케이크</t></is></c><c r="C2"><v>45000</v></c></row>
      </sheetData></worksheet>`,
      "xl/styles.xml": `<styleSheet ${NS}/>`,
    });
    expect(readTables(file)).toEqual([
      [
        ["상품명", "", "판매가"],
        ["떡케이크", "", "45000"],
      ],
    ]);
  });

  it("지수로 적힌 긴 번호는 번호 그대로, 이름 앞에 x:가 붙은 파일도 읽는다", () => {
    const file = xlsx({
      "xl/worksheets/sheet1.xml": `<x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:sheetData>
        <x:row><x:c><x:v>1.0123456789E10</x:v></x:c><x:c t="str"><x:v>글</x:v></x:c></x:row>
      </x:sheetData></x:worksheet>`,
    });
    expect(readTables(file)).toEqual([[["10123456789", "글"]]]);
  });

  it("옛 .xls·비밀번호 파일, 깨진 파일은 까닭을 알린다", () => {
    expect(() => readTables(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]))).toThrow(TableFileError);
    expect(() => readTables(new Uint8Array([0x50, 0x4b, 3, 4, 9, 9]))).toThrow(
      "파일이 깨져 있어요",
    );
  });
});
