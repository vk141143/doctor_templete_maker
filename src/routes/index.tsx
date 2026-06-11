import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Upload, FileText, Download, Loader2, Sparkles, Stethoscope, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { convertDocument } from "@/lib/convert.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediScan — Turn medical documents into editable templates" },
      { name: "description", content: "Upload a prescription, lab report or letterhead. Our AI converts it into a fully editable template you can edit and download in seconds." },
      { property: "og:title", content: "MediScan — AI medical document digitizer" },
      { property: "og:description", content: "Upload an image or PDF. Get an editable template that preserves the original colors and layout." },
    ],
  }),
  component: Index,
});

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Index() {
  const convert = useServerFn(convertDocument);
  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!file) return;
    const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      toast.error("Please upload a PNG, JPG, WEBP or PDF file.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File is too large. Max 15 MB.");
      return;
    }
    setLoading(true);
    setFileName(file.name);
    try {
      const dataUrl = await fileToDataUrl(file);
      const result = await convert({
        data: { fileData: dataUrl, mimeType: file.type, fileName: file.name },
      });
      setHtml(result.html);
      toast.success("Template ready — click anywhere to edit.");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Conversion failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function download() {
    const content = editorRef.current?.innerHTML ?? html ?? "";
    const doc = `<!doctype html><html><head><meta charset="utf-8"><title>${fileName || "document"}</title><style>body{font-family:system-ui,sans-serif;background:#f5f5f5;margin:0;padding:24px;display:flex;justify-content:center}@media print{body{background:white;padding:0}}</style></head><body>${content}</body></html>`;
    const blob = new Blob([doc], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (fileName?.replace(/\.[^.]+$/, "") || "template") + ".html";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded. Open the file and use your browser's Print → Save as PDF.");
  }

  function printDoc() {
    const content = editorRef.current?.innerHTML ?? html ?? "";
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${fileName || "document"}</title><style>body{margin:0;padding:0;display:flex;justify-content:center;background:white}</style></head><body>${content}<script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  }

  function reset() {
    setHtml(null);
    setFileName("");
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--gradient-soft)" }}>
      <Toaster richColors position="top-center" />

      <header className="border-b border-border/60 bg-background/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground" style={{ background: "var(--gradient-hero)" }}>
              <Stethoscope className="h-5 w-5" />
            </div>
            <div className="font-semibold tracking-tight">MediScan</div>
          </div>
          <div className="hidden text-sm text-muted-foreground sm:flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI-powered document digitizer
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        {!html && !loading && (
          <section className="text-center">
            <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              Turn any medical document into an{" "}
              <span style={{ background: "var(--gradient-hero)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                editable template
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground">
              Upload a prescription, lab report or clinic letterhead — image or PDF.
              We recreate it with the original colors and layout, ready for you to edit and download.
            </p>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
              onClick={() => inputRef.current?.click()}
              className={`mx-auto mt-10 max-w-2xl cursor-pointer rounded-2xl border-2 border-dashed p-12 transition-all ${
                dragOver ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/60"
              }`}
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-primary-foreground" style={{ background: "var(--gradient-hero)" }}>
                <Upload className="h-6 w-6" />
              </div>
              <p className="mt-4 font-medium">Drop your file here or click to upload</p>
              <p className="mt-1 text-sm text-muted-foreground">PNG, JPG, WEBP or PDF · up to 15 MB</p>
            </div>

            <div className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                { icon: Upload, title: "1. Upload", text: "Image or PDF of any medical document" },
                { icon: Sparkles, title: "2. AI converts", text: "Layout, text and colors recreated" },
                { icon: Download, title: "3. Edit & download", text: "Click to edit, save as HTML or PDF" },
              ].map((s, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4 text-left" style={{ boxShadow: "var(--shadow-card)" }}>
                  <s.icon className="h-5 w-5 text-primary" />
                  <div className="mt-2 font-medium">{s.title}</div>
                  <div className="text-sm text-muted-foreground">{s.text}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="flex h-16 w-16 items-center justify-center rounded-full text-primary-foreground" style={{ background: "var(--gradient-hero)", boxShadow: "var(--shadow-elegant)" }}>
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <p className="mt-6 text-lg font-medium">Digitizing your document…</p>
            <p className="mt-1 text-sm text-muted-foreground">Reading text, layout and colors. This usually takes 10–30 seconds.</p>
            {fileName && (
              <div className="mt-4 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm">
                <FileText className="h-4 w-4 text-primary" />
                {fileName}
              </div>
            )}
          </div>
        )}

        {html && !loading && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Your editable template</h2>
                <p className="text-sm text-muted-foreground">Click anywhere in the document to edit. Changes are saved on this page.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={reset}>
                  <RotateCcw className="mr-2 h-4 w-4" /> New document
                </Button>
                <Button variant="outline" onClick={printDoc}>
                  Print / Save as PDF
                </Button>
                <Button onClick={download} style={{ background: "var(--gradient-hero)" }}>
                  <Download className="mr-2 h-4 w-4" /> Download HTML
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-4 sm:p-8" style={{ boxShadow: "var(--shadow-card)" }}>
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                className="mx-auto bg-white text-black outline-none ring-0 focus:outline-none [&_*]:outline-none"
                style={{ maxWidth: 900, minHeight: 500, boxShadow: "var(--shadow-elegant)", borderRadius: 8 }}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </div>
          </div>
        )}
      </main>

      {/* <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        Built with Lovable AI · For demonstration only — always review AI-generated medical documents.
      </footer> */}
    </div>
  );
}
