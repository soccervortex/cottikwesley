import { hash } from "@/lib/ui";
/** Generated game artwork: a themed scene per game (hills, space, castle, road, harbor) tinted by the game hue. Mod seeds vary the details. */
export default function Art({ seed, hue, game, label, className = "" }: { seed: string; hue: number; game?: string; label?: string; className?: string }) {
  const h = hash(seed), id = "a" + h.toString(36), h2 = (hue + 30 + (h % 40)) % 360, o = h % 60;
  const sky = `hsl(${hue} 55% 30%)`, sky2 = `hsl(${h2} 50% 9%)`;
  const dark = (l: number, a = 1) => `hsl(${hue} 45% ${l}% / ${a})`;
  let scene: React.ReactNode;
  switch (game) {
    case "starforge": scene = <>
      {Array.from({ length: 36 }, (_, i) => { const r = hash(seed + i); return <circle key={i} cx={r % 400} cy={(r >> 4) % 225} r={0.6 + (r % 3) / 2} fill="#fff" opacity={0.3 + (r % 7) / 10} />; })}
      <circle cx={280 - o} cy={90} r={52} fill={`hsl(${h2} 70% 55%)`} /><circle cx={265 - o} cy={78} r={52} fill={sky2} opacity=".55" />
      <ellipse cx={280 - o} cy={92} rx={92} ry={12} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" transform={`rotate(-14 ${280 - o} 92)`} />
      <g transform={`translate(${70 + o} 150)`} fill={dark(78)}><path d="M0 0l40-8 22 8-22 8z" /><rect x="-10" y="-3" width="12" height="6" /></g></>; break;
    case "ironveil": scene = <>
      <circle cx={300 - o} cy={55} r={26} fill={`hsl(${hue} 80% 85%)`} opacity=".85" />
      <path d={`M0 185L70 120l50 45 60-70 70 80 60-55 90 60V225H0z`} fill={dark(14)} />
      <path d="M130 225V150h14v-14h12v14h12v-14h12v14h14v75zM150 120l8-18 8 18z" fill={dark(6)} transform={`translate(${60 + o} 0)`} /></>; break;
    case "driftline": scene = <>
      <circle cx="200" cy="105" r="46" fill={`hsl(${h2} 90% 62%)`} />
      <path d="M0 120h400v105H0z" fill={dark(8)} />
      <path d="M170 120L40 225h90zM230 120L270 225h90z" fill={dark(16)} />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={197} y={128 + i * 26} width={6 + i * 2} height={8 + i * 3} fill="#fff" opacity=".55" />)}
      <path d="M0 120L60 85l50 30 50-40 40 45" fill="none" stroke={dark(25)} strokeWidth="3" /></>; break;
    case "tidehaven": scene = <>
      <circle cx={90 + o * 3} cy={65} r={30} fill={`hsl(${h2} 90% 75%)`} opacity=".9" />
      <path d="M0 140h400v85H0z" fill={dark(12)} />
      {[0, 1, 2].map((i) => <path key={i} d={`M0 ${150 + i * 22}q25 -8 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0`} fill="none" stroke="#fff" strokeOpacity={0.12 - i * 0.03} strokeWidth="2" />)}
      <g transform={`translate(${220 + o} 128)`}><path d="M0 18h56l-8 14H8z" fill={dark(70)} /><path d="M28 18V-22l22 32H28z" fill="#fff" opacity=".8" /></g></>; break;
    default: scene = <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = i * 52 + (o % 20), y = 150 - ((hash(seed + i) % 5) * 12); return <g key={i}><rect x={x} y={y} width="52" height={225 - y} fill={dark(16 + (i % 2) * 3)} /><rect x={x} y={y} width="52" height="10" fill={`hsl(${hue} 55% ${34 + (i % 2) * 4}%)`} /></g>; })}
      <rect x="40" y="40" width="34" height="34" fill={`hsl(${h2} 90% 78%)`} opacity=".9" /></>;
  }
  return (<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className={`block h-full w-full ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={sky} /><stop offset="1" stopColor={sky2} /></linearGradient></defs>
    <rect width="400" height="225" fill={`url(#${id})`} />{scene}</svg>);
}
