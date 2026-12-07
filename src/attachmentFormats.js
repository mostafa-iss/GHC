import { unzipSync } from "fflate";

export const officeTypes = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const extensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  ...Object.fromEntries(
    Object.entries(officeTypes).map(([ext, mime]) => [mime, ext]),
  ),
};
export const attachmentAccept = [
  ...Object.keys(extensions),
  ...Object.keys(officeTypes).map((ext) => "." + ext),
].join(",");

export function officeExtension(name = "") {
  const ext = name.split(".").pop().toLowerCase();
  return name.includes(".") && Object.hasOwn(officeTypes, ext) ? ext : "";
}

export function attachmentFormat(file) {
  const office = officeExtension(file.name);
  if (office) return { ext: office, mime: officeTypes[office] };
  const ext = Object.hasOwn(extensions, file.type) && extensions[file.type];
  if (!ext || Object.hasOwn(officeTypes, ext))
    throw Error("المرفقات المدعومة: Excel وWord وPDF وصور JPG وPNG وWebP");
  return { ext, mime: file.type };
}

// Inspect package entry names without inflating any embedded worksheet or document.
export function verifyOffice(bytes, ext) {
  if (ext === "xls") {
    if (
      [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every(
        (v, i) => bytes[i] === v,
      )
    )
      return officeTypes.xls;
  } else {
    const names = new Set();
    try {
      unzipSync(bytes, {
        filter(entry) {
          names.add(entry.name);
          return false;
        },
      });
    } catch {
      names.clear();
    }
    if (
      names.has("[Content_Types].xml") &&
      names.has(ext === "xlsx" ? "xl/workbook.xml" : "word/document.xml")
    )
      return officeTypes[ext];
  }
  throw Error("محتوى الملف لا يطابق صيغة " + ext.toUpperCase());
}
