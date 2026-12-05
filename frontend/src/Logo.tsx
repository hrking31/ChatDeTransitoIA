// EL LOGO ANIMADO
//
// Para qué sirve: mostrar junto al nombre el mismo dibujo del ícono y del README.
// Qué hace: el globo del mensaje se mece como si hablara y el semáforo cambia
//           cada 6 segundos.
// Uso:      <Logo className="size-10" />
// Los movimientos están en estilos.css. El ícono instalado (public/) no se mueve.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="96" fill="#0057A8" />
      <g className="logo-globo">
        <path d="M172 350 L156 432 L270 372 Z" fill="#ffffff" stroke="#ffffff" strokeWidth="12" strokeLinejoin="round" />
        <rect x="86" y="82" width="340" height="300" rx="100" fill="#ffffff" />
        <g transform="translate(256 232) scale(0.73) translate(-256 -256)">
          <rect x="160" y="70" width="192" height="372" rx="60" fill="#14161a" />
          <circle className="logo-luz logo-roja" cx="256" cy="148" r="42" fill="#ff3b4a" />
          <circle className="logo-luz logo-amarilla" cx="256" cy="258" r="42" fill="#ffc800" />
          <circle className="logo-luz logo-verde" cx="256" cy="368" r="42" fill="#00d084" />
          <g fill="none" stroke="#7d8797" strokeWidth="15" strokeLinecap="round">
            <path d="M204 140 A52 52 0 0 1 308 140" />
            <path d="M204 250 A52 52 0 0 1 308 250" />
            <path d="M204 360 A52 52 0 0 1 308 360" />
          </g>
        </g>
      </g>
    </svg>
  );
}
