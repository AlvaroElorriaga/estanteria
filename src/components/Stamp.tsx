const CONT_COLOR: Record<string, string> = {
  Europa: '#5EEAD4', Asia: '#F472B6', África: '#FDBA74', 'América del Norte': '#93C5FD',
  'América del Sur': '#A3E635', Oceanía: '#C4B5FD', Antártida: '#E2E8F0', Reto: '#FDE047',
};

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Sello de pasaporte dibujado: la forma y el giro salen del código, así cada país tiene siempre el mismo. */
export function Stamp({ code, name, cont, date, size = 140 }: { code: string; name: string; cont: string; date?: string; size?: number }) {
  const h = hash(code);
  const shape = h % 4;
  const rot = (h % 25) - 12;
  const color = CONT_COLOR[cont] ?? '#5EEAD4';
  const label = name.toUpperCase();
  const fs = label.length > 14 ? 11 : label.length > 9 ? 13 : 16;
  const d = date ? new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : '';
  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={`Sello de ${name}${d ? ', ' + d : ''}`} style={{ transform: `rotate(${rot}deg)` }}>
      <g fill="none" stroke={color} strokeWidth="3" opacity="0.92">
        {shape === 0 && (<><circle cx="70" cy="70" r="62" /><circle cx="70" cy="70" r="54" strokeWidth="1.5" /></>)}
        {shape === 1 && (<><rect x="10" y="26" width="120" height="88" rx="14" /><rect x="17" y="33" width="106" height="74" rx="9" strokeWidth="1.5" /></>)}
        {shape === 2 && <polygon points="70,6 128,38 128,102 70,134 12,102 12,38" />}
        {shape === 3 && (<><ellipse cx="70" cy="70" rx="64" ry="50" /><ellipse cx="70" cy="70" rx="56" ry="42" strokeWidth="1.5" strokeDasharray="4 3" /></>)}
      </g>
      <g fill={color} fontFamily="Manrope, sans-serif" textAnchor="middle">
        <text x="70" y="58" fontSize="10" fontWeight="700" letterSpacing="2">{cont === 'Reto' ? 'RETO' : code}</text>
        <text x="70" y="78" fontSize={fs} fontWeight="800">{label.length > 20 ? label.slice(0, 19) + '…' : label}</text>
        <text x="70" y="96" fontSize="9" fontWeight="700" letterSpacing="1">{d}</text>
      </g>
      <path d="M30 104 L110 104" stroke={color} strokeWidth="1.5" opacity="0.6" />
    </svg>
  );
}
