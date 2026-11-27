// pdf-parse's package entry has a debug block that breaks under ESM, so we import the library file directly.
import pdfParse from "pdf-parse/lib/pdf-parse.js";

// Real PDFs start with "%PDF-". Checking the bytes is safer than trusting the browser's MIME type.
export const isPdfBuffer = (buffer) =>
  Boolean(buffer) && buffer.length > 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";

// Extract plain text so the PDF's contents become searchable. Never throws: scanned PDFs just return "".
//
// pdf-parse bundles an old copy of pdf.js that sometimes rejects a perfectly valid file with
// "bad XRef entry" on its first attempts inside a fresh process, and then works. We pick the newest
// bundled version (v2.0.550) and simply try again a couple of times before giving up.
export async function extractPdfText(buffer, maxChars = 200000) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const data = await pdfParse(buffer, { version: "v2.0.550" });
      const text = String(data.text || "").replace(/\s+/g, " ").trim();
      if (text || attempt === 3) return text.slice(0, maxChars);
    } catch (error) {
      lastError = error;
    }
  }
  console.warn("PDF text extraction failed:", lastError?.message || "no text found");
  return "";
}
