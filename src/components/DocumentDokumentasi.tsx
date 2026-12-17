import React, { useState, useEffect, useRef } from "react";
import { Travel } from "../types";
import {
  Camera,
  Upload,
  Printer,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  ZoomIn,
  ZoomOut,
  X,
  CheckCircle2,
  Image as ImageIcon,
  Settings,
} from "lucide-react";

interface DocumentDokumentasiProps {
  key?: React.Key;
  travel: Travel;
}

interface PhotoSlot {
  id: string;
  dataUrl: string;
  caption?: string;
}

// Resize & compress image client-side so large camera photos store reliably in localStorage
const compressImageFile = (file: File, maxDim = 1400, quality = 0.85): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) {
        reject(new Error("Empty image data"));
        return;
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
};

export default function DocumentDokumentasi({ travel }: DocumentDokumentasiProps) {
  const [titleText, setTitleText] = useState("FOTO DOKUMENTASI KEGIATAN");
  const [photos, setPhotos] = useState<PhotoSlot[]>([
    { id: "slot-1", dataUrl: "", caption: "" },
    { id: "slot-2", dataUrl: "", caption: "" },
  ]);
  const [fitMode, setFitMode] = useState<"contain" | "cover">("contain");
  const [showCaptions, setShowCaptions] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [zoomScale, setZoomScale] = useState(100);
  const [docFontFamily, setDocFontFamily] = useState<"Arial" | "Times New Roman">("Arial");
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [prevTravelId, setPrevTravelId] = useState<string | null>(null);
  const multiInputRef = useRef<HTMLInputElement>(null);

  // Load cached photos for this travel
  useEffect(() => {
    if (travel.id !== prevTravelId) {
      setPrevTravelId(travel.id);
      setStorageWarning(null);
      const cacheKey = `sppd_doc_dokumentasi_cache_${travel.id}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed.titleText !== undefined) setTitleText(parsed.titleText);
          if (Array.isArray(parsed.photos) && parsed.photos.length > 0) {
            setPhotos(parsed.photos);
          } else {
            setPhotos([
              { id: "slot-1", dataUrl: "", caption: "" },
              { id: "slot-2", dataUrl: "", caption: "" },
            ]);
          }
          if (parsed.fitMode) setFitMode(parsed.fitMode);
          if (parsed.showCaptions !== undefined) setShowCaptions(parsed.showCaptions);
          if (parsed.docFontFamily) setDocFontFamily(parsed.docFontFamily);
          return;
        } catch (e) {
          console.error("Failed parsing dokumentasi cache", e);
        }
      }

      setTitleText("FOTO DOKUMENTASI KEGIATAN");
      setPhotos([
        { id: "slot-1", dataUrl: "", caption: "" },
        { id: "slot-2", dataUrl: "", caption: "" },
      ]);
      setFitMode("contain");
      setShowCaptions(false);
    }
  }, [travel.id, prevTravelId]);

  // Save to localStorage
  useEffect(() => {
    if (!travel.id || prevTravelId !== travel.id) return;
    const cacheKey = `sppd_doc_dokumentasi_cache_${travel.id}`;
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          titleText,
          photos,
          fitMode,
          showCaptions,
          docFontFamily,
        })
      );
      setStorageWarning(null);
    } catch (e) {
      setStorageWarning("Ukuran total foto terlalu besar untuk penyimpanan browser. Hapus sebagian foto atau gunakan foto berukuran lebih kecil.");
    }
  }, [travel.id, prevTravelId, titleText, photos, fitMode, showCaptions, docFontFamily]);

  const handleUploadSingleSlot = async (slotIndex: number, file?: File) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotos(prev =>
        prev.map((slot, idx) => (idx === slotIndex ? { ...slot, dataUrl: compressed } : slot))
      );
    } catch (err) {
      console.error("Error compressing image:", err);
    }
  };

  const handleMultiUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const compressedUrls = await Promise.all(files.map(f => compressImageFile(f)));

    setPhotos(prev => {
      const next = [...prev];
      let urlIdx = 0;
      // Fill empty slots first
      for (let i = 0; i < next.length && urlIdx < compressedUrls.length; i++) {
        if (!next[i].dataUrl) {
          next[i] = { ...next[i], dataUrl: compressedUrls[urlIdx++] };
        }
      }
      // Append remaining as new slots
      while (urlIdx < compressedUrls.length) {
        next.push({
          id: `slot-${Date.now()}-${urlIdx}`,
          dataUrl: compressedUrls[urlIdx++],
          caption: "",
        });
      }
      return next;
    });

    if (multiInputRef.current) {
      multiInputRef.current.value = "";
    }
  };

  const handleMoveSlot = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    setPhotos(prev => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleClearOrDeleteSlot = (index: number) => {
    if (photos.length <= 2) {
      setPhotos(prev => prev.map((p, idx) => (idx === index ? { ...p, dataUrl: "", caption: "" } : p)));
    } else {
      setPhotos(prev => prev.filter((_, idx) => idx !== index));
    }
  };

  // Chunk photos into pages of 2 frames per A4 page
  const pages: PhotoSlot[][] = [];
  for (let i = 0; i < photos.length; i += 2) {
    pages.push(photos.slice(i, i + 2));
  }

  const handlePrint = () => {
    const docContainer = document.getElementById("dokumentasi-printable");
    if (!docContainer) return;

    const clone = docContainer.cloneNode(true) as HTMLElement;
    const hiddenElements = clone.querySelectorAll(".print-hidden, .print\\:hidden, [class*='print-hidden'], [class*='print:hidden']");
    hiddenElements.forEach(el => el.remove());

    const fontStack = docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif';
    const printWindow = window.open("", "", "height=950,width=800");
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Foto Dokumentasi - ${travel.notaNumber.replace(/\//g, "_")}</title>
            <style>
              * { box-sizing: border-box; }
              body {
                margin: 0;
                padding: 0;
                background: #fff;
                color: #000;
                font-family: ${fontStack};
              }
              .doc-photo-page {
                width: 100%;
                padding: 6mm 8mm;
                page-break-after: always;
                break-after: page;
              }
              .doc-photo-page:last-child {
                page-break-after: auto;
                break-after: auto;
              }
              .doc-photo-title-wrap {
                text-align: center;
                margin-bottom: 18px;
              }
              .doc-photo-title {
                display: inline-block;
                font-size: 13pt;
                font-weight: bold;
                letter-spacing: 0.05em;
                text-transform: uppercase;
                border-bottom: 2px solid #000;
                padding: 0 18px 3px 18px;
                margin: 0;
              }
              .doc-photo-stack {
                display: flex;
                flex-direction: column;
                gap: 14px;
              }
              .doc-photo-box {
                border: 1.2px solid #000;
                width: 100%;
                height: 112mm;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 6px;
                overflow: hidden;
                background: #fff;
              }
              .doc-photo-img {
                max-width: 100%;
                max-height: 100%;
                width: ${fitMode === "cover" ? "100%" : "auto"};
                height: ${fitMode === "cover" ? "100%" : "auto"};
                object-fit: ${fitMode};
                display: block;
              }
              .doc-photo-caption {
                margin-top: 6px;
                font-size: 10pt;
                text-align: center;
              }
              .print-hidden { display: none !important; }
              @media print {
                @page { size: A4 portrait; margin: 1cm 1.4cm; }
                body { margin: 0; padding: 0; }
              }
            </style>
          </head>
          <body>
            ${clone.innerHTML}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 350);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
      {/* TOOLBAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
              Lampiran 2 — Foto Dokumentasi Kegiatan
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Unggah foto kegiatan (otomatis disusun rapi dalam bingkai kotak A4, 2 foto per halaman).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={multiInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => handleMultiUpload(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => multiInputRef.current?.click()}
            className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Unggah Foto
          </button>

          <button
            type="button"
            onClick={() => setPhotos(prev => [...prev, { id: `slot-${Date.now()}`, dataUrl: "", caption: "" }])}
            className="flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Slot
          </button>

          <button
            type="button"
            onClick={() => setIsPrintMode(!isPrintMode)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition cursor-pointer ${
              isPrintMode
                ? "bg-indigo-600 border-indigo-600 text-white"
                : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {isPrintMode ? "Mode Biasa" : "Print Mode (A4)"}
          </button>

          <button
            type="button"
            onClick={() => setShowConfig(!showConfig)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition cursor-pointer ${
              showConfig
                ? "bg-slate-200 border-slate-300 text-slate-800"
                : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Pengaturan
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Foto (A4)
          </button>
        </div>
      </div>

      {storageWarning && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl p-3">
          {storageWarning}
        </div>
      )}

      {/* SETTINGS PANEL */}
      {showConfig && (
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Judul Dokumen</label>
            <input
              type="text"
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Mode Bingkai Foto</label>
            <select
              value={fitMode}
              onChange={(e) => setFitMode(e.target.value as "contain" | "cover")}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
            >
              <option value="contain">Utuh Proporsional (Contain — Sesuai Contoh)</option>
              <option value="cover">Penuhi Bingkai Penuh (Cover / Crop)</option>
            </select>
          </div>

          <div className="flex flex-col justify-between gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Jenis Huruf Judul</label>
              <select
                value={docFontFamily}
                onChange={(e) => setDocFontFamily(e.target.value as "Arial" | "Times New Roman")}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="Arial">Arial (Sesuai Contoh)</option>
                <option value="Times New Roman">Times New Roman</option>
              </select>
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={showCaptions}
                onChange={(e) => setShowCaptions(e.target.checked)}
                className="rounded text-blue-600"
              />
              <span>Tampilkan keterangan di bawah foto</span>
            </label>
          </div>
        </div>
      )}

      {/* PRINT MODE BANNER */}
      {isPrintMode && (
        <div className="w-full max-w-[210mm] mx-auto bg-slate-900 text-white p-3.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ImageIcon className="w-4 h-4 text-indigo-400" />
            <span className="font-bold">Pratinjau Cetak Foto Dokumentasi A4 ({pages.length} Halaman)</span>
            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full text-[10px] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> 2 Foto / Halaman
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setZoomScale(Math.max(60, zoomScale - 10))}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] px-1.5 font-mono">{zoomScale}%</span>
              <button
                type="button"
                onClick={() => setZoomScale(Math.min(130, zoomScale + 10))}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={handlePrint}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={() => setIsPrintMode(false)}
              className="text-slate-400 hover:text-white p-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* A4 PHOTO DOCUMENT PREVIEW */}
      <div className={`transition-all duration-200 ${
        isPrintMode
          ? "bg-slate-300/80 p-6 rounded-2xl flex flex-col items-center gap-6 overflow-x-auto"
          : "bg-slate-100 p-6 sm:p-10 rounded-xl border border-slate-200 overflow-x-auto"
      }`}>
        <div
          id="dokumentasi-printable"
          className="mx-auto space-y-6"
          style={{
            fontFamily: docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif',
            transform: isPrintMode && zoomScale !== 100 ? `scale(${zoomScale / 100})` : undefined,
            transformOrigin: "top center",
          }}
        >
          {pages.map((pageSlots, pageIdx) => (
            <div
              key={`doc-page-${pageIdx}`}
              className="doc-photo-page bg-white shadow-md mx-auto text-black border border-slate-200"
              style={{
                width: isPrintMode ? "210mm" : "740px",
                minHeight: isPrintMode ? "297mm" : "960px",
                padding: isPrintMode ? "16mm 18mm" : "42px 54px",
                boxSizing: "border-box",
              }}
            >
              {/* TITLE (Shown at top of page 1, or every page) */}
              <div className="doc-photo-title-wrap text-center mb-5">
                <h3
                  className="doc-photo-title inline-block uppercase font-bold m-0"
                  style={{
                    fontSize: "13pt",
                    letterSpacing: "0.05em",
                    borderBottom: "2px solid #000",
                    padding: "0 20px 3px 20px",
                    color: "#000",
                  }}
                >
                  {titleText}
                </h3>
              </div>

              {/* STACKED PHOTO BOXES */}
              <div className="doc-photo-stack flex flex-col gap-4">
                {pageSlots.map((slot, localIdx) => {
                  const globalIdx = pageIdx * 2 + localIdx;
                  return (
                    <div key={slot.id} className="relative group">
                      <div
                        className="doc-photo-box"
                        style={{
                          border: "1.2px solid #000",
                          width: "100%",
                          height: isPrintMode ? "112mm" : "390px",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "6px",
                          backgroundColor: "#fff",
                          overflow: "hidden",
                          position: "relative",
                        }}
                      >
                        {slot.dataUrl ? (
                          <>
                            <img
                              src={slot.dataUrl}
                              alt={`Dokumentasi Kegiatan ${globalIdx + 1}`}
                              className="doc-photo-img"
                              style={{
                                maxWidth: "100%",
                                maxHeight: showCaptions && slot.caption ? "calc(100% - 24px)" : "100%",
                                width: fitMode === "cover" ? "100%" : "auto",
                                height: fitMode === "cover" ? "100%" : "auto",
                                objectFit: fitMode,
                                display: "block",
                              }}
                            />
                            {showCaptions && slot.caption && (
                              <div className="doc-photo-caption text-xs text-black mt-1.5 text-center">
                                {slot.caption}
                              </div>
                            )}
                          </>
                        ) : (
                          <label className="print-hidden print:hidden w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50/80 transition cursor-pointer rounded-lg border-2 border-dashed border-slate-200">
                            <Upload className="w-8 h-8" />
                            <span className="text-xs font-bold">
                              Klik untuk Unggah Foto {globalIdx + 1}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Format JPG / PNG — Otomatis disesuaikan ukurannya
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUploadSingleSlot(globalIdx, e.target.files?.[0])}
                            />
                          </label>
                        )}

                        {/* SCREEN-ONLY ACTION CONTROLS OVERLAY */}
                        <div className="print-hidden print:hidden absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition bg-slate-900/80 text-white p-1 rounded-lg shadow-md">
                          <label
                            className="p-1.5 hover:bg-slate-700 rounded cursor-pointer text-[10px] font-bold flex items-center gap-1"
                            title="Ganti Foto"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Ganti</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUploadSingleSlot(globalIdx, e.target.files?.[0])}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleMoveSlot(globalIdx, -1)}
                            disabled={globalIdx === 0}
                            className="p-1.5 hover:bg-slate-700 rounded disabled:opacity-30 cursor-pointer"
                            title="Geser ke Atas"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSlot(globalIdx, 1)}
                            disabled={globalIdx === photos.length - 1}
                            className="p-1.5 hover:bg-slate-700 rounded disabled:opacity-30 cursor-pointer"
                            title="Geser ke Bawah"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClearOrDeleteSlot(globalIdx)}
                            className="p-1.5 hover:bg-rose-600 rounded cursor-pointer"
                            title={photos.length <= 2 ? "Kosongkan Slot" : "Hapus Slot"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* OPTIONAL CAPTION INPUT BELOW FRAME (SCREEN-ONLY) */}
                      {showCaptions && (
                        <div className="print-hidden print:hidden mt-1.5">
                          <input
                            type="text"
                            value={slot.caption || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPhotos(prev => prev.map((p, idx) => (idx === globalIdx ? { ...p, caption: val } : p)));
                            }}
                            placeholder={`Keterangan Foto ${globalIdx + 1} (opsional)...`}
                            className="w-full text-xs border border-slate-200 rounded-lg px-3 py-1 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
