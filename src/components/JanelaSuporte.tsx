import { useEffect, useRef } from 'react';
import { Send, X } from 'lucide-react';
import { WhatsAppIcon } from './SpecialTarotPlan';

/** Os dois canais de suporte que a casa já usa. */
export const SUPORTE_WHATSAPP = 'https://chat.whatsapp.com/JqXdWPrCVxz1NC9dXyMdso?s=cl&p=a&ilr=2&amv=1';
export const SUPORTE_TELEGRAM = 'https://t.me/+EOUhr0Xa2_00NDQ5';

export function JanelaSuporte({ onFechar }: { onFechar: () => void }) {
  const fechar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    fechar.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  const canal = 'flex min-h-[60px] items-center justify-center gap-3 rounded-xl text-xl font-extrabold hover:brightness-110';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={onFechar}>
      <section role="dialog" aria-modal="true" aria-labelledby="suporte_titulo" data-testid="janela-suporte" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl border border-ouro/50 bg-noite p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 id="suporte_titulo" className="font-titulo text-3xl font-bold text-white">Suporte</h2>
          <button ref={fechar} type="button" onClick={onFechar} aria-label="Fechar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-zinc-900 text-white hover:bg-vinho cursor-pointer"><X className="h-6 w-6" /></button>
        </div>
        <p className="mt-1 text-lg leading-snug text-zinc-100">Conta, pagamento ou créditos: chame por aqui.</p>
        <div className="mt-5 grid gap-3">
          <a href={SUPORTE_WHATSAPP} target="_blank" rel="noopener noreferrer" className={`${canal} bg-[#25D366] text-[#06351a]`}><WhatsAppIcon size={26} /> WhatsApp</a>
          <a href={SUPORTE_TELEGRAM} target="_blank" rel="noopener noreferrer" className={`${canal} bg-[#0f6fa8] text-white`}><Send className="h-6 w-6" /> Telegram</a>
        </div>
      </section>
    </div>
  );
}
