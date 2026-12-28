import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { copyText } from '../utils/share';

interface QrShareModalProps {
  url: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export function QrShareModal({ url, title, subtitle, onClose }: QrShareModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="player-card-dark w-full max-w-xs rounded-3xl bg-zinc-950 border-2 border-amber-400/60 p-5 space-y-4 text-center shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="royal-title text-xs font-black uppercase tracking-wider text-amber-400">
            Scan to Watch Live
          </span>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="text-base font-black text-white">{title}</h3>
          {subtitle && <p className="text-[11px] text-zinc-400 mt-0.5">{subtitle}</p>}
        </div>

        <div className="bg-white p-4 rounded-2xl inline-flex items-center justify-center shadow-lg">
          <QRCodeSVG
            value={url}
            size={188}
            level="M"
            bgColor="#ffffff"
            fgColor="#09090b"
          />
        </div>

        <p className="text-[11px] text-zinc-400">
          Anyone on the boundary can scan this with their camera — no app download needed!
        </p>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" />
              Link Copied!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copy Live Link
            </>
          )}
        </button>
      </div>
    </div>
  );
}
