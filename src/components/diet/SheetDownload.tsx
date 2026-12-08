import React from 'react';
import { Download, FileText } from 'lucide-react';

interface SheetDownloadProps {
  /** Where the PDF lives, e.g. /downloads/diet-gout.pdf */
  href: string;
  /** File name the phone saves it under. */
  fileName: string;
  title: string;
  note: string;
  /** Bigger treatment on the page that is only about the sheet. */
  large?: boolean;
}

/** One clear download button for a clinic A4 sheet (PDF), Arabic RTL. */
export const SheetDownload: React.FC<SheetDownloadProps> = ({ href, fileName, title, note, large = false }) => (
  <div className={`rounded-2xl border border-brand-cyan/40 bg-brand-cyan/5 flex flex-wrap items-center justify-between gap-4 ${large ? 'p-5 sm:p-6' : 'p-4 sm:p-5'}`}>
    <div className="flex items-center gap-3 min-w-0">
      <span className={`rounded-xl bg-brand-royal text-white flex items-center justify-center shrink-0 ${large ? 'w-12 h-12' : 'w-11 h-11'}`}>
        <FileText className={large ? 'w-6 h-6' : 'w-5 h-5'} />
      </span>
      <div className="min-w-0">
        <strong className="block text-brand-royal-dark leading-snug">{title}</strong>
        <span className="block text-xs sm:text-sm text-slate-600 leading-relaxed">{note}</span>
      </div>
    </div>
    <a
      href={href}
      download={fileName}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-royal text-white font-bold px-5 py-3 hover:bg-brand-royal-dark transition shrink-0"
    >
      <Download className="w-5 h-5" />
      تحميل الورقة PDF
    </a>
  </div>
);
