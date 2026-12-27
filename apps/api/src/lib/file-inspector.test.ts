import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { inspectStoredFile } from "./file-inspector.js";

function buildMiniZip(files: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const compressed = zlib.deflateRawSync(file.content);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(file.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localParts.push(localHeader, nameBuf, compressed);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(8, 10);
    cdHeader.writeUInt32LE(compressed.length, 20);
    cdHeader.writeUInt32LE(file.content.length, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt32LE(offset, 42);
    cdParts.push(cdHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const cdSize = cdParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, ...cdParts, eocd]);
}

test("inspects txt, json, csv, zip, docx, and xlsx safely", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "adestek-inspect-"));
  try {
    const csvPath = path.join(dir, "data.csv");
    fs.writeFileSync(csvPath, "Order,Amount\n1001,250\n1002,490\n");
    const csvRes = inspectStoredFile(csvPath, "csv");
    assert.equal(csvRes.kind, "table");
    if (csvRes.kind === "table") {
      assert.deepEqual(csvRes.headers, ["Order", "Amount"]);
      assert.equal(csvRes.rows.length, 2);
    }

    const jsonPath = path.join(dir, "cfg.json");
    fs.writeFileSync(jsonPath, '{"ok":true,"count":3}');
    const jsonRes = inspectStoredFile(jsonPath, "json");
    assert.equal(jsonRes.kind, "json");
    if (jsonRes.kind === "json") {
      assert.match(jsonRes.content, /"ok": true/);
    }

    const zipPath = path.join(dir, "bundle.zip");
    fs.writeFileSync(
      zipPath,
      buildMiniZip([
        { name: "readme.txt", content: Buffer.from("hello world") },
        { name: "logs/app.log", content: Buffer.from("line1\nline2") },
      ])
    );
    const zipRes = inspectStoredFile(zipPath, "zip");
    assert.equal(zipRes.kind, "archive");
    if (zipRes.kind === "archive") {
      assert.equal(zipRes.totalEntries, 2);
      assert.equal(zipRes.entries[0].name, "readme.txt");
    }

    const docxPath = path.join(dir, "letter.docx");
    fs.writeFileSync(
      docxPath,
      buildMiniZip([
        {
          name: "word/document.xml",
          content: Buffer.from(
            "<w:document><w:body><w:p><w:r><w:t>Merhaba A-Destek</w:t></w:r></w:p></w:body></w:document>"
          ),
        },
      ])
    );
    const docxRes = inspectStoredFile(docxPath, "docx");
    assert.equal(docxRes.kind, "document");
    if (docxRes.kind === "document") {
      assert.deepEqual(docxRes.paragraphs, ["Merhaba A-Destek"]);
    }

    const xlsxPath = path.join(dir, "sheet.xlsx");
    fs.writeFileSync(
      xlsxPath,
      buildMiniZip([
        {
          name: "xl/sharedStrings.xml",
          content: Buffer.from(
            "<sst><si><t>Product</t></si><si><t>Price</t></si><si><t>Pro Plan</t></si></sst>"
          ),
        },
        {
          name: "xl/worksheets/sheet1.xml",
          content: Buffer.from(
            '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row><c r="A2" t="s"><v>2</v></c><c r="B2"><v>199</v></c></row></sheetData></worksheet>'
          ),
        },
      ])
    );
    const xlsxRes = inspectStoredFile(xlsxPath, "xlsx");
    assert.equal(xlsxRes.kind, "table");
    if (xlsxRes.kind === "table") {
      assert.deepEqual(xlsxRes.headers, ["Product", "Price"]);
      assert.deepEqual(xlsxRes.rows[0], ["Pro Plan", "199"]);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
