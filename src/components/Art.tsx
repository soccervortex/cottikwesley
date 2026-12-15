import { hash } from "@/lib/data";
// Deterministic generated artwork: layered gradient plus shapes, no external images.
export default function Art({ seed, hue, label, className = "" }: { seed: string; hue: number; label?: string; className?: string }) {
  const h = hash(seed), id = "a" + h.toString(36);
  const h2 = (hue + 35 + (h % 40)) % 360;
  const shapes = Array.from({ length: 6 }, (_, i) => { const r = hash(seed + i); return { x: r % 400, y: (r >> 3) % 225, s: 30 + (r % 90), k: r % 3 }; });
  return (<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className={`block h-full w-full ${className}`} role="img" aria-label={label ?? ""} aria-hidden={label ? undefined : true}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={`hsl(${hue} 60% 34%)`} /><stop offset="1" stopColor={`hsl(${h2} 55% 11%)`} /></linearGradient></defs>
    <rect width="400" height="225" fill={`url(#${id})`} />
    <circle cx={60 + (h % 280)} cy={50 + (h % 60)} r="70" fill={`hsl(${h2} 90% 70% / .22)`} />
    <path d="M0 40H400M0 90H400M0 140H400M0 190H400" stroke="#fff" strokeOpacity=".04" />
    {shapes.map((s, i) => s.k === 0 ? <circle key={i} cx={s.x} cy={s.y} r={s.s / 2} fill={`hsl(${hue} 60% 55% / .28)`} /> : s.k === 1 ? <rect key={i} x={s.x} y={s.y} width={s.s} height={s.s} transform={`rotate(${s.s} ${s.x} ${s.y})`} fill={`hsl(${h2} 60% 60% / .24)`} /> : <path key={i} d={`M${s.x} ${s.y}l${s.s} ${s.s / 2}l-${s.s / 2} ${s.s}z`} fill={`hsl(${hue} 70% 65% / .24)`} />)}
    <path d={`M0 ${170 + (h % 30)}Q100 ${120 + (h % 50)} 200 ${165 + (h % 20)}T400 ${140 + (h % 40)}V225H0z`} fill={`hsl(${hue} 50% 6% / .8)`} />
  </svg>);
}
