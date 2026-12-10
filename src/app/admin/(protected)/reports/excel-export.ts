import type { ReportResult } from "./actions";

function excelColumn(index: number) {
  let column = "";
  let number = index + 1;
  while (number > 0) {
    const remainder = (number - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    number = Math.floor((number - 1) / 26);
  }
  return column;
}

function excelCell(address: string, value: string | number, style = 0) {
  const styleAttribute = style ? ` s="${style}"` : "";
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<c r="${address}"${styleAttribute} t="n"><v>${value}</v></c>`;
  }
  const text = String(value ?? "");
  const currency = text.match(/^₹\s*([\d,]+(?:\.\d{1,2})?)$/);
  if (currency) {
    return `<c r="${address}" s="4" t="n"><v>${Number(currency[1].replaceAll(",", ""))}</v></c>`;
  }
  const safeText = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
  return `<c r="${address}"${styleAttribute} t="inlineStr"><is><t xml:space="preserve">${safeText}</t></is></c>`;
}

function excelWorksheet(
  rows: (string | number)[][],
  columnWidths: number[],
  options: { frozenRows?: number; filterRow?: number } = {},
) {
  const sheetRows = rows.map((row, rowIndex) => {
    const rowNumber = rowIndex + 1;
    const cells = row
      .map((value, columnIndex) => {
        const style =
          rowNumber === 1
            ? 1
            : rowNumber === 2
              ? 2
              : rowNumber === options.filterRow
                ? 3
                : /amount|total|paid|balance|rate|credit|proceeds|salary|deduction/i.test(
                      String(
                        rows[options.filterRow ? options.filterRow - 1 : 0]?.[
                          columnIndex
                        ] ?? "",
                      ),
                    )
                  ? 4
                  : 0;
        return excelCell(`${excelColumn(columnIndex)}${rowNumber}`, value, style);
      })
      .join("");
    const height =
      rowNumber === 1
        ? ' ht="26" customHeight="1"'
        : rowNumber === options.filterRow
          ? ' ht="32" customHeight="1"'
          : "";
    return `<row r="${rowNumber}"${height}>${cells}</row>`;
  }).join("");
  const columns = columnWidths.length
    ? `<cols>${columnWidths
        .map(
          (width, index) =>
            `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
        )
        .join("")}</cols>`
    : "";
  const lastColumn = excelColumn(Math.max(0, columnWidths.length - 1));
  const lastRow = Math.max(1, rows.length);
  const pane = options.frozenRows
    ? `<pane ySplit="${options.frozenRows}" topLeftCell="A${options.frozenRows + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${options.frozenRows + 1}" sqref="A${options.frozenRows + 1}"/>`
    : `<selection activeCell="A1" sqref="A1"/>`;
  const filter = options.filterRow
    ? `<autoFilter ref="A${options.filterRow}:${lastColumn}${options.filterRow}"/>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/>${columns}<sheetData>${sheetRows}</sheetData>${filter}<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
}

export async function createReportWorkbook(result: ReportResult) {
  const { strToU8, zipSync } = await import("fflate");
  const period =
    result.filters.from || result.filters.to
      ? `${result.filters.from || "Beginning"} to ${result.filters.to || "Present"}`
      : "All available records";
  const rows: (string | number)[][] = [
    ["NEXLITE WIRES & CABLES"],
    [result.title],
    ["Generated", new Date(result.generatedAt).toLocaleString("en-IN")],
    ["Reporting period", period],
    [],
    result.columns,
    ...result.rows,
  ];
  const widths = result.columns.map((column, index) =>
    Math.min(
      42,
      Math.max(
        14,
        column.length + 2,
        ...result.rows
          .slice(0, 200)
          .map((row) => String(row[index] ?? "").length + 2),
      ),
    ),
  );
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    "xl/workbook.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Detailed records" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    ),
    "xl/styles.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0.00;[Red]-&quot;₹&quot;#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Aptos"/></font><font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Aptos Display"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Aptos"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF312E81"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4338CA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      excelWorksheet(rows, widths, { frozenRows: 6, filterRow: 6 }),
    ),
  });
}
