/** ES: Contorno de la estrella de Lumi (logo y cielo). / EN: Outline of Lumi's star (logo and sky). */
export const STAR_PATH = "M12 1.5l2.9 6.6 7.1.7-5.4 4.8 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 8.8l7.1-.7z";

/** ES: Logotipo «Lumi»: la i lleva una estrellita de luz en lugar del punto. / EN: "Lumi" logo: the i has a little star of light instead of a dot. */
export function LumiLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`lumi-logo ${className}`} aria-label="Lumi" role="img">
      <span className="text-aurora" aria-hidden>
        Lum
      </span>
      <span className="lumi-logo-i" aria-hidden>
        <span className="text-aurora">ı</span>
        <svg className="lumi-logo-star" viewBox="0 0 24 24" aria-hidden>
          <defs>
            <linearGradient id="lumi-star" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fde68a" />
              <stop offset="0.6" stopColor="#fbbf24" />
              <stop offset="1" stopColor="#f9a8d4" />
            </linearGradient>
          </defs>
          <path
            d={STAR_PATH}
            fill="url(#lumi-star)"
            stroke="#fff7d6"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
