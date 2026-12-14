import React, { useState, useEffect } from "react";
import { Employee, Travel } from "../types";
import { Printer, FileBadge2, Settings, Eye, FileText, CheckCircle2, ZoomIn, ZoomOut, X, Sparkles, Users, UserCheck } from "lucide-react";
import { TABALONG_LOGO_BASE64 } from "./TabalongLogo";
import { getFormattedPangkatGolongan } from "../utils/pangkat";
import { formatProperName, formatProperJabatan } from "../utils/formatters";

interface DocumentSuratTugasProps {
  key?: React.Key;
  travel: Travel;
  employees: Employee[];
}

export default function DocumentSuratTugas({ travel, employees }: DocumentSuratTugasProps) {
  const signatory = employees.find(e => e.id === travel.signatoryId);
  const participants = travel.employeeIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];

  const [showConfig, setShowConfig] = useState(false);
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [compactSpacing, setCompactSpacing] = useState(true);
  const [zoomScale, setZoomScale] = useState<number>(100);
  const [formatType, setFormatType] = useState<"standar" | "naskah_baru">("standar");
  const [docFontFamily, setDocFontFamily] = useState<"Arial" | "Times New Roman">("Arial");
  const [docFontSize, setDocFontSize] = useState<"12pt" | "11pt" | "10pt" | "14px">("12pt");
  const [signSpecialCode, setSignSpecialCode] = useState("");
  const [signCodeCase, setSignCodeCase] = useState<"as-is" | "uppercase" | "lowercase">("as-is");
  const [signCodeSize, setSignCodeSize] = useState<"9px" | "11px" | "13px" | "15px">("11px");
  const [dasarList, setDasarList] = useState<string[]>([]);
  const [dasarTextFormatBaru, setDasarTextFormatBaru] = useState("");
  const [untukTextFormatBaru, setUntukTextFormatBaru] = useState("");
  const [issuedCity, setIssuedCity] = useState("Tanjung");
  const [sigBoxHeight, setSigBoxHeight] = useState("55px");

  // Participant extra columns states (Jabatan dalam Tim & Keterangan)
  const [showJabatanTim, setShowJabatanTim] = useState<boolean>(true);
  const [showKeterangan, setShowKeterangan] = useState<boolean>(false);
  const [formatPeserta, setFormatPeserta] = useState<"list" | "tabel">("list");
  const [teamRoles, setTeamRoles] = useState<Record<string, string>>({});
  const [keteranganMap, setKeteranganMap] = useState<Record<string, string>>({});

  // Helper to format Indonesian dates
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

  const getDayNameIndo = (dateStr: string) => {
    if (!dateStr) return "";
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      return days[d.getDay()] || "";
    }
    return "";
  };

  const cleanSpacing = (str?: string): string => {
    if (!str) return "";
    return str
      .replace(/\s+/g, " ")
      .replace(/\s+([.,;:])/g, "$1")
      .trim();
  };

  const defaultDasarTextBaru = cleanSpacing(
    `Nota Dinas ${formatProperName(signatory?.name || "Diyanto, SE, MT, FRMP")} (${formatProperJabatan(signatory?.jabatan || "Inspektur Daerah")}) Inspektorat Daerah Kabupaten Tabalong Nomor ${travel.notaNumber || ""} tanggal ${formatIndoDate(travel.notaDate)} perihal Pengajuan Registrasi Perjalanan Dinas ${travel.destination || ""}.`
  );

  const defaultUntukTextBaru = cleanSpacing(
    `Melaksanakan Perjalanan Dinas dalam rangka: "${travel.purpose}" pada hari ${getDayNameIndo(travel.departureDate)}, ${formatIndoDate(travel.departureDate)}${travel.departureDate !== travel.returnDate ? ` s.d ${formatIndoDate(travel.returnDate)}` : ""} bertempat di ${travel.destination}.`
  );

  const calculateDays = (start: string, end: string) => {
    if (!start || !end) return 0;
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // inclusive
    return diffDays;
  };

  const durationDays = travel.customDates && travel.customDates.length > 0
    ? travel.customDates.length
    : calculateDays(travel.departureDate, travel.returnDate);

  const [prevTravelId, setPrevTravelId] = useState<string | null>(null);

  // Synchronize dasarList with current travel notaNumber, notaDate, and destination
  useEffect(() => {
    setDasarList(prev => {
      const notaDinasText = cleanSpacing(`Nota Dinas ${formatProperName(signatory?.name || "Diyanto, SE, MT, FRMP")} (${formatProperJabatan(signatory?.jabatan || "Inspektur")}) Inspektorat Daerah Kabupaten Tabalong Nomor ${travel.notaNumber || ""} tanggal ${formatIndoDate(travel.notaDate)} perihal Pengajuan Registrasi Perjalanan Dinas ${travel.destination || ""}.`);
      const hasNota = prev.some(d => d.startsWith("Nota Dinas"));
      if (hasNota) {
        return prev.map(d => d.startsWith("Nota Dinas") ? notaDinasText : d);
      }
      return prev;
    });
  }, [travel.notaNumber, travel.notaDate, travel.destination, signatory?.name, signatory?.jabatan]);

  // Synchronize or initialize default Dasar lists based on active travel and signatory configuration
  useEffect(() => {
    if (travel.id !== prevTravelId) {
      setPrevTravelId(travel.id);

      // Try to load cached values from localStorage
      const cacheKey = `sppd_doc_surattugas_cache_${travel.id}`;
      const cached = localStorage.getItem(cacheKey);

      if (cached) {
        try {
          const data = JSON.parse(cached);
          if (data.formatType !== undefined) setFormatType(data.formatType);
          if (data.dasarTextFormatBaru !== undefined) setDasarTextFormatBaru(cleanSpacing(data.dasarTextFormatBaru));
          if (data.untukTextFormatBaru !== undefined) setUntukTextFormatBaru(cleanSpacing(data.untukTextFormatBaru));
          if (data.issuedCity !== undefined) setIssuedCity(data.issuedCity);
          if (data.dasarList !== undefined && Array.isArray(data.dasarList)) {
            // Update the Nota Dinas entry with current travel values
            const notaDinasText = cleanSpacing(`Nota Dinas ${formatProperName(signatory?.name || "Diyanto, SE, MT, FRMP")} (${formatProperJabatan(signatory?.jabatan || "Inspektur")}) Inspektorat Daerah Kabupaten Tabalong Nomor ${travel.notaNumber || ""} tanggal ${formatIndoDate(travel.notaDate)} perihal Pengajuan Registrasi Perjalanan Dinas ${travel.destination || ""}.`);
            const syncedList = data.dasarList.map((d: string) => d.startsWith("Nota Dinas") ? notaDinasText : d);
            setDasarList(syncedList);
          }
          if (data.signSpecialCode !== undefined) setSignSpecialCode(data.signSpecialCode);
          if (data.signCodeCase !== undefined) setSignCodeCase(data.signCodeCase);
          if (data.signCodeSize !== undefined) setSignCodeSize(data.signCodeSize);
          if (data.docFontFamily !== undefined) setDocFontFamily(data.docFontFamily);
          if (data.docFontSize !== undefined) setDocFontSize(data.docFontSize);
          if (data.showJabatanTim !== undefined) setShowJabatanTim(data.showJabatanTim);
          if (data.showKeterangan !== undefined) setShowKeterangan(data.showKeterangan);
          if (data.formatPeserta !== undefined) setFormatPeserta(data.formatPeserta);
          if (data.teamRoles !== undefined) setTeamRoles(data.teamRoles);
          if (data.keteranganMap !== undefined) setKeteranganMap(data.keteranganMap);
          return;
        } catch (e) {
          console.error("Error parsing cached Surat Tugas", e);
        }
      }

      setFormatType("standar");
      setIssuedCity("Tanjung");
      setShowJabatanTim(true);
      setShowKeterangan(false);
      setFormatPeserta("list");
      setDasarTextFormatBaru(
        cleanSpacing(`Nota Dinas ${formatProperName(signatory?.name || "Diyanto, SE, MT, FRMP")} (${formatProperJabatan(signatory?.jabatan || "Inspektur Daerah")}) Inspektorat Daerah Kabupaten Tabalong Nomor ${travel.notaNumber || ""} tanggal ${formatIndoDate(travel.notaDate)} perihal Pengajuan Registrasi Perjalanan Dinas ${travel.destination || ""}.`)
      );
      setUntukTextFormatBaru(
        cleanSpacing(`Melaksanakan Perjalanan Dinas dalam rangka: "${travel.purpose}" pada hari ${getDayNameIndo(travel.departureDate)}, ${formatIndoDate(travel.departureDate)}${travel.departureDate !== travel.returnDate ? ` s.d ${formatIndoDate(travel.returnDate)}` : ""} bertempat di ${travel.destination}.`)
      );
      setDasarList([
        "Peraturan Daerah Kabupaten Tabalong Nomor 3 Tahun 2021 tentang Organisasi dan Tata Kerja Inspektorat Daerah Kabupaten Tabalong.",
        cleanSpacing(`Nota Dinas ${formatProperName(signatory?.name || "Diyanto, SE, MT, FRMP")} (${formatProperJabatan(signatory?.jabatan || "Inspektur")}) Inspektorat Daerah Kabupaten Tabalong Nomor ${travel.notaNumber || ""} tanggal ${formatIndoDate(travel.notaDate)} perihal Pengajuan Registrasi Perjalanan Dinas ${travel.destination || ""}.`)
      ]);
    }
  }, [travel.id, travel.notaNumber, travel.notaDate, travel.destination, travel.purpose, travel.departureDate, travel.returnDate, signatory?.id, signatory?.name, signatory?.jabatan, prevTravelId]);

  // Save changes to localStorage on any state change
  useEffect(() => {
    if (!travel.id) return;
    const cacheKey = `sppd_doc_surattugas_cache_${travel.id}`;
    const data = {
      formatType,
      dasarTextFormatBaru,
      untukTextFormatBaru,
      issuedCity,
      dasarList,
      signSpecialCode,
      signCodeCase,
      signCodeSize,
      docFontFamily,
      docFontSize,
      showJabatanTim,
      showKeterangan,
      formatPeserta,
      teamRoles,
      keteranganMap
    };
    localStorage.setItem(cacheKey, JSON.stringify(data));
  }, [travel.id, formatType, dasarTextFormatBaru, untukTextFormatBaru, issuedCity, dasarList, signSpecialCode, signCodeCase, signCodeSize, docFontFamily, docFontSize, showJabatanTim, showKeterangan, formatPeserta, teamRoles, keteranganMap]);

  // Helper to split a combined text entry into a list of individual cleaned legal references
  const getFlattenedDasarList = () => {
    const flattened: string[] = [];
    
    dasarList.forEach(item => {
      if (!item) return;
      
      let cleanItem = item.trim();
      
      // Check if item has embedded numbers like "2. ", "3. " or "; 2. "
      const embeddedRegex = /(?:;\s*|\s+|^)\b(\d+)[\.\)]\s+/g;
      const matches = [...cleanItem.matchAll(embeddedRegex)];
      const hasEmbeddedNumbers = matches.some(match => {
        const num = parseInt(match[1], 10);
        return num >= 2;
      });
      
      if (hasEmbeddedNumbers) {
        const splitIndices: { index: number; num: number; length: number }[] = [];
        embeddedRegex.lastIndex = 0;
        let match;
        while ((match = embeddedRegex.exec(cleanItem)) !== null) {
          const num = parseInt(match[1], 10);
          if (num > 1) { // Only split on 2, 3, etc.
            splitIndices.push({
              index: match.index,
              num: num,
              length: match[0].length
            });
          }
        }
        
        splitIndices.sort((a, b) => a.index - b.index);
        
        if (splitIndices.length > 0) {
          // Add first segment
          let firstText = cleanItem.substring(0, splitIndices[0].index).trim();
          const leadingNumRegex = /^\d+[\.\)]\s*/;
          if (leadingNumRegex.test(firstText)) {
            firstText = firstText.replace(leadingNumRegex, "");
          }
          if (firstText) {
            flattened.push(firstText);
          }
          
          // Add middle segments
          for (let i = 0; i < splitIndices.length; i++) {
            const start = splitIndices[i].index + splitIndices[i].length;
            const end = i < splitIndices.length - 1 ? splitIndices[i + 1].index : cleanItem.length;
            let text = cleanItem.substring(start, end).trim();
            if (leadingNumRegex.test(text)) {
              text = text.replace(leadingNumRegex, "");
            }
            if (text) {
              flattened.push(text);
            }
          }
        } else {
          flattened.push(cleanItem);
        }
      } else {
        flattened.push(cleanItem);
      }
    });
    
    return flattened;
  };

  // Helper to format/beautify long or manual list items to look neat
  const renderFormattedDasarItem = (item: string) => {
    if (!item) return null;

    let cleanItem = item.trim();
    const leadingNumRegex = /^\d+[\.\)]\s*/;
    if (leadingNumRegex.test(cleanItem)) {
      cleanItem = cleanItem.replace(leadingNumRegex, "");
    }

    return (
      <span 
        className="text-justify inline text-slate-900"
        style={{
          fontFamily: docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif',
          fontSize: docFontSize,
          lineHeight: '1.5',
          textAlign: 'justify',
          textAlignLast: 'left',
          textJustify: 'inter-word',
          letterSpacing: 'normal',
          wordSpacing: 'normal'
        }}
      >
        {cleanSpacing(cleanItem)}
      </span>
    );
  };

  const handlePrint = () => {
    const docContainer = document.getElementById("surat-tugas-printable");
    if (docContainer) {
      // Clone the element to avoid mutating live screen DOM
      const clone = docContainer.cloneNode(true) as HTMLElement;
      
      // Remove any print-hidden or print:hidden elements
      const hiddenElements = clone.querySelectorAll(".print-hidden, .print\\:hidden, [class*='print-hidden'], [class*='print:hidden']");
      hiddenElements.forEach(el => el.remove());

      const fontCssFamily = docFontFamily === "Arial" 
        ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" 
        : '"Times New Roman", Times, serif';

      const printContent = clone.innerHTML;
      const printWindow = window.open("", "", "height=800,width=700");
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Surat Tugas - ${travel.taskLetterNumber.replace(/\//g, '_')}</title>
              <style>
                body {
                  font-family: ${fontCssFamily};
                  font-size: ${docFontSize};
                  line-height: 1.45;
                  color: #000;
                  background-color: #fff;
                  margin: 0;
                  padding: 0;
                }
                .text-center { text-align: center; }
                .text-right { text-align: right; }
                .text-justify { 
                  text-align: justify; 
                  text-align-last: left;
                  text-justify: inter-word;
                  letter-spacing: normal;
                  word-spacing: normal;
                }
                .font-bold { font-weight: normal !important; }
                .uppercase { text-transform: uppercase; }
                
                /* Letterhead Kop */
                .kop-header {
                  position: relative;
                  border-bottom: 4px double #000;
                  padding-bottom: 8px;
                  margin-bottom: 14px;
                  text-align: center;
                  min-height: 75px;
                  display: block;
                  font-family: ${fontCssFamily};
                }
                .kop-logo-container {
                  position: absolute;
                  left: 0;
                  top: 50%;
                  transform: translateY(-50%);
                  display: flex;
                  align-items: center;
                }
                .kop-logo {
                  height: 75px;
                  width: 65px;
                  object-fit: contain;
                }
                .kop-text-container {
                  padding-left: 75px;
                  padding-right: 75px;
                  text-align: center;
                  display: block;
                  width: 100%;
                  box-sizing: border-box;
                }
                .kop-pemkab {
                  font-size: 15px;
                  font-weight: normal;
                  letter-spacing: 0.5px;
                  margin: 0;
                  line-height: 1.2;
                }
                .kop-instansi {
                  font-size: 19px;
                  font-weight: normal;
                  letter-spacing: 0.5px;
                  margin: 0;
                  margin-top: 2px;
                  line-height: 1.2;
                }
                .kop-alamat {
                  font-size: 10.5px;
                  margin: 0;
                  margin-top: 3px;
                  line-height: 1.2;
                }
                .kop-laman {
                  font-size: 10.5px;
                  margin: 0;
                  margin-top: 1px;
                  line-height: 1.2;
                }
                
                /* title */
                .doc-title {
                  font-size: 16px;
                  font-weight: normal;
                  text-decoration: underline;
                  margin-top: 8px;
                  margin-bottom: 2px;
                }
                .doc-subtitle {
                  font-size: ${docFontSize};
                  margin-bottom: 12px;
                }
                
                table td, td, th {
                  vertical-align: top !important;
                }
                .align-top {
                  vertical-align: top !important;
                }
                ol, ul {
                  margin-top: 0 !important;
                  margin-bottom: 0 !important;
                }
                
                /* Dasar Block */
                .dasar-table {
                  width: 100%;
                  border-collapse: collapse;
                  margin-bottom: 10px;
                  font-size: ${docFontSize};
                  font-family: ${fontCssFamily};
                }
                .dasar-table td {
                  padding: 0 4px;
                  vertical-align: top !important;
                  line-height: 1.5;
                  letter-spacing: normal;
                }
                
                /* Rigid Flexbox Layout for Dasar, Kepada, Untuk */
                .doc-rigid-row {
                  display: flex !important;
                  flex-direction: row !important;
                  align-items: flex-start !important;
                  justify-content: flex-start !important;
                  width: 100% !important;
                  margin-bottom: 10px !important;
                  page-break-inside: auto !important;
                }
                .doc-rigid-label {
                  width: 80px !important;
                  min-width: 80px !important;
                  max-width: 80px !important;
                  flex: 0 0 80px !important;
                  flex-shrink: 0 !important;
                  align-self: flex-start !important;
                  vertical-align: top !important;
                  text-align: left !important;
                  line-height: 1.5 !important;
                  color: #000 !important;
                  font-weight: normal !important;
                  padding: 0 4px 0 0 !important;
                  margin: 0 !important;
                }
                .doc-rigid-colon {
                  width: 20px !important;
                  min-width: 20px !important;
                  max-width: 20px !important;
                  flex: 0 0 20px !important;
                  flex-shrink: 0 !important;
                  text-align: center !important;
                  align-self: flex-start !important;
                  vertical-align: top !important;
                  line-height: 1.5 !important;
                  color: #000 !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }
                .doc-rigid-content {
                  flex: 1 1 0% !important;
                  min-width: 0 !important;
                  align-self: flex-start !important;
                  vertical-align: top !important;
                  line-height: 1.5 !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }
                .participant-card {
                  width: 100% !important;
                  break-inside: avoid !important;
                  page-break-inside: avoid !important;
                }
                
                /* Layout utilities */
                .flex { display: flex !important; }
                .flex-col { flex-direction: column !important; }
                .items-start { align-items: flex-start !important; }
                .items-center { align-items: center !important; }
                .items-end { align-items: flex-end !important; }
                .justify-center { justify-content: center !important; }
                .justify-end { justify-content: flex-end !important; }
                .self-start { align-self: flex-start !important; }
                .self-end { align-self: flex-end !important; }
                .shrink-0 { flex-shrink: 0 !important; }
                .flex-1 { flex: 1 1 0% !important; min-width: 0 !important; }
                .text-left { text-align: left !important; }
                .ml-auto { margin-left: auto !important; }
                .clear-both { clear: both !important; }
                .m-0 { margin: 0 !important; }
                .mt-0\.5 { margin-top: 2px !important; }
                .mt-1 { margin-top: 4px !important; }
                .mt-2 { margin-top: 8px !important; }
                .mt-6 { margin-top: 24px !important; }
                .mb-1\.5 { margin-bottom: 6px !important; }
                .my-1\.5 { margin-top: 6px !important; margin-bottom: 6px !important; }
                .py-0\.5 { padding-top: 2px !important; padding-bottom: 2px !important; }
                .pr-1 { padding-right: 4px !important; }
                .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
                .pb-1 { padding-bottom: 4px !important; }
                .leading-tight { line-height: 1.25 !important; }
                .w-6 { width: 24px !important; min-width: 24px !important; }
                .w-20 { width: 80px !important; min-width: 80px !important; }
                .w-36 { width: 135px !important; min-width: 135px !important; }
                .w-4 { width: 16px !important; min-width: 16px !important; }
                .w-5 { width: 20px !important; min-width: 20px !important; }
                .w-64 { width: 256px !important; }
                .w-72 { width: 288px !important; }
                .w-full { width: 100% !important; }
                .border-none { border: none !important; }
                .border-b { border-bottom: 1px solid #000 !important; }
                .space-y-1 > * + * { margin-top: 4px !important; }
                .space-y-2 > * + * { margin-top: 8px !important; }

                /* Memerintahkan */
                .memperin {
                  font-size: 13.5px;
                  font-weight: normal;
                  letter-spacing: 0.5px;
                  text-align: center;
                  margin: 10px 0 8px 0;
                }

                /* Participants */
                .participants-list-table {
                  width: 100%;
                  border-collapse: collapse;
                  margin-bottom: 8px;
                  font-size: ${docFontSize};
                  font-family: ${fontCssFamily};
                }
                .participants-list-table td {
                  padding: 2px 4px;
                  vertical-align: top !important;
                  line-height: 1.5;
                }
                .table-participants {
                  width: 100% !important;
                  border-collapse: collapse !important;
                  border: 1px solid #000 !important;
                  margin-top: 4px !important;
                  margin-bottom: 8px !important;
                  font-size: ${docFontSize} !important;
                  font-family: ${fontCssFamily} !important;
                }
                .table-participants th, .table-participants td {
                  border: 1px solid #000 !important;
                  padding: 3px 6px !important;
                  vertical-align: top !important;
                  line-height: 1.35 !important;
                }
                .table-participants th {
                  font-weight: 600 !important;
                  text-align: center !important;
                  background-color: #f8fafc !important;
                }
                .border { border: 1px solid #000 !important; }
                .border-black { border-color: #000 !important; }
                .border-collapse { border-collapse: collapse !important; }

                /* Goals / Untuk */
                .untuk-list {
                  margin-left: 20px;
                  padding-left: 0;
                  margin-top: 0;
                  font-size: ${docFontSize};
                  text-align: justify;
                  text-align-last: left;
                  text-justify: inter-word;
                  letter-spacing: normal;
                  word-spacing: normal;
                  font-family: ${fontCssFamily};
                }
                .untuk-list li {
                  margin-bottom: 6px;
                  line-height: 1.5;
                }
                
                /* Signature block */
                .sig-container {
                  margin-top: 18px;
                  margin-left: auto !important;
                  align-self: flex-end !important;
                  width: 280px;
                  font-size: ${docFontSize};
                  font-family: ${fontCssFamily};
                  text-align: left;
                  page-break-inside: avoid;
                  break-inside: avoid;
                }
                .sig-box {
                  min-height: ${sigBoxHeight};
                  height: auto;
                  margin-bottom: 4px;
                }
                
                .whitespace-nowrap { white-space: nowrap !important; }
                .format-baru-table {
                  width: 100%;
                  border-collapse: collapse;
                  margin-bottom: 10px;
                  font-size: ${docFontSize};
                  font-family: ${fontCssFamily};
                }
                .format-baru-table td {
                  padding: 0 2px;
                  vertical-align: top !important;
                  line-height: 1.5;
                  letter-spacing: normal;
                }
                .format-baru-memperin {
                  font-size: 13.5px;
                  font-weight: normal;
                  letter-spacing: 0.5px;
                  text-align: center;
                  margin: 10px 0 8px 0;
                }
                .break-inside-avoid {
                  break-inside: avoid;
                  page-break-inside: avoid;
                }

                ${compactSpacing ? `
                  .kop-header { margin-bottom: 10px !important; padding-bottom: 6px !important; }
                  .doc-title { margin-top: 4px !important; margin-bottom: 1px !important; }
                  .doc-subtitle { margin-bottom: 8px !important; }
                  .doc-rigid-row { margin-bottom: 7px !important; }
                  .memperin, .format-baru-memperin { margin-top: 6px !important; margin-bottom: 6px !important; padding-top: 2px !important; padding-bottom: 2px !important; }
                  .sig-container { margin-top: 10px !important; }
                  .space-y-2 > * + * { margin-top: 4px !important; }
                ` : ''}

                @media print {
                  body { margin: 0 !important; padding: 0 !important; }
                  @page { size: A4 portrait; margin: 1.5cm 2cm 1.5cm 2cm; }
                }
              </style>
            </head>
            <body>
              ${printContent}
            </body>
          </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
          printWindow.close();
        }, 300);
      }
    }
  };

  const renderParticipantsContent = (prefix: string) => {
    if (formatPeserta === "tabel") {
      return (
        <div className="w-full my-1 overflow-x-auto">
          <table className="table-participants w-full border-collapse border border-black text-black text-left" style={{ fontSize: docFontSize }}>
            <thead>
              <tr className="bg-slate-50 font-normal">
                <th className="border border-black p-1 text-center font-normal" style={{ width: '28px' }}>No</th>
                <th className="border border-black p-1.5 font-normal">Nama / NIP</th>
                <th className="border border-black p-1.5 font-normal">Pangkat / Gol</th>
                <th className="border border-black p-1.5 font-normal">Jabatan</th>
                {showJabatanTim && (
                  <th className="border border-black p-1.5 font-normal text-center" style={{ minWidth: '110px' }}>Jabatan dalam Tim</th>
                )}
                {showKeterangan && (
                  <th className="border border-black p-1.5 font-normal text-center" style={{ minWidth: '95px' }}>Keterangan</th>
                )}
              </tr>
            </thead>
            <tbody>
              {participants.map((emp, index) => {
                const roleVal = teamRoles[emp.id] ?? (index === 0 ? "Ketua Tim" : "Anggota Tim");
                const ketVal = keteranganMap[emp.id] ?? "";
                return (
                  <tr key={`${prefix}-tab-${emp.id}-${index}`} className="break-inside-avoid">
                    <td className="border border-black p-1 text-center text-black" style={{ width: '28px' }}>
                      {index + 1}
                    </td>
                    <td className="border border-black p-1 px-1.5">
                      <div className="text-black font-normal">{formatProperName(emp.name)}</div>
                      <div className="text-[11px] text-slate-800 leading-none mt-0.5">
                        {emp.nip !== "-" ? `NIP. ${emp.nip}` : "Non-ASN"}
                      </div>
                    </td>
                    <td className="border border-black p-1 px-1.5 text-black">
                      {emp.pangkat !== "-" ? getFormattedPangkatGolongan(emp.pangkat) : "-"}
                    </td>
                    <td className="border border-black p-1 px-1.5 text-black">
                      {formatProperJabatan(emp.jabatan)}
                    </td>
                    {showJabatanTim && (
                      <td className="border border-black p-1 px-1.5 text-black font-medium">
                        <span
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) => {
                            const val = e.currentTarget.innerText.trim();
                            setTeamRoles(prev => ({ ...prev, [emp.id]: val }));
                          }}
                          className="hover:bg-amber-50 focus:bg-amber-100 rounded px-1 -mx-1 outline-none transition cursor-text block"
                          title="Klik untuk mengubah Jabatan dalam Tim"
                        >
                          {roleVal}
                        </span>
                      </td>
                    )}
                    {showKeterangan && (
                      <td className="border border-black p-1 px-1.5 text-black">
                        <span
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) => {
                            const val = e.currentTarget.innerText.trim();
                            setKeteranganMap(prev => ({ ...prev, [emp.id]: val }));
                          }}
                          className="hover:bg-amber-50 focus:bg-amber-100 rounded px-1 -mx-1 outline-none transition cursor-text block"
                          title="Klik untuk mengubah Keterangan"
                        >
                          {ketVal || "-"}
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }

    return (
      <div className="w-full text-xs md:text-sm text-black text-left flex flex-col space-y-2">
        {participants.map((emp, index) => {
          const roleVal = teamRoles[emp.id] ?? (index === 0 ? "Ketua Tim" : "Anggota Tim");
          const ketVal = keteranganMap[emp.id] ?? "";
          return (
            <div key={`${prefix}-p-${emp.id}-${index}`} className="participant-card w-full break-inside-avoid">
              {/* 1. Nama */}
              <div className="flex items-start w-full py-0.5">
                <div className="w-6 shrink-0 self-start text-black font-normal" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}>
                  {participants.length > 1 ? `${index + 1}.` : "1."}
                </div>
                <div className="w-36 shrink-0 self-start text-black whitespace-nowrap" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                  Nama
                </div>
                <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                <div className="flex-1 self-start text-black font-normal" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                  {formatProperName(emp.name)}
                </div>
              </div>
              {/* Pangkat/Golongan */}
              <div className="flex items-start w-full py-0.5">
                <div className="w-6 shrink-0 self-start" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}></div>
                <div className="w-36 shrink-0 self-start text-black whitespace-nowrap" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                  Pangkat/Golongan
                </div>
                <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                <div className="flex-1 self-start text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                  {emp.pangkat !== "-" ? getFormattedPangkatGolongan(emp.pangkat) : "Non-Eselon / Non-ASN"}
                </div>
              </div>
              {/* NIP */}
              <div className="flex items-start w-full py-0.5">
                <div className="w-6 shrink-0 self-start" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}></div>
                <div className="w-36 shrink-0 self-start text-black whitespace-nowrap" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                  NIP
                </div>
                <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                <div className="flex-1 self-start font-mono text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                  {emp.nip !== "-" ? emp.nip : "-"}
                </div>
              </div>
              {/* Jabatan */}
              <div className="flex items-start w-full py-0.5">
                <div className="w-6 shrink-0 self-start" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}></div>
                <div className="w-36 shrink-0 self-start text-black whitespace-nowrap" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                  Jabatan
                </div>
                <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                <div className="flex-1 self-start text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                  {formatProperJabatan(emp.jabatan)}
                </div>
              </div>
              {/* Jabatan dalam Tim (Optional) */}
              {showJabatanTim && (
                <div className="flex items-start w-full py-0.5">
                  <div className="w-6 shrink-0 self-start" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}></div>
                  <div className="w-36 shrink-0 self-start text-black whitespace-nowrap font-medium" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                    Jabatan dalam Tim
                  </div>
                  <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                  <div className="flex-1 self-start text-black font-semibold" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const val = e.currentTarget.innerText.trim();
                        setTeamRoles(prev => ({ ...prev, [emp.id]: val }));
                      }}
                      className="hover:bg-amber-50 focus:bg-amber-100 rounded px-1 -mx-1 outline-none transition cursor-text inline-block"
                      title="Klik untuk mengubah Jabatan dalam Tim"
                    >
                      {roleVal}
                    </span>
                  </div>
                </div>
              )}
              {/* Keterangan (Optional) */}
              {showKeterangan && (
                <div className="flex items-start w-full py-0.5">
                  <div className="w-6 shrink-0 self-start" style={{ width: '24px', flexShrink: 0, alignSelf: 'flex-start' }}></div>
                  <div className="w-36 shrink-0 self-start text-black whitespace-nowrap" style={{ width: '135px', flexShrink: 0, alignSelf: 'flex-start' }}>
                    Keterangan
                  </div>
                  <div className="w-4 shrink-0 self-start text-center text-black" style={{ width: '16px', flexShrink: 0, alignSelf: 'flex-start' }}>:</div>
                  <div className="flex-1 self-start text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start' }}>
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const val = e.currentTarget.innerText.trim();
                        setKeteranganMap(prev => ({ ...prev, [emp.id]: val }));
                      }}
                      className="hover:bg-amber-50 focus:bg-amber-100 rounded px-1 -mx-1 outline-none transition cursor-text inline-block"
                      title="Klik untuk mengubah Keterangan"
                    >
                      {ketVal || "-"}
                    </span>
                  </div>
                </div>
              )}
              {index < participants.length - 1 && (
                <div className="h-1 border-b border-dashed border-stone-200 my-1"></div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-150 p-6 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-2">
            <FileBadge2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Format Surat Tugas:</span>
          </span>
          {/* Format selector buttons */}
          <div className="flex items-center bg-slate-200/90 p-1 rounded-xl border border-slate-300">
            <button
              type="button"
              onClick={() => setFormatType("standar")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                formatType === "standar"
                  ? "bg-white text-blue-700 font-bold shadow-xs border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Format Standar (Lama)</span>
            </button>
            <button
              type="button"
              onClick={() => setFormatType("naskah_baru")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                formatType === "naskah_baru"
                  ? "bg-white text-emerald-700 font-bold shadow-xs border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>Format Baru (Naskah Dinas)</span>
            </button>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPrintMode(!isPrintMode)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition duration-150 cursor-pointer ${
              isPrintMode 
                ? "bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-300" 
                : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
            }`}
            title="Lihat tata letak dalam ukuran lembar A4 sesungguhnya dengan gaya cetak teroptimasi"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isPrintMode ? "Print Mode (A4) Aktif" : "Print Mode (A4)"}</span>
          </button>

          <button
            onClick={() => setShowConfig(!showConfig)}
            className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg border transition duration-150 cursor-pointer ${
              showConfig 
                ? "bg-slate-200 border-slate-300 text-slate-800" 
                : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            {showConfig ? "Sembunyikan Pengaturan" : "Sesuaikan Dokumen"}
          </button>
          
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Surat Tugas
          </button>
        </div>
      </div>

      {/* QUICK COLUMN TOGGLES & BENTUK DAFTAR BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-blue-50/80 via-slate-50 to-indigo-50/70 p-3 rounded-xl border border-blue-200/80 text-xs shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-slate-700 flex items-center gap-1.5 pr-1">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Kolom Peserta:</span>
          </span>

          {/* Toggle Jabatan dalam Tim */}
          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-xs cursor-pointer select-none transition ${
            showJabatanTim 
              ? "bg-blue-600 border-blue-600 text-white font-semibold ring-1 ring-blue-300" 
              : "bg-white border-slate-250 text-slate-600 hover:bg-slate-50"
          }`}>
            <input
              type="checkbox"
              checked={showJabatanTim}
              onChange={(e) => setShowJabatanTim(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5 cursor-pointer accent-blue-600"
            />
            <span className="text-xs">Jabatan dalam Tim</span>
            {showJabatanTim && (
              <span className="text-[10px] bg-white/20 text-white font-bold px-1.5 py-0.2 rounded-full">
                Tampil
              </span>
            )}
          </label>

          {/* Toggle Keterangan */}
          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-xs cursor-pointer select-none transition ${
            showKeterangan 
              ? "bg-emerald-600 border-emerald-600 text-white font-semibold ring-1 ring-emerald-300" 
              : "bg-white border-slate-250 text-slate-600 hover:bg-slate-50"
          }`}>
            <input
              type="checkbox"
              checked={showKeterangan}
              onChange={(e) => setShowKeterangan(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer accent-emerald-600"
            />
            <span className="text-xs">Keterangan</span>
            {showKeterangan && (
              <span className="text-[10px] bg-white/20 text-white font-bold px-1.5 py-0.2 rounded-full">
                Tampil
              </span>
            )}
          </label>
        </div>

        {/* Format Peserta: List vs Tabel */}
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-250 shadow-2xs">
          <span className="text-[11px] text-slate-500 px-1.5 font-medium">Tampilan:</span>
          <button
            type="button"
            onClick={() => setFormatPeserta("list")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
              formatPeserta === "list"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
            title="Tampilkan peserta dalam susunan baris berurutan"
          >
            Daftar (List)
          </button>
          <button
            type="button"
            onClick={() => setFormatPeserta("tabel")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
              formatPeserta === "tabel"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
            title="Tampilkan peserta dalam bentuk tabel matriks dengan kolom"
          >
            Tabel Kolom
          </button>
        </div>
      </div>

      {showConfig && (
        <div className="bg-slate-50 border border-slate-200 p-5 rounded-xl space-y-4 animate-fadeIn">
          <div className="border-b border-slate-200 pb-2">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Settings className="w-4 h-4 text-blue-500" />
              Kontrol Redaksi & Tata Letak Surat Tugas
            </h4>
          </div>

          {/* PILIHAN FORMAT DI PENGATURAN */}
          <div className="bg-white p-3 rounded-lg border border-slate-150 space-y-2">
            <label className="text-[10px] text-blue-600 font-bold block uppercase tracking-wider">
              Pilihan Format Dokumen
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormatType("standar")}
                className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                  formatType === "standar"
                    ? "bg-blue-50 border-blue-400 text-blue-900"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="font-bold text-xs">Format Standar (Lama)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Dasar berbutir angka, tabel penugasan, dan butir instruksi 5 poin.</div>
              </button>

              <button
                type="button"
                onClick={() => setFormatType("naskah_baru")}
                className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                  formatType === "naskah_baru"
                    ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Format Baru (Naskah Dinas)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Tata letak naratif sesuai contoh perbup/undangan, kolom rata, ringkas dan rapi.</div>
              </button>
            </div>
          </div>

          {/* KHUSUS FORMAT BARU: EDIT REDAKSI DASAR & UNTUK */}
          {formatType === "naskah_baru" && (
            <div className="bg-emerald-50/40 p-4 rounded-lg border border-emerald-200 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
                <label className="text-[10px] text-emerald-800 font-extrabold block uppercase tracking-wider">
                  Pengaturan Khusus Format Baru
                </label>
                <span className="text-[10px] text-emerald-700 font-medium bg-emerald-100 px-2 py-0.5 rounded">
                  Sesuai Contoh Naskah
                </span>
              </div>

              {/* DASAR FORMAT BARU */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-700">Teks Dasar:</label>
                  <button
                    type="button"
                    onClick={() => setDasarTextFormatBaru(defaultDasarTextBaru)}
                    className="text-[9px] text-blue-600 hover:underline cursor-pointer font-medium"
                  >
                    Reset ke Standar Nota Dinas
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={dasarTextFormatBaru}
                  onChange={(e) => setDasarTextFormatBaru(e.target.value)}
                  placeholder="Contoh: Undangan Rapat Pendampingan Pengisian Data Gender dan Anak Nomor..."
                  className="w-full text-xs p-2 bg-white border border-emerald-250 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* UNTUK FORMAT BARU */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-700">Teks Untuk:</label>
                  <button
                    type="button"
                    onClick={() => setUntukTextFormatBaru(defaultUntukTextBaru)}
                    className="text-[9px] text-blue-600 hover:underline cursor-pointer font-medium"
                  >
                    Reset ke Standar Perjalanan Dinas
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={untukTextFormatBaru}
                  onChange={(e) => setUntukTextFormatBaru(e.target.value)}
                  placeholder="Contoh: Menghadiri Rapat sesuai tersebut di atas pada hari Selasa, 22 September 2026 di..."
                  className="w-full text-xs p-2 bg-white border border-emerald-250 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* TEMPAT DIKELUARKAN */}
              <div className="w-full sm:w-1/2">
                <label className="text-[10px] font-bold text-slate-700 block mb-1">Kota Dikeluarkan:</label>
                <input
                  type="text"
                  value={issuedCity}
                  onChange={(e) => setIssuedCity(e.target.value)}
                  placeholder="Tanjung"
                  className="w-full text-xs p-2 bg-white border border-emerald-250 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}

          {/* EDIT REDAKSI DASAR SURAT TUGAS (KHUSUS FORMAT STANDAR) */}
          {formatType === "standar" && (
            <div className="bg-white p-4 rounded-lg border border-slate-150 space-y-3">
              <div className="flex items-center justify-between border-b pb-1.5">
                <label className="text-[10px] text-blue-600 font-extrabold block uppercase tracking-wider">
                  Edit Redaksi Dasar Surat Tugas (Format Standar)
                </label>
                <button
                  type="button"
                  onClick={() => setDasarList([...dasarList, ""])}
                  className="text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-200 px-2.5 py-1 rounded-md hover:bg-blue-100 transition cursor-pointer"
                >
                  + Tambah Dasar Hukum/Nota
                </button>
              </div>
              
              <div className="space-y-3">
                {dasarList.map((item, index) => (
                  <div key={`edit-dasar-${index}`} className="flex flex-col gap-1 bg-slate-50/50 p-2.5 rounded-lg border border-slate-150">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-extrabold text-slate-500">Dasar Poin {index + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => {
                            const newList = [...dasarList];
                            const temp = newList[index];
                            newList[index] = newList[index - 1];
                            newList[index - 1] = temp;
                            setDasarList(newList);
                          }}
                          className="text-[9px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          title="Geser ke atas"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === dasarList.length - 1}
                          onClick={() => {
                            const newList = [...dasarList];
                            const temp = newList[index];
                            newList[index] = newList[index + 1];
                            newList[index + 1] = temp;
                            setDasarList(newList);
                          }}
                          className="text-[9px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          title="Geser ke bawah"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const newList = dasarList.filter((_, i) => i !== index);
                            setDasarList(newList);
                          }}
                          className="text-[9px] font-bold px-2 py-0.5 bg-rose-50 border border-rose-200 rounded text-rose-600 hover:bg-rose-100 cursor-pointer"
                          title="Hapus"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const newList = [...dasarList];
                        newList[index] = e.target.value;
                        setDasarList(newList);
                      }}
                      placeholder={`Ketik dasar poin ${index + 1} di sini...`}
                      className="w-full text-xs p-2 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                ))}
                {dasarList.length === 0 && (
                  <p className="text-[11px] text-slate-400 italic text-center py-2 animate-pulse">
                    Belum ada poin dasar. Klik "+ Tambah Dasar Hukum/Nota" di atas untuk menambahkan.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="bg-white p-3 rounded-lg border border-slate-150 space-y-2">
            <label className="text-[10px] text-emerald-600 font-bold block uppercase tracking-wider">KODE KHUSUS TANDA TANGAN (DI ANTARA JABATAN & NAMA)</label>
            <textarea
              rows={4}
              value={signSpecialCode}
              onChange={(e) => setSignSpecialCode(e.target.value)}
              placeholder="Contoh: Kode Khusus (Gunakan Enter, Spasi, atau Backspace untuk memindahkan lokasinya)"
              className="w-full text-xs p-1.5 bg-emerald-50/30 border border-emerald-200 rounded font-mono text-emerald-950 placeholder:text-emerald-700/50"
            />
            
            <div className="grid grid-cols-2 gap-1.5 mt-1 bg-emerald-50/20 p-1.5 rounded border border-emerald-100/60">
              <div>
                <label className="text-[8px] text-emerald-700 font-bold block mb-0.5">BESAR/KECIL HURUF (CASING)</label>
                <select
                  value={signCodeCase}
                  onChange={(e) => setSignCodeCase(e.target.value as any)}
                  className="w-full text-[10px] p-1 border border-emerald-250 rounded bg-white text-emerald-900 font-medium"
                >
                  <option value="as-is">Sesuai Ketikan</option>
                  <option value="uppercase">HURUF BESAR (UPPER)</option>
                  <option value="lowercase">huruf kecil (lower)</option>
                </select>
              </div>
              <div>
                <label className="text-[8px] text-emerald-700 font-bold block mb-0.5">UKURAN HURUF (SIZE)</label>
                <select
                  value={signCodeSize}
                  onChange={(e) => setSignCodeSize(e.target.value as any)}
                  className="w-full text-[10px] p-1 border border-emerald-250 rounded bg-white text-emerald-900 font-medium"
                >
                  <option value="9px">Kecil sekali (9px)</option>
                  <option value="11px">Sesuai Standard (11px)</option>
                  <option value="13px">Besar (13px)</option>
                  <option value="15px">Sangat Besar (15px)</option>
                </select>
              </div>
            </div>
          </div>

          {/* STANDARISASI HURUF (FONT & UKURAN) & RUANG TTD */}
          <div className="bg-white p-3 rounded-lg border border-slate-150 space-y-2">
            <label className="text-[10px] text-blue-600 font-bold block uppercase tracking-wider">Format Tampilan & Ruang Tanda Tangan (SRIKANDI)</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[9px] text-slate-500 block font-bold uppercase mb-0.5">Jenis Huruf</label>
                <select
                  value={docFontFamily}
                  onChange={(e) => setDocFontFamily(e.target.value as any)}
                  className="w-full text-xs p-1.5 border border-slate-250 rounded bg-slate-50 font-medium"
                >
                  <option value="Arial">Arial (Sesuai Permintaan)</option>
                  <option value="Times New Roman">Times New Roman</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] text-slate-500 block font-bold uppercase mb-0.5">Ukuran Huruf</label>
                <select
                  value={docFontSize}
                  onChange={(e) => setDocFontSize(e.target.value as any)}
                  className="w-full text-xs p-1.5 border border-slate-250 rounded bg-slate-50 font-medium"
                >
                  <option value="12pt">Ukuran 12 (12pt Standar)</option>
                  <option value="11pt">Ukuran 11 (11pt - Pas 1 Halaman)</option>
                  <option value="10pt">Ukuran 10 (10pt)</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] text-slate-500 block font-bold uppercase mb-0.5">Tinggi Ruang TTD / TTE</label>
                <select
                  value={sigBoxHeight}
                  onChange={(e) => setSigBoxHeight(e.target.value)}
                  className="w-full text-xs p-1.5 border border-slate-250 rounded bg-slate-50 font-medium"
                >
                  <option value="45px">Kompak (45px - TTE SRIKANDI)</option>
                  <option value="55px">Standar (55px - Pas 1 Halaman)</option>
                  <option value="75px">Sedang (75px)</option>
                  <option value="95px">Longgar (95px - Tanda Tangan Basah)</option>
                </select>
              </div>
            </div>
          </div>

          {/* PENGATURAN KOLOM PESERTA (JABATAN DALAM TIM & KETERANGAN) */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-150 pb-2">
              <div>
                <label className="text-[11px] text-blue-700 font-extrabold block uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" />
                  Pengaturan Kolom Peserta & Jabatan dalam Tim
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Sesuaikan tampilan kolom, peran tim (Ketua/Anggota/dll), dan keterangan untuk setiap personil yang ditugaskan.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const roles: Record<string, string> = {};
                    participants.forEach((p, idx) => {
                      roles[p.id] = idx === 0 ? "Ketua Tim" : "Anggota Tim";
                    });
                    setTeamRoles(roles);
                  }}
                  className="text-[10px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded cursor-pointer transition"
                >
                  Set Default (Ketua & Anggota)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-150">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showJabatanTim}
                  onChange={(e) => setShowJabatanTim(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5 cursor-pointer accent-blue-600"
                />
                <div>
                  <div className="text-xs font-bold text-slate-800">Tampilkan Kolom "Jabatan dalam Tim"</div>
                  <div className="text-[11px] text-slate-500">
                    Menampilkan posisi personil dalam penugasan (contoh: Penanggung Jawab, Pengendali Teknis, Ketua Tim, Anggota).
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showKeterangan}
                  onChange={(e) => setShowKeterangan(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 mt-0.5 cursor-pointer accent-emerald-600"
                />
                <div>
                  <div className="text-xs font-bold text-slate-800">Tampilkan Kolom "Keterangan"</div>
                  <div className="text-[11px] text-slate-500">
                    Menampilkan kolom catatan atau keterangan khusus per personil di dokumen surat tugas.
                  </div>
                </div>
              </label>
            </div>

            {/* DAFTAR PERSONIL & ISIAN JABATAN DALAM TIM */}
            <div className="space-y-2.5 pt-1">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                Detail Personil ({participants.length} Orang):
              </span>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white">
                {participants.map((emp, index) => {
                  const currentRole = teamRoles[emp.id] ?? (index === 0 ? "Ketua Tim" : "Anggota Tim");
                  const currentKet = keteranganMap[emp.id] ?? "";
                  return (
                    <div key={`cfg-emp-${emp.id}-${index}`} className="p-3 hover:bg-slate-50/70 transition space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-[10px]">
                            {index + 1}
                          </span>
                          <span className="font-bold text-slate-900">{formatProperName(emp.name)}</span>
                          <span className="text-slate-400 font-normal">({formatProperJabatan(emp.jabatan)})</span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          {emp.nip !== "-" ? `NIP: ${emp.nip}` : "Non-ASN"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {/* Input Jabatan dalam Tim */}
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">
                            Jabatan dalam Tim:
                          </label>
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              value={currentRole}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTeamRoles(prev => ({ ...prev, [emp.id]: val }));
                              }}
                              placeholder="Contoh: Ketua Tim / Anggota Tim"
                              className="w-full text-xs p-1.5 border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            {/* Preset Buttons */}
                            <div className="flex flex-wrap gap-1">
                              {["Ketua Tim", "Anggota Tim", "Penanggung Jawab", "Pengendali Teknis", "Sekretaris"].map(tag => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => setTeamRoles(prev => ({ ...prev, [emp.id]: tag }))}
                                  className={`text-[9px] px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                    currentRole === tag
                                      ? "bg-blue-600 text-white border-blue-600 font-semibold"
                                      : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  {tag}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Input Keterangan */}
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">
                            Keterangan:
                          </label>
                          <input
                            type="text"
                            value={currentKet}
                            onChange={(e) => {
                              const val = e.target.value;
                              setKeteranganMap(prev => ({ ...prev, [emp.id]: val }));
                            }}
                            placeholder="Catatan tambahan per personil (opsional)"
                            className="w-full text-xs p-1.5 border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RENDER SHEET */}
      {isPrintMode && (
        <div className="w-full max-w-[210mm] mx-auto mb-4 bg-slate-900 text-white p-4 rounded-xl shadow-xl border border-slate-700/80 flex flex-col md:flex-row items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold flex flex-wrap items-center gap-2">
                <span>Pratinjau Cetak Ukuran A4 (210 × 297 mm)</span>
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Gaya Cetak Teroptimasi Aktif
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Spasi diperketat secara proporsional agar dokumen pas dalam 1 lembar A4 tanpa halaman kosong berlebih saat di-PDF-kan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Toggle Kerapatan Spasi */}
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setCompactSpacing(!compactSpacing)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  compactSpacing 
                    ? "bg-blue-600 text-white shadow-xs" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
                title="Memadatkan jarak antar seksi agar pas 1 halaman A4"
              >
                {compactSpacing ? "Kompak (Pas 1 Hlm)" : "Spasi Normal"}
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setZoomScale(Math.max(60, zoomScale - 10))}
                className="p-1 text-slate-400 hover:text-white cursor-pointer transition"
                title="Perkecil Pratinjau (Zoom Out)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] px-1.5 font-mono text-slate-200">{zoomScale}%</span>
              <button
                type="button"
                onClick={() => setZoomScale(Math.min(130, zoomScale + 10))}
                className="p-1 text-slate-400 hover:text-white cursor-pointer transition"
                title="Perbesar Pratinjau (Zoom In)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Print Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm cursor-pointer transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>

            {/* Exit Print Mode */}
            <button
              type="button"
              onClick={() => setIsPrintMode(false)}
              className="text-slate-400 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition cursor-pointer"
              title="Keluar dari Print Mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PAPER CONTAINER VIEWPORT */}
      <div className={`transition-all duration-300 ${
        isPrintMode 
          ? 'bg-slate-300/80 p-4 sm:p-8 rounded-2xl flex flex-col items-center overflow-x-auto min-h-[650px] shadow-inner' 
          : 'border border-slate-300 p-8 md:p-12 bg-white max-w-3xl mx-auto shadow-sm select-text overflow-x-auto min-w-[320px]'
      }`}>
        <div 
          id="surat-tugas-printable" 
          className={`text-black leading-relaxed bg-white transition-all select-text ${
            isPrintMode 
              ? 'shadow-2xl ring-1 ring-slate-400/60 rounded-xs' 
              : 'max-w-[650px] mx-auto'
          }`}
          style={isPrintMode ? {
            width: '210mm',
            minHeight: '297mm',
            boxSizing: 'border-box',
            padding: compactSpacing ? '15mm 20mm 15mm 20mm' : '20mm 20mm 20mm 20mm',
            fontFamily: docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif',
            fontSize: docFontSize,
            lineHeight: compactSpacing ? "1.4" : "1.5",
            transform: zoomScale !== 100 ? `scale(${zoomScale / 100})` : undefined,
            transformOrigin: 'top center',
            marginBottom: zoomScale !== 100 ? `${-(297 * (1 - zoomScale / 100))}mm` : undefined,
          } : {
            fontFamily: docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif',
            fontSize: docFontSize,
            lineHeight: "1.5"
          }}
        >
          <style dangerouslySetInnerHTML={{ __html: `
            #surat-tugas-printable, #surat-tugas-printable * {
              font-family: ${docFontFamily === "Arial" ? "Arial, 'Helvetica Neue', Helvetica, sans-serif" : '"Times New Roman", Times, serif'} !important;
            }
            #surat-tugas-printable td, 
            #surat-tugas-printable p:not(.kop-pemkab):not(.kop-instansi):not(.kop-alamat):not(.kop-laman):not(.doc-title), 
            #surat-tugas-printable li, 
            #surat-tugas-printable ol,
            #surat-tugas-printable .doc-subtitle,
            #surat-tugas-printable .sig-container {
              font-size: ${docFontSize} !important;
            }
            #surat-tugas-printable .doc-rigid-row {
              display: flex !important;
              flex-direction: row !important;
              align-items: flex-start !important;
              justify-content: flex-start !important;
              width: 100% !important;
              ${isPrintMode && compactSpacing ? 'margin-bottom: 7px !important;' : 'margin-bottom: 10px !important;'}
            }
            #surat-tugas-printable .doc-rigid-label {
              width: 80px !important;
              min-width: 80px !important;
              max-width: 80px !important;
              flex: 0 0 80px !important;
              flex-shrink: 0 !important;
              align-self: flex-start !important;
              vertical-align: top !important;
              text-align: left !important;
              line-height: 1.5 !important;
              padding-right: 4px !important;
              margin: 0 !important;
            }
            #surat-tugas-printable .doc-rigid-colon {
              width: 20px !important;
              min-width: 20px !important;
              max-width: 20px !important;
              flex: 0 0 20px !important;
              flex-shrink: 0 !important;
              text-align: center !important;
              align-self: flex-start !important;
              vertical-align: top !important;
              line-height: 1.5 !important;
              margin: 0 !important;
            }
            #surat-tugas-printable .doc-rigid-content {
              flex: 1 1 0% !important;
              min-width: 0 !important;
              align-self: flex-start !important;
              vertical-align: top !important;
              line-height: 1.5 !important;
              margin: 0 !important;
            }
            ${isPrintMode && compactSpacing ? `
              #surat-tugas-printable .kop-header {
                margin-bottom: 10px !important;
                padding-bottom: 6px !important;
              }
              #surat-tugas-printable .doc-title {
                margin-top: 4px !important;
                margin-bottom: 1px !important;
              }
              #surat-tugas-printable .doc-subtitle {
                margin-bottom: 8px !important;
              }
              #surat-tugas-printable .memperin, #surat-tugas-printable .format-baru-memperin {
                margin-top: 6px !important;
                margin-bottom: 6px !important;
                padding-top: 2px !important;
                padding-bottom: 2px !important;
              }
              #surat-tugas-printable .sig-container {
                margin-top: 10px !important;
              }
            ` : ''}
          ` }} />
          
          {/* KOP SURAT */}
          <div className="kop-header relative border-b-4 border-double border-black pb-3 mb-6 min-h-[85px] flex items-center justify-center">
            <div className="kop-logo-container absolute left-0 top-1/2 -translate-y-1/2 flex items-center">
              <img
                src={TABALONG_LOGO_BASE64}
                alt="Logo Kabupaten Tabalong"
                className="kop-logo h-20 w-16 md:h-[80px] md:w-[70px] object-contain"
              />
            </div>
            <div className="kop-text-container text-center w-full px-16 md:px-20">
              <h1 className="kop-pemkab text-base md:text-lg font-normal tracking-wide uppercase m-0 leading-tight">
                PEMERINTAH KABUPATEN TABALONG
              </h1>
              <h2 className="kop-instansi text-lg md:text-2xl font-normal tracking-normal uppercase m-0 leading-tight mt-1">
                INSPEKTORAT DAERAH
              </h2>
              <p className="kop-alamat text-[11px] text-slate-850 m-0 mt-1 leading-normal animate-fadeIn">
                Jalan Jaksa Agung Suprapto, Kel. Tanjung, Kec. Tanjung, Kode Pos 71513
              </p>
              <p className="kop-laman text-[11px] text-slate-850 m-0 mt-0.5 leading-normal animate-fadeIn">
                Laman: www.inspektorat.tabalongkab.go.id Pos el: inspektorat@tabalongkab.go.id
              </p>
            </div>
          </div>

          {formatType === "standar" ? (
            /* FORMAT STANDAR (LAMA) */
            <>
              {/* TITLE */}
              <div className="text-center mb-6">
                <h3 className="doc-title text-base md:text-lg font-normal uppercase underline tracking-wide m-0">
                  SURAT TUGAS
                </h3>
                <p className="doc-subtitle text-xs md:text-sm m-0 mt-1">
                  NOMOR: {travel.taskLetterNumber}
                </p>
              </div>

              {/* DASAR / BACKGROUND */}
              <div className="doc-rigid-row flex items-start w-full mb-3 text-xs md:text-sm select-text" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', minWidth: '80px', maxWidth: '80px', flex: '0 0 80px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'left', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  Dasar
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', minWidth: '20px', maxWidth: '20px', flex: '0 0 20px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'center', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start text-justify text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', textAlign: 'justify', textAlignLast: 'left', textJustify: 'inter-word', letterSpacing: 'normal', paddingTop: '0px', lineHeight: '1.5' }}>
                  <ol className="list-decimal list-outside ml-4 p-0 space-y-2 text-justify text-slate-900" style={{ margin: 0, marginTop: 0, paddingTop: 0, paddingLeft: '1.25rem' }}>
                    {getFlattenedDasarList().map((item, index) => (
                      <li key={`st-dasar-${index}`} style={{ margin: 0, marginTop: 0, paddingTop: 0, padding: 0, lineHeight: '1.5' }}>
                        {renderFormattedDasarItem(item)}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* MEMERINTAHKAN SECTION */}
              <div className="memperin text-center font-normal tracking-wide text-slate-900 border-y border-stone-300 py-1 my-4 text-sm">
                MEMERINTAHKAN :
              </div>

              {/* KEPADA SECTION */}
              <div className="doc-rigid-row flex items-start w-full mb-3 text-xs md:text-sm select-text" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', minWidth: '80px', maxWidth: '80px', flex: '0 0 80px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'left', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  Kepada
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', minWidth: '20px', maxWidth: '20px', flex: '0 0 20px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'center', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', paddingTop: '0px' }}>
                  {renderParticipantsContent("st")}
                </div>
              </div>

              {/* UNTUK SECTION */}
              <div className="doc-rigid-row flex items-start w-full mb-3 text-xs md:text-sm select-text" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', minWidth: '80px', maxWidth: '80px', flex: '0 0 80px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'left', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  Untuk
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', minWidth: '20px', maxWidth: '20px', flex: '0 0 20px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'center', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start text-justify text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', textAlign: 'justify', textAlignLast: 'left', textJustify: 'inter-word', letterSpacing: 'normal', paddingTop: '0px', lineHeight: '1.5' }}>
                  <ol className="list-decimal list-outside ml-4 p-0 space-y-1.5 text-justify text-slate-900" style={{ margin: 0, marginTop: 0, paddingTop: 0, paddingLeft: '1.25rem' }}>
                    <li style={{ margin: 0, marginTop: 0, paddingTop: 0, padding: 0, lineHeight: '1.5' }}>
                      Melaksanakan Perjalanan Dinas dalam rangka: "{travel.purpose}".
                    </li>
                    <li>
                      Tujuan perjalanan dinas bertempat di {travel.destination}, berlokasi kedudukan awal di {travel.departurePlace}.
                    </li>
                    <li>
                      Tugas ini dilaksanakan selama {durationDays} hari kerja {travel.customDates && travel.customDates.length > 0 ? (
                        <>
                          yaitu pada tanggal{" "}
                          <span>
                            {(() => {
                              const sorted = [...travel.customDates].sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
                              const formatted = sorted.map(d => formatIndoDate(d));
                              if (formatted.length === 1) return formatted[0];
                              const last = formatted.pop();
                              return `${formatted.join(", ")} dan ${last}`;
                            })()}
                          </span>
                        </>
                      ) : (
                        <>
                          terhitung mulai tanggal {formatIndoDate(travel.departureDate)} s.d {formatIndoDate(travel.returnDate)}
                        </>
                      )} dengan mengendarai angkutan {travel.transportMode}.
                    </li>
                    <li>
                      Melaporkan secara tertulis pertanggungjawaban hasil pelaksanaan dinas dan mengumpulkan rincian biaya kepada Inspektur Daerah Kabupaten Tabalong melalui PPK setibanya kembali.
                    </li>
                    <li>
                      Segala biaya yang timbul akibat diterbitkannya Surat Tugas ini dibebankan pada APBD Kabupaten Tabalong melalui anggaran SKPD Inspektorat Daerah Kabupaten Tabalong, kode anggaran: <span className="font-mono text-xs bg-slate-50 p-0.5">{travel.budgetCode}</span>.
                    </li>
                  </ol>
                </div>
              </div>

              {/* SIGNATURE BLOCK */}
              <div className="mt-6 md:mt-8 flex flex-col items-end break-inside-avoid" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: '100%' }}>
                <div className="sig-container w-64 text-xs md:text-sm text-slate-900 text-left" style={{ marginLeft: 'auto' }}>
                  <p className="m-0 text-left">Dikeluarkan di : Tabalong</p>
                  <p className="m-0 text-left border-b border-black pb-1">Pada Tanggal : {formatIndoDate(travel.taskLetterDate)}</p>
                  
                  <div className="mt-2 text-left">
                    <p className="m-0 text-left">{formatProperJabatan(signatory?.jabatan || "Inspektur Daerah")},</p>
                    <div className="sig-box flex flex-col justify-center my-1.5" style={{ minHeight: sigBoxHeight, height: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      {signSpecialCode ? (
                        <p className="m-0 font-mono text-slate-800 text-left" style={{ fontSize: signCodeSize, lineHeight: '1.2', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                          {signCodeCase === "uppercase" 
                            ? signSpecialCode.toUpperCase() 
                            : signCodeCase === "lowercase" 
                              ? signSpecialCode.toLowerCase() 
                              : signSpecialCode}
                        </p>
                      ) : (
                        <div className="h-full"></div>
                      )}
                    </div>
                    <p className="m-0 text-left" style={{ textDecoration: 'none' }}>{formatProperName(signatory?.name || "Diyanto, SE, MT")}</p>
                    {signatory?.nip && signatory.nip !== "-" && (
                      <p className="m-0 text-left text-xs">
                        Pangkat {getFormattedPangkatGolongan(signatory.pangkat)} <br/>
                        NIP {signatory.nip}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="clear-both"></div>
            </>
          ) : (
            /* FORMAT BARU (SESUAI CONTOH NASKAH DINAS / PERBUP) */
            <>
              {/* TITLE */}
              <div className="text-center mb-6">
                <h3 className="doc-title text-base md:text-lg font-normal uppercase tracking-wide m-0" style={{ textDecoration: 'none' }}>
                  SURAT TUGAS
                </h3>
                <p className="doc-subtitle text-xs md:text-sm m-0 mt-1">
                  Nomor : {travel.taskLetterNumber}
                </p>
              </div>

              {/* DASAR SECTION */}
              <div className="doc-rigid-row flex items-start w-full mb-3 text-xs md:text-sm select-text" style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', flexShrink: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5' }}>
                  Dasar
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', flexShrink: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start text-justify text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5', textAlign: 'justify', textAlignLast: 'left', textJustify: 'inter-word', letterSpacing: 'normal', wordSpacing: 'normal' }}>
                  {cleanSpacing(dasarTextFormatBaru || defaultDasarTextBaru)}
                </div>
              </div>

              {/* MEMERINTAHKAN SECTION */}
              <div className="format-baru-memperin text-center font-normal tracking-wide text-black my-2.5 text-xs md:text-sm">
                MEMERINTAHKAN :
              </div>

              {/* KEPADA SECTION */}
              <div className="doc-rigid-row flex items-start w-full mb-3 text-xs md:text-sm select-text" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', minWidth: '80px', maxWidth: '80px', flex: '0 0 80px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'left', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  Kepada
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', minWidth: '20px', maxWidth: '20px', flex: '0 0 20px', flexShrink: 0, alignSelf: 'flex-start', textAlign: 'center', verticalAlign: 'top', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', paddingTop: '0px' }}>
                  {renderParticipantsContent("new")}
                </div>
              </div>

              {/* UNTUK SECTION */}
              <div className="doc-rigid-row flex items-start w-full mb-4 text-xs md:text-sm select-text" style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
                <div className="doc-rigid-label shrink-0 self-start text-black whitespace-nowrap" style={{ width: '80px', flexShrink: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5' }}>
                  Untuk
                </div>
                <div className="doc-rigid-colon shrink-0 self-start text-center text-black" style={{ width: '20px', flexShrink: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5' }}>
                  :
                </div>
                <div className="doc-rigid-content flex-1 self-start text-justify text-black" style={{ flex: '1 1 0%', minWidth: 0, alignSelf: 'flex-start', paddingTop: '0px', lineHeight: '1.5', textAlign: 'justify', textAlignLast: 'left', textJustify: 'inter-word', letterSpacing: 'normal', wordSpacing: 'normal' }}>
                  {cleanSpacing(untukTextFormatBaru || defaultUntukTextBaru)}
                </div>
              </div>

              {/* SIGNATURE BLOCK (SESUAI CONTOH KANAN RATA KIRI) */}
              <div className="mt-6 md:mt-8 flex flex-col items-end break-inside-avoid" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: '100%' }}>
                <div className="sig-container w-72 text-xs md:text-sm text-black text-left" style={{ marginLeft: 'auto' }}>
                  <table className="border-none border-collapse mb-1.5 text-xs md:text-sm w-full text-left" style={{ fontFamily: 'inherit' }}>
                    <tbody>
                      <tr>
                        <td className="py-0.5 pr-1 text-left whitespace-nowrap" style={{ width: '105px' }}>Dikeluarkan di</td>
                        <td className="py-0.5 px-2 text-center" style={{ width: '15px' }}>:</td>
                        <td className="py-0.5 text-left">{issuedCity}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 pr-1 text-left whitespace-nowrap">Pada tanggal</td>
                        <td className="py-0.5 px-2 text-center">:</td>
                        <td className="py-0.5 text-left">{formatIndoDate(travel.taskLetterDate)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="mt-2 text-left">
                    <p className="m-0 text-left leading-tight">{formatProperJabatan(signatory?.jabatan || "Inspektur Daerah")},</p>
                    
                    <div className="sig-box flex flex-col justify-center my-1.5" style={{ minHeight: sigBoxHeight, height: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      {signSpecialCode ? (
                        <p className="m-0 font-mono text-slate-800 text-left" style={{ fontSize: signCodeSize, lineHeight: '1.2', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                          {signCodeCase === "uppercase" 
                            ? signSpecialCode.toUpperCase() 
                            : signCodeCase === "lowercase" 
                              ? signSpecialCode.toLowerCase() 
                              : signSpecialCode}
                        </p>
                      ) : (
                        <div className="h-full"></div>
                      )}
                    </div>

                    <p className="m-0 text-left leading-tight" style={{ textDecoration: 'none' }}>{formatProperName(signatory?.name || "Diyanto, SE, MT")}</p>
                    <p className="m-0 text-left leading-tight text-xs mt-0.5">
                      {getFormattedPangkatGolongan(signatory?.pangkat || "Pembina Utama Muda (IV/c)")}
                    </p>
                    {signatory?.nip && signatory.nip !== "-" && (
                      <p className="m-0 text-left leading-tight text-xs mt-0.5">
                        NIP {signatory.nip}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="clear-both"></div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
