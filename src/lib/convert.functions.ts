import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({
  fileData: z.string().min(10), // data URL
  mimeType: z.string().min(1),
  fileName: z.string().optional(),
});

const SYSTEM_PROMPT = `You are a medical document digitization assistant. You receive a scanned medical document (image or PDF) — prescriptions, lab reports, clinic letterheads, referral forms, etc.

Convert it into a SINGLE self-contained HTML document that visually replicates the original as closely as possible:
- Preserve layout, alignment, columns, tables, signatures area, header/footer, stamps area.
- Preserve the COLOR PALETTE of the original (header bars, accents, logo colors, table shading). Use inline CSS / <style> only — no external assets.
- Reproduce any WATERMARK from the original (e.g. clinic name, "COPY", "ORIGINAL", caduceus symbol, faint logo behind the text). Implement it as a CSS watermark: a large, semi-transparent (opacity ~0.12), rotated (-30deg) absolutely-positioned element centered behind the content. The .doc wrapper must be position:relative and the watermark must be position:absolute, inset:0, display flex centered, pointer-events:none, z-index:0, with the real content on z-index:1. Match the watermark color to the original (often grey, faint blue or the primary brand color). If the original has no visible watermark, do NOT invent one.
- Use real text content extracted via OCR. If something is illegible, write a short bracketed placeholder like [illegible].
- Use semantic, EDITABLE HTML: <h1>, <h2>, <p>, <table>, <ul>, <div>. Avoid <img> unless absolutely required for a logo (you may skip the logo and leave a styled placeholder div with the clinic name).
- Wrap the whole document in <div class="doc" style="position:relative; ..."> with A4-like proportions, padding ~48px, white background, dark text. Place the watermark (if any) as the first child inside .doc.
- Make every field that a doctor would normally fill in (patient name, date, age, diagnosis, medications, dosage, signature line) a clearly editable block.

Return ONLY the raw HTML starting with <div class="doc". No markdown fences, no explanation.`;

export const convertDocument = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured. Missing LOVABLE_API_KEY.");

    const isPdf = data.mimeType === "application/pdf";
    const userContent: any[] = [
      {
        type: "text",
        text: "Convert this medical document to an editable HTML template that preserves the visual design and colors. Extract all text via OCR.",
      },
    ];

    if (isPdf) {
      userContent.push({
        type: "file",
        file: {
          filename: data.fileName || "document.pdf",
          file_data: data.fileData,
        },
      });
    } else {
      userContent.push({
        type: "image_url",
        image_url: { url: data.fileData },
      });
    }

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rate limit reached. Please wait a moment and try again.");
      if (res.status === 402) throw new Error("AI credits exhausted. Please add credits to continue.");
      throw new Error(`AI request failed: ${res.status} ${text.slice(0, 200)}`);
    }

    const json = await res.json();
    let html: string = json?.choices?.[0]?.message?.content ?? "";
    html = html.trim();
    // Strip accidental code fences
    html = html.replace(/```(?:html)?/gi, "").replace(/```/g, "").trim();
    // Extract from first '<' to last '>' to tolerate prose around the HTML
    const first = html.indexOf("<");
    const last = html.lastIndexOf(">");
    if (first === -1 || last === -1 || last <= first) {
      throw new Error("The AI couldn't read this document clearly. Try a sharper image or a clearer PDF.");
    }
    html = html.slice(first, last + 1);
    return { html };
  });