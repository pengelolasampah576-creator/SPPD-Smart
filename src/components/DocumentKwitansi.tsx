import React, { useState, useEffect } from "react";
import { Employee, Travel } from "../types";
import { Printer, Settings, RefreshCw, Eye, FileText, ZoomIn, ZoomOut, X, CheckCircle2, Receipt } from "lucide-react";
import { formatProperName, cleanSentenceSpacing } from "../utils/formatters";

interface DocumentKwitansiProps {
  key?: React.Key;
  travel: Travel;
  employees: Employee[];
}

interface HonorariumCachedParticipant {
  employeeId: string;
  name: string;
  nip: string;
  jabatan: string;
  frequency: number;
  rate: number;
  isActive: boolean;
}

function getTerbilang(nominal: number): string {
  if (!nominal || nominal <= 0) return "Nol Rupiah";
  const words = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];

  function konversi(n: number): string {
    if (n < 12) return words[n];
    if (n < 20) return konversi(n - 10) + " Belas";
    if (n < 100) return konversi(Math.floor(n / 10)) + " Puluh " + konversi(n % 10);
    if (n < 200) return "Seratus " + konversi(n - 100);
    if (n < 1000) return konversi(Math.floor(n / 100)) + " Ratus " + konversi(n % 100);
    if (n < 2000) return "Seribu " + konversi(n - 1000);
    if (n < 1000000) return konversi(Math.floor(n / 1000)) + " Ribu " + konversi(n % 1000);
    if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + " Juta " + konversi(n % 1000000);
    if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + " Milyar " + konversi(n % 1000000000);
    return "";
  }

  return konversi(Math.floor(nominal)).replace(/\s+/g, " ").trim() + " Rupiah";
}

function formatRupiahWithCents(num: number): string {
  const formatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num || 0);
  return `${formatted},00`;
}

export default function DocumentKwitansi({ travel, employees }: DocumentKwitansiProps) {
  const formatIndoDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const day = parseInt(parts[2], 10);
    const month = months[parseInt(parts[1], 10) - 1];
    const year = parts[0];
    return `${day} ${month} ${year}`;
  };

  const calculateDays = (start: string, end: string) => {
    if (!start || !end) return 1;
    const s = new Date(start);
    const e = new Date(end);
    const diff = Math.abs(e.getTime() - s.getTime());
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
  };

  // Compute total from Tanda Terima (DocumentHonorarium cache or default calculation)
  const computeTandaTerimaData = (): {
    total: number;
    fromCache: boolean;
    firstActiveName?: string;
    firstActiveNip?: string;
    paName?: string;
    paNip?: string;
    pptkName?: string;
    pptkNip?: string;
  } => {
    const honorCacheKey = `sppd_doc_honorarium_cache_${travel.id}`;
    const raw = localStorage.getItem(honorCacheKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        let sum = 0;
        let firstActive: HonorariumCachedParticipant | undefined;
        if (Array.isArray(parsed.participants)) {
          parsed.participants.forEach((p: HonorariumCachedParticipant) => {
            if (p.isActive) {
              sum += (Number(p.frequency) || 0) * (Number(p.rate) || 0);
              if (!firstActive) firstActive = p;
            }
          });
        } else if (typeof parsed.totalReceivedSum === "number") {
          sum = parsed.totalReceivedSum;
        }
        return {
          total: sum,
          fromCache: true,
          firstActiveName: firstActive?.name,
          firstActiveNip: firstActive?.nip,
          paName: parsed.paName,
          paNip: parsed.paNip,
          pptkName: parsed.pptkName,
          pptkNip: parsed.pptkNip,
        };
      } catch (e) {
        console.error("Failed reading honorarium cache for Kwitansi:", e);
      }
    }

    // Fallback: match DocumentHonorarium's default initialization
    const defaultDuration = travel.customDates && travel.customDates.length > 0
      ? travel.customDates.length
      : calculateDays(travel.departureDate, travel.returnDate);
    const defaultTotal = travel.employeeIds.length * defaultDuration * 50000;
    const firstEmp = employees.find(e => e.id === travel.employeeIds[0]);
    return {
      total: defaultTotal,
      fromCache: false,
      firstActiveName: firstEmp?.name,
      firstActiveNip: firstEmp?.nip,
    };
  };

  // States
  const [showConfig, setShowConfig] = useState(false);
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [zoomScale, setZoomScale] = useState(100);

  const [docFontFamily, setDocFontFamily] = useState<"Arial" | "Times New Roman">("Arial");
  const [docFontSize, setDocFontSize] = useState<"12pt" | "11pt" | "10pt">("11pt");
  const [showOuterBorder, setShowOuterBorder] = useState(false);
  const [untukPembayaranAlign, setUntukPembayaranAlign] = useState<"justify" | "left">("justify");

  // Header metadata
  const [tahunAnggaran, setTahunAnggaran] = useState("2026");
  const [kegiatan, setKegiatan] = useState("Penyelenggaraan Pengawasan Internal");
  const [subKegiatan, setSubKegiatan] = useState(
    "Monitoring dan Evaluasi Tindak Lanjut Hasil Pemeriksaan BPK RI dan Tindak Lanjut Hasil Pemeriksaan APIP"
  );
  const [kodeRekening, setKodeRekening] = useState("");
  const [bkUmum, setBkUmum] = useState(".....................");
  const [bkTanggal, setBkTanggal] = useState(".....................");

  // Payment details
  const [sudahTerimaDari, setSudahTerimaDari] = useState("Bendahara Pengeluaran Inspektorat Daerah Kabupaten Tabalong");
  const [untukPembayaran, setUntukPembayaran] = useState("");
  const [tandaTerimaTotal, setTandaTerimaTotal] = useState(0);
  const [isSyncedFromCache, setIsSyncedFromCache] = useState(false);
  const [useManualNominal, setUseManualNominal] = useState(false);
  const [manualNominal, setManualNominal] = useState(0);

  // Signatures
  const [signLocationDate, setSignLocationDate] = useState("Tanjung,                 2026");
  const [pptkName, setPptkName] = useState("Rini Hayati, S.Sos, MM");
  const [pptkNip, setPptkNip] = useState("197805032010012009");
  const [penerimaName, setPenerimaName] = useState("");
  const [penerimaNip, setPenerimaNip] = useState("");
  const [paName, setPaName] = useState("Diyanto, S.E., M.T. FRMP.");
  const [paNip, setPaNip] = useState("197110132005011005");
  const [bendaharaName, setBendaharaName] = useState("Sumiati, SE");
  const [bendaharaNip, setBendaharaNip] = useState("19801130 200701 2 006");

  const [prevTravelId, setPrevTravelId] = useState<string | null>(null);

  const buildDefaultUntukPembayaran = (overridePrefix?: "biasa" | "dalam_kota", overrideBudgetCode?: string) => {
    const depIndo = formatIndoDate(travel.departureDate);
    const retIndo = formatIndoDate(travel.returnDate);
    let dateText = depIndo;
    if (travel.customDates && travel.customDates.length > 0) {
      const sorted = [...travel.customDates].sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
      const formatted = sorted.map(d => formatIndoDate(d));
      if (formatted.length === 1) {
        dateText = formatted[0];
      } else {
        const last = formatted.pop();
        dateText = `${formatted.join(", ")} dan ${last}`;
      }
    } else if (travel.departureDate !== travel.returnDate) {
      dateText = `${depIndo} s.d ${retIndo}`;
    }

    const codeNormalized = (overrideBudgetCode || kodeRekening || travel.budgetCode || "").trim();
    const destLower = (travel.destination || "").toLowerCase();
    const isDalamKotaByDest =
      destLower.includes("tabalong") ||
      destLower.includes("tanjung") ||
      destLower.includes("dalam kota") ||
      destLower.includes("murung pudak") ||
      destLower.includes("mabu'un") ||
      destLower.includes("kelua") ||
      destLower.includes("haruai");

    let isDalamKota = isDalamKotaByDest;
    if (overridePrefix === "biasa") {
      isDalamKota = false;
    } else if (overridePrefix === "dalam_kota") {
      isDalamKota = true;
    } else if (codeNormalized.endsWith("00001") || codeNormalized.endsWith(".0001")) {
      isDalamKota = false;
    } else if (codeNormalized.endsWith("00003") || codeNormalized.endsWith(".0003")) {
      isDalamKota = true;
    }

    const jenisPrefix = isDalamKota
      ? "Belanja Perjalanan Dinas Dalam Kota"
      : "Belanja Perjalanan Dinas Biasa";

    let cleanPurpose = cleanSentenceSpacing(travel.purpose || "");
    cleanPurpose = cleanPurpose.replace(/^Belanja Perjalanan Dinas(?:\s+(?:Biasa|Dalam Kota))?\s*[-–—]?\s*/i, "");
    cleanPurpose = cleanPurpose.replace(/^dalam rangka\s+/i, "");

    const hasDateClause = /\bpada tanggal\b/i.test(cleanPurpose);
    return cleanSentenceSpacing(
      hasDateClause
        ? `${jenisPrefix}-${cleanPurpose}`
        : `${jenisPrefix}-${cleanPurpose} pada tanggal ${dateText}`
    );
  };

  const renderCleanJustifiedText = (rawText: string) => {
    const cleaned = cleanSentenceSpacing(rawText);
    if (!cleaned) return null;
    const parts = cleaned.split(/(\/|[A-Za-z]-)/g);
    return parts.map((part, idx) => {
      if (part === "/" || /^[A-Za-z]-$/.test(part)) {
        return (
          <React.Fragment key={idx}>
            {part}
            <wbr />
          </React.Fragment>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  // Load defaults & sync total from Tanda Terima
  useEffect(() => {
    const honorData = computeTandaTerimaData();
    setTandaTerimaTotal(honorData.total);
    setIsSyncedFromCache(honorData.fromCache);

    if (travel.id !== prevTravelId) {
      setPrevTravelId(travel.id);

      const cacheKey = `sppd_doc_kwitansi_cache_${travel.id}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const data = JSON.parse(cached);
          if (data.tahunAnggaran !== undefined) setTahunAnggaran(data.tahunAnggaran);
          if (data.kegiatan !== undefined) setKegiatan(data.kegiatan);
          if (data.subKegiatan !== undefined) setSubKegiatan(data.subKegiatan);
          if (data.kodeRekening !== undefined) setKodeRekening(data.kodeRekening);
          if (data.bkUmum !== undefined) setBkUmum(data.bkUmum);
          if (data.bkTanggal !== undefined) setBkTanggal(data.bkTanggal);
          if (data.sudahTerimaDari !== undefined) setSudahTerimaDari(data.sudahTerimaDari);
          if (data.untukPembayaran !== undefined) {
            const isLegacyDefault = /^Belanja Perjalanan Dinas(?:\s+Dalam Kota)?\s+dalam rangka\s+/i.test(data.untukPembayaran);
            setUntukPembayaran(
              isLegacyDefault
                ? buildDefaultUntukPembayaran(undefined, data.kodeRekening || travel.budgetCode)
                : data.untukPembayaran
            );
          }
          if (data.useManualNominal !== undefined) setUseManualNominal(data.useManualNominal);
          if (data.manualNominal !== undefined) setManualNominal(data.manualNominal);
          if (data.signLocationDate !== undefined) setSignLocationDate(data.signLocationDate);
          if (data.pptkName !== undefined) setPptkName(data.pptkName);
          if (data.pptkNip !== undefined) setPptkNip(data.pptkNip);
          if (data.penerimaName !== undefined) setPenerimaName(data.penerimaName);
          if (data.penerimaNip !== undefined) setPenerimaNip(data.penerimaNip);
          if (data.paName !== undefined) setPaName(data.paName);
          if (data.paNip !== undefined) setPaNip(data.paNip);
          if (data.bendaharaName !== undefined) setBendaharaName(data.bendaharaName);
          if (data.bendaharaNip !== undefined) setBendaharaNip(data.bendaharaNip);
          if (data.docFontFamily !== undefined) setDocFontFamily(data.docFontFamily);
          if (data.docFontSize !== undefined) setDocFontSize(data.docFontSize);
          if (data.showOuterBorder !== undefined) setShowOuterBorder(Boolean(data.showOuterBorder));
          if (data.untukPembayaranAlign !== undefined) setUntukPembayaranAlign(data.untukPembayaranAlign);
          return;
        } catch (e) {
          console.error("Failed parsing cached Kwitansi", e);
        }
      }

      // Initialize defaults from travel + employees + Tanda Terima
      const year = travel.departureDate ? travel.departureDate.split("-")[0] : "2026";
      setTahunAnggaran(year);
      setKegiatan("Penyelenggaraan Pengawasan Internal");
      setSubKegiatan("Monitoring dan Evaluasi Tindak Lanjut Hasil Pemeriksaan BPK RI dan Tindak Lanjut Hasil Pemeriksaan APIP");
      setKodeRekening(travel.budgetCode || "5.1.02.04.01.0003");
      setBkUmum(".....................");
      setBkTanggal(".....................");
      setSudahTerimaDari("Bendahara Pengeluaran Inspektorat Daerah Kabupaten Tabalong");
      setUntukPembayaran(buildDefaultUntukPembayaran());
      setUseManualNominal(false);
      setManualNominal(honorData.total);
      setSignLocationDate(`Tanjung,                 ${year}`);

      // PPTK
      const pptkEmp = employees.find(e => e.name.toLowerCase().includes("rini hayati") || e.jabatan.toLowerCase().includes("perencanaan"));
      setPptkName(honorData.pptkName || (pptkEmp ? formatProperName(pptkEmp.name) : "Rini Hayati, S.Sos, MM"));
      setPptkNip(honorData.pptkNip || pptkEmp?.nip || "197805032010012009");

      // Penerima (first active participant from Tanda Terima or travel)
      const firstEmp = employees.find(e => e.id === travel.employeeIds[0]);
      setPenerimaName(
        honorData.firstActiveName
          ? formatProperName(honorData.firstActiveName)
          : firstEmp
            ? formatProperName(firstEmp.name)
            : "Ida Lusia Wahyuti, S.Sos, MM"
      );
      setPenerimaNip(honorData.firstActiveNip || firstEmp?.nip || "-");

      // PA (Inspektur / PPK)
      const paEmp = employees.find(e => e.id === travel.ppkId || e.jabatan.toLowerCase() === "inspektur");
      setPaName(honorData.paName ? formatProperName(honorData.paName) : paEmp ? formatProperName(paEmp.name) : "Diyanto, S.E., M.T. FRMP.");
      setPaNip(honorData.paNip || paEmp?.nip || "197110132005011005");

      // Bendahara Pengeluaran
      const bendaharaEmp = employees.find(e => e.name.toLowerCase().includes("sumiati") || e.jabatan.toLowerCase().includes("bendahara"));
      setBendaharaName(bendaharaEmp ? formatProperName(bendaharaEmp.name) : "Sumiati, SE");
      setBendaharaNip(bendaharaEmp?.nip || "19801130 200701 2 006");
    }
  }, [travel, employees, prevTravelId]);

  // Auto-save to localStorage
  useEffect(() => {
    if (!travel.id || prevTravelId !== travel.id) return;
    const cacheKey = `sppd_doc_kwitansi_cache_${travel.id}`;
    const data = {
      tahunAnggaran,
      kegiatan,
      subKegiatan,
      kodeRekening,
      bkUmum,
      bkTanggal,
      sudahTerimaDari,
      untukPembayaran,
      useManualNominal,
      manualNominal,
      signLocationDate,
      pptkName,
      pptkNip,
      penerimaName,
      penerimaNip,
      paName,
      paNip,
      bendaharaName,
      bendaharaNip,
      docFontFamily,
      docFontSize,
      showOuterBorder,
      untukPembayaranAlign,
    };
    localStorage.setItem(cacheKey, JSON.stringify(data));
  }, [
    travel.id,
    prevTravelId,
    tahunAnggaran,
    kegiatan,
    subKegiatan,
    kodeRekening,
    bkUmum,
    bkTanggal,
    sudahTerimaDari,
    untukPembayaran,
    useManualNominal,
    manualNominal,
    signLocationDate,
    pptkName,
    pptkNip,
    penerimaName,
    penerimaNip,
    paName,
    paNip,
    bendaharaName,
    bendaharaNip,
    docFontFamily,
    docFontSize,
    showOuterBorder,
    untukPembayaranAlign,
  ]);

  const handleSyncFromTandaTerima = () => {
    const honorData = computeTandaTerimaData();
    setTandaTerimaTotal(honorData.total);
    setIsSyncedFromCache(honorData.fromCache);
    setUseManualNominal(false);
    setManualNominal(honorData.total);
    if (honorData.firstActiveName) setPenerimaName(formatProperName(honorData.firstActiveName));
    if (honorData.firstActiveNip) setPenerimaNip(honorData.firstActiveNip);
    if (honorData.pptkName) setPptkName(formatProperName(honorData.pptkName));
    if (honorData.pptkNip) setPptkNip(honorData.pptkNip);
    if (honorData.paName) setPaName(formatProperName(honorData.paName));
    if (honorData.paNip) setPaNip(honorData.paNip);
  };

  const activeTotal = useManualNominal ? manualNominal : tandaTerimaTotal;
  const activeTerbilang = getTerbilang(activeTotal);
  const travelParticipants = travel.employeeIds
    .map(id => employees.find(e => e.id === id))
    .filter((e): e is Employee => Boolean(e));

  const handlePrint = () => {
    const docContainer = document.getElementById("kwitansi-printable");
    if (!docContainer) return;

    const clone = docContainer.cloneNode(true) as HTMLElement;
    const hiddenElements = clone.querySelectorAll(".print-hidden, .print\\:hidden, [class*='print-hidden'], [class*='print:hidden']");
    hiddenElements.forEach(el => el.remove());

    const fontStack = docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif';
    const printWindow = window.open("", "", "height=900,width=800");
    if (printWindow) {
      printWindow.document.write(`
        <html lang="id">
          <head>
            <title>Kwitansi - ${travel.notaNumber.replace(/\//g, "_")}</title>
            <style>
              * { box-sizing: border-box; }
              body {
                font-family: ${fontStack};
                font-size: ${docFontSize};
                color: #000;
                background: #fff;
                margin: 0;
                padding: 0;
                line-height: 1.35;
              }
              #kwitansi-sheet {
                width: 100%;
                border: ${showOuterBorder ? "1.2px solid #000" : "none"};
                padding: ${showOuterBorder ? "24px 30px 30px 30px" : "2px 4px"};
                background: #fff;
                color: #000;
              }
              table { width: 100%; border-collapse: collapse; }
              td { vertical-align: top; color: #000; font-family: ${fontStack}; font-size: ${docFontSize}; }
              .text-justify { text-align: justify !important; text-align-last: left !important; overflow-wrap: break-word; word-spacing: normal; }
              .text-left { text-align: left !important; }
              .kwitansi-title {
                text-align: center;
                text-decoration: underline;
                font-size: 14pt;
                letter-spacing: 0.5px;
                margin: 10px 0 12px 0;
                font-weight: normal;
              }
              .terbilang-row-wrap {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                margin-top: 12px;
                margin-bottom: 4px;
              }
              .terbilang-double-line {
                width: 55%;
                border-top: 2px solid #000;
                border-bottom: 2px solid #000;
                padding: 6px 4px;
                display: flex;
                align-items: center;
                gap: 14px;
              }
              .terbilang-label {
                font-weight: bold;
                font-style: italic;
                white-space: nowrap;
              }
              .terbilang-amount-box {
                border: 1.5px solid #000;
                padding: 3px 18px;
                min-width: 165px;
                text-align: center;
                font-weight: bold;
                font-style: italic;
              }
              .right-date-header {
                width: 40%;
                text-align: center;
                padding-top: 24px;
              }
              .sig-grid {
                width: 100%;
                margin-top: 4px;
              }
              .sig-cell {
                width: 50%;
                text-align: center;
                padding: 4px 12px;
              }
              .sig-space { height: 52px; }
              .sig-name { text-decoration: underline; }
              .bold-italic { font-weight: bold; font-style: italic; }
              .print-hidden { display: none !important; }
              @media print {
                @page { size: A4 portrait; margin: 1.4cm 1.6cm; }
                body { margin: 0; padding: 0; }
              }
            </style>
          </head>
          <body>
            <div id="kwitansi-sheet">
              ${clone.innerHTML}
            </div>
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
          <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
              Lampiran 1 — Kwitansi Pembayaran (Otomatis dari Total Tanda Terima)
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
              <span>
                Total Tanda Terima terdeteksi:{" "}
                <b className="text-emerald-700 font-mono">Rp {formatRupiahWithCents(tandaTerimaTotal)}</b>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                isSyncedFromCache
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-blue-50 text-blue-700 border-blue-200"
              }`}>
                {isSyncedFromCache ? "Tersinkron dengan Tab Tanda Terima" : "Dihitung Otomatis dari Rencana Perjalanan"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncFromTandaTerima}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
            title="Ambil ulang nominal total terbaru dari Tab 4. Tanda Terima"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sinkron Tanda Terima
          </button>

          <button
            type="button"
            onClick={() => setIsPrintMode(!isPrintMode)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition cursor-pointer ${
              isPrintMode
                ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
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
            {showConfig ? "Tutup Pengaturan" : "Sesuaikan Kwitansi"}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Kwitansi (A4)
          </button>
        </div>
      </div>

      {/* CONFIGURATION PANEL */}
      {showConfig && (
        <div className="bg-slate-50 border border-slate-200 p-5 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-blue-600" />
              Pengaturan Rincian Kwitansi
            </h5>
            <button
              type="button"
              onClick={() => setUntukPembayaran(buildDefaultUntukPembayaran())}
              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Reset Uraian dari Data Perjalanan
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tahun Anggaran</label>
              <input
                type="text"
                value={tahunAnggaran}
                onChange={(e) => setTahunAnggaran(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">BK Umum</label>
              <input
                type="text"
                value={bkUmum}
                onChange={(e) => setBkUmum(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tanggal (Kanan Atas)</label>
              <input
                type="text"
                value={bkTanggal}
                onChange={(e) => setBkTanggal(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Kegiatan</label>
              <input
                type="text"
                value={kegiatan}
                onChange={(e) => setKegiatan(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Kode Rekening</label>
              <input
                type="text"
                value={kodeRekening}
                onChange={(e) => setKodeRekening(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono"
              />
            </div>

            <div className="md:col-span-3">
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Sub Kegiatan</label>
              <input
                type="text"
                value={subKegiatan}
                onChange={(e) => setSubKegiatan(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>

            <div className="md:col-span-3">
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Sudah Terima Dari</label>
              <input
                type="text"
                value={sudahTerimaDari}
                onChange={(e) => setSudahTerimaDari(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>

            <div className="md:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Untuk Pembayaran</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUntukPembayaran(prev => cleanSentenceSpacing(prev))}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                  >
                    Rapikan Spasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setUntukPembayaran(buildDefaultUntukPembayaran("biasa"))}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                  >
                    Format: Perjadin Biasa-...
                  </button>
                  <button
                    type="button"
                    onClick={() => setUntukPembayaran(buildDefaultUntukPembayaran("dalam_kota"))}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    Format: Dalam Kota-...
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={untukPembayaran}
                onChange={(e) => setUntukPembayaran(e.target.value)}
                onBlur={(e) => setUntukPembayaran(cleanSentenceSpacing(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Nominal Sync Control */}
          <div className="bg-white border border-emerald-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useManualNominal}
                  onChange={(e) => setUseManualNominal(e.target.checked)}
                  className="rounded text-blue-600"
                />
                <span>Gunakan Nominal Manual (Matikan sinkron otomatis dari Tanda Terima)</span>
              </label>
              <p className="text-[11px] text-slate-500">
                Terbilang: <b className="italic text-slate-800">{activeTerbilang}</b>
              </p>
            </div>
            {useManualNominal ? (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-500">Rp</span>
                <input
                  type="number"
                  value={manualNominal}
                  onChange={(e) => setManualNominal(parseInt(e.target.value, 10) || 0)}
                  className="w-40 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 font-mono font-bold text-slate-800"
                />
              </div>
            ) : (
              <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg font-mono font-bold text-emerald-700">
                Otomatis: Rp {formatRupiahWithCents(tandaTerimaTotal)}
              </span>
            )}
          </div>

          {/* Signatories */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-white p-3.5 rounded-lg border border-slate-200">
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-blue-600 uppercase block">Pejabat Kiri (PPTK &amp; Pengguna Anggaran)</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={pptkName}
                  onChange={(e) => setPptkName(e.target.value)}
                  placeholder="Nama PPTK"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={pptkNip}
                  onChange={(e) => setPptkNip(e.target.value)}
                  placeholder="NIP PPTK"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={paName}
                  onChange={(e) => setPaName(e.target.value)}
                  placeholder="Nama Pengguna Anggaran"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={paNip}
                  onChange={(e) => setPaNip(e.target.value)}
                  placeholder="NIP Pengguna Anggaran"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-bold text-emerald-600 uppercase block">Pejabat Kanan (Penerima &amp; Bendahara)</span>
              <div className="flex gap-2">
                <select
                  value=""
                  onChange={(e) => {
                    const emp = employees.find(x => x.id === e.target.value);
                    if (emp) {
                      setPenerimaName(formatProperName(emp.name));
                      setPenerimaNip(emp.nip);
                    }
                  }}
                  className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] bg-slate-50"
                >
                  <option value="">-- Pilih Penerima Cepat dari Peserta / Pegawai --</option>
                  {travelParticipants.map(emp => (
                    <option key={`kw-p-${emp.id}`} value={emp.id}>
                      {emp.name} (Peserta)
                    </option>
                  ))}
                  {employees.map(emp => (
                    <option key={`kw-all-${emp.id}`} value={emp.id}>
                      {emp.name} — {emp.jabatan}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={penerimaName}
                  onChange={(e) => setPenerimaName(e.target.value)}
                  placeholder="Nama Penerima Uang"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={penerimaNip}
                  onChange={(e) => setPenerimaNip(e.target.value)}
                  placeholder="NIP Penerima"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bendaharaName}
                  onChange={(e) => setBendaharaName(e.target.value)}
                  placeholder="Nama Bendahara"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={bendaharaNip}
                  onChange={(e) => setBendaharaNip(e.target.value)}
                  placeholder="NIP Bendahara"
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <input
                type="text"
                value={signLocationDate}
                onChange={(e) => setSignLocationDate(e.target.value)}
                placeholder="Tanjung,                 2026"
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Jenis Huruf</label>
                <select
                  value={docFontFamily}
                  onChange={(e) => setDocFontFamily(e.target.value as any)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-slate-50"
                >
                  <option value="Arial">Arial (Sesuai Contoh)</option>
                  <option value="Times New Roman">Times New Roman</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Ukuran Huruf</label>
                <select
                  value={docFontSize}
                  onChange={(e) => setDocFontSize(e.target.value as any)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-slate-50"
                >
                  <option value="11pt">11pt (Pas 1 Halaman)</option>
                  <option value="12pt">12pt (Standar)</option>
                  <option value="10pt">10pt (Kompak)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Perataan Untuk Pembayaran</label>
                <select
                  value={untukPembayaranAlign}
                  onChange={(e) => setUntukPembayaranAlign(e.target.value as "justify" | "left")}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-slate-50"
                >
                  <option value="justify">Rata Kanan-Kiri (Justify)</option>
                  <option value="left">Rata Kiri (Rapat Normal)</option>
                </select>
              </div>
              <div className="sm:col-span-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showOuterBorder}
                    onChange={(e) => setShowOuterBorder(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Tampilkan garis bingkai luar kwitansi (opsional)</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT MODE BANNER */}
      {isPrintMode && (
        <div className="w-full max-w-[210mm] mx-auto bg-slate-900 text-white p-3.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="font-bold">Pratinjau Cetak Kwitansi A4</span>
            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full text-[10px] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Garis Tepi Presisi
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

      {/* KWITANSI DOCUMENT CANVAS */}
      <div className={`transition-all duration-200 ${
        isPrintMode
          ? "bg-slate-300/80 p-6 rounded-2xl flex flex-col items-center overflow-x-auto"
          : "bg-slate-100 p-6 sm:p-10 rounded-xl border border-slate-200 overflow-x-auto"
      }`}>
        <div
          className="bg-white shadow-md mx-auto text-black"
          style={isPrintMode ? {
            width: "210mm",
            minHeight: "297mm",
            padding: "14mm 16mm",
            boxSizing: "border-box",
            transform: zoomScale !== 100 ? `scale(${zoomScale / 100})` : undefined,
            transformOrigin: "top center",
          } : {
            width: "794px",
            padding: "42px 48px",
            boxSizing: "border-box",
          }}
        >
          <div
            id="kwitansi-printable"
            lang="id"
            style={{
              border: showOuterBorder ? "1.2px solid #000" : "none",
              padding: showOuterBorder ? "24px 30px 30px 30px" : "0",
              fontFamily: docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif',
              fontSize: docFontSize,
              lineHeight: 1.35,
              color: "#000",
              backgroundColor: "#fff",
            }}
          >
            {/* TOP METADATA BLOCK */}
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td style={{ width: "130px", verticalAlign: "top", paddingBottom: "2px" }}>Tahun Anggaran</td>
                  <td style={{ width: "14px", verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ verticalAlign: "top", paddingRight: "14px" }}>{tahunAnggaran}</td>
                  <td style={{ width: "74px", verticalAlign: "top" }}>BK Umum</td>
                  <td style={{ width: "12px", verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ width: "110px", verticalAlign: "top" }}>{bkUmum}</td>
                </tr>
                <tr>
                  <td style={{ verticalAlign: "top", paddingBottom: "2px" }}>Kegiatan</td>
                  <td style={{ verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ verticalAlign: "top", paddingRight: "14px" }}>{kegiatan}</td>
                  <td colSpan={3}></td>
                </tr>
                <tr>
                  <td style={{ verticalAlign: "top", paddingBottom: "4px" }}>Sub Kegiatan</td>
                  <td style={{ verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ verticalAlign: "top", paddingRight: "14px" }}>{subKegiatan}</td>
                  <td style={{ verticalAlign: "top" }}>Tanggal</td>
                  <td style={{ verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ verticalAlign: "top" }}>{bkTanggal}</td>
                </tr>
                <tr>
                  <td style={{ verticalAlign: "top", paddingTop: "2px" }}>Kode Rekening</td>
                  <td style={{ verticalAlign: "top", textAlign: "center", paddingTop: "2px" }}>:</td>
                  <td style={{ verticalAlign: "top", paddingTop: "2px" }}>{kodeRekening}</td>
                  <td colSpan={3}></td>
                </tr>
              </tbody>
            </table>

            {/* TITLE */}
            <div
              className="kwitansi-title"
              style={{
                textAlign: "center",
                textDecoration: "underline",
                fontSize: "14pt",
                letterSpacing: "0.5px",
                margin: "10px 0 12px 0",
                fontWeight: "normal",
              }}
            >
              KWITANSI
            </div>

            {/* PAYMENT INFO */}
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td style={{ width: "130px", verticalAlign: "top", paddingBottom: "4px" }}>Sudah Terima Dari</td>
                  <td style={{ width: "14px", verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td style={{ verticalAlign: "top", paddingBottom: "4px" }}>{sudahTerimaDari}</td>
                </tr>
                <tr>
                  <td style={{ verticalAlign: "top", paddingBottom: "4px" }}>Uang sebanyak</td>
                  <td style={{ verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td
                    className="bold-italic"
                    style={{ verticalAlign: "top", paddingBottom: "4px", fontWeight: "bold", fontStyle: "italic" }}
                  >
                    {activeTerbilang}
                  </td>
                </tr>
                <tr>
                  <td style={{ verticalAlign: "top", paddingBottom: "4px" }}>Untuk Pembayaran</td>
                  <td style={{ verticalAlign: "top", textAlign: "center" }}>:</td>
                  <td
                    className={untukPembayaranAlign === "justify" ? "text-justify" : "text-left"}
                    style={{
                      verticalAlign: "top",
                      textAlign: untukPembayaranAlign,
                      textAlignLast: "left",
                      overflowWrap: "break-word",
                      wordSpacing: "normal",
                      paddingBottom: "4px",
                    }}
                  >
                    {renderCleanJustifiedText(untukPembayaran)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* TERBILANG BOX + RIGHT SIGN HEADER */}
            <div
              className="terbilang-row-wrap"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginTop: "12px",
                marginBottom: "4px",
              }}
            >
              <div
                className="terbilang-double-line"
                style={{
                  width: "55%",
                  borderTop: "2px solid #000",
                  borderBottom: "2px solid #000",
                  padding: "6px 4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                }}
              >
                <span className="terbilang-label" style={{ fontWeight: "bold", fontStyle: "italic", whiteSpace: "nowrap" }}>
                  Terbilang Rp.
                </span>
                <div
                  className="terbilang-amount-box"
                  style={{
                    border: "1.5px solid #000",
                    padding: "3px 18px",
                    minWidth: "165px",
                    textAlign: "center",
                    fontWeight: "bold",
                    fontStyle: "italic",
                  }}
                >
                  {formatRupiahWithCents(activeTotal)}
                </div>
              </div>

              <div className="right-date-header" style={{ width: "40%", textAlign: "center", paddingTop: "24px" }}>
                <div style={{ whiteSpace: "pre-wrap" }}>{signLocationDate}</div>
              </div>
            </div>

            {/* 2x2 SIGNATURES GRID */}
            <table className="sig-grid" style={{ width: "100%", borderCollapse: "collapse", marginTop: "2px" }}>
              <tbody>
                <tr>
                  {/* Row 1 Left: PPTK */}
                  <td className="sig-cell" style={{ width: "50%", textAlign: "center", padding: "2px 10px" }}>
                    <div>Mengetahui,</div>
                    <div>PPTK</div>
                    <div className="sig-space" style={{ height: "52px" }}></div>
                    <div className="sig-name" style={{ textDecoration: "underline" }}>{pptkName}</div>
                    <div>NIP. {pptkNip}</div>
                  </td>

                  {/* Row 1 Right: Penerima Uang */}
                  <td className="sig-cell" style={{ width: "50%", textAlign: "center", padding: "2px 10px" }}>
                    <div>Tanda terima uang,</div>
                    <div style={{ height: "16px" }}></div>
                    <div className="sig-space" style={{ height: "52px" }}></div>
                    <div className="sig-name" style={{ textDecoration: "underline" }}>{penerimaName}</div>
                    <div>{penerimaNip && penerimaNip !== "-" ? `NIP. ${penerimaNip}` : ""}</div>
                  </td>
                </tr>

                <tr>
                  {/* Row 2 Left: Pengguna Anggaran */}
                  <td className="sig-cell" style={{ width: "50%", textAlign: "center", padding: "14px 10px 4px 10px" }}>
                    <div>Setuju dibayar :</div>
                    <div>Pengguna Anggaran</div>
                    <div className="sig-space" style={{ height: "52px" }}></div>
                    <div className="sig-name" style={{ textDecoration: "underline" }}>{paName}</div>
                    <div>NIP. {paNip}</div>
                  </td>

                  {/* Row 2 Right: Bendahara Pengeluaran */}
                  <td className="sig-cell" style={{ width: "50%", textAlign: "center", padding: "14px 10px 4px 10px" }}>
                    <div>Lunas dibayar :</div>
                    <div>Bendahara Pengeluaran,</div>
                    <div className="sig-space" style={{ height: "52px" }}></div>
                    <div className="sig-name" style={{ textDecoration: "underline" }}>{bendaharaName}</div>
                    <div>NIP. {bendaharaNip}</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
