// Small moving pictures of the three games for the start page, drawn as SVG. They stop with reduced motion.
const text = { fontFamily: "Figtree Variable", fontWeight: 700, textAnchor: "middle" };

function Drive() {
  return (
    <>
      <defs><linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fb6d6" /><stop offset=".6" stopColor="#fbd9b0" /><stop offset="1" stopColor="#ffb48a" /></linearGradient></defs>
      <rect width="400" height="260" fill="url(#dawn)" /><circle cx="290" cy="92" r="24" fill="#fff3cf" />
      <path d="M0 122Q60 74 130 108T260 100T400 112V130H0Z" fill="#5f8a86" /><rect y="120" width="400" height="140" fill="#7fa86f" />
      <path d="M178 120H222L420 260H-20Z" fill="#4a5568" />
      {[-0.5, 0, 0.5].map((lane) => <line key={lane} x1={200 + lane * 44} y1="120" x2={200 + lane * 440} y2="260" stroke="#f4f1e6" strokeWidth="3" strokeDasharray="16 14" className="preview-road" />)}
      {[["#2f6f8f", "A", 62], ["#c1553b", "B", 154], ["#5b7f3a", "C", 246], ["#8a5a9e", "D", 338]].map(([colour, letter, x]) => (
        <g key={letter} className="preview-gate" style={{ transformOrigin: "200px 120px" }}>
          <rect x={x - 40} y="118" width="80" height="54" rx="8" fill={colour} /><rect x={x - 34} y="138" width="68" height="28" rx="5" fill="#fff" /><text x={x} y="134" fontSize="15" fill="#fff" {...text}>{letter}</text>
          <path d={`M${x - 36} 172V206M${x + 36} 172V206`} stroke="#e9edf3" strokeWidth="5" />
        </g>
      ))}
      <g className="preview-steer"><rect x="166" y="208" width="68" height="28" rx="10" fill="#a34c36" /><path d="M176 210Q180 188 188 188H212Q220 188 224 210Z" fill="#8a3f2b" /><path d="M182 208Q185 193 190 193H210Q215 193 218 208Z" fill="#8fbdd0" /><rect x="170" y="215" width="13" height="7" rx="3" fill="#ff6b57" /><rect x="217" y="215" width="13" height="7" rx="3" fill="#ff6b57" /></g>
    </>
  );
}

function Catch() {
  return (
    <>
      <rect width="400" height="260" fill="#a9dcf0" /><ellipse cx="70" cy="262" rx="210" ry="70" fill="#a5d19c" /><ellipse cx="330" cy="268" rx="220" ry="84" fill="#8cc183" /><rect y="238" width="400" height="22" fill="#5fa35c" />
      {[["#e4572e", "Leaf", 78, 0], ["#2e86ab", "Root", 200, 1.1], ["#6a994e", "Seed", 322, 0.5]].map(([colour, word, x, delay]) => (
        <g key={word} className="preview-fall" style={{ animationDelay: `-${delay * 2.4}s` }}>
          <path d={`M${x - 42} 42Q${x} -34 ${x + 42} 42Q${x + 28} 32 ${x + 14} 42Q${x} 32 ${x - 14} 42Q${x - 28} 32 ${x - 42} 42Z`} fill={colour} />
          <path d={`M${x - 40} 42L${x} 66L${x + 40} 42`} fill="none" stroke="#14213d" strokeOpacity=".4" /><rect x={x - 38} y="64" width="76" height="34" rx="8" fill="#fffdf8" stroke={colour} strokeWidth="3" /><text x={x} y="87" fontSize="17" fill="#14213d" {...text}>{word}</text>
        </g>
      ))}
      <g className="preview-steer"><path d="M150 198H250L238 244H162Z" fill="#b97a41" /><path d="M160 212H240M164 228H236M176 200V244M200 200V244M224 200V244" stroke="#8f5626" strokeWidth="3" /><path d="M147 199H253" stroke="#8f5626" strokeWidth="9" strokeLinecap="round" /></g>
    </>
  );
}

function Archer() {
  return (
    <>
      <rect width="400" height="260" fill="#22306b" /><circle cx="344" cy="48" r="20" fill="#fff4d6" />
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 137) % 400} cy={(i * 53) % 190} r={0.8 + (i % 3) * 0.5} fill="#fff" opacity=".7" />)}
      <path d="M0 240L60 190L120 236L200 182L280 238L340 196L400 236V260H0Z" fill="#2a3166" />
      {[["#ff8a5b", "1857", 84, 0], ["#5cc8c2", "1901", 204, 1.4], ["#f4b942", "1947", 312, 2.6]].map(([colour, word, x, delay]) => (
        <g key={word} className="preview-float" style={{ animationDelay: `-${delay}s` }}>
          <path d={`M${x - 9} 132Q${x - 46} 110 ${x - 46} 78A46 44 0 0 1 ${x + 46} 78Q${x + 46} 110 ${x + 9} 132Z`} fill={colour} /><rect x={x - 36} y="62" width="72" height="34" rx="8" fill="#fffdf6" /><text x={x} y="85" fontSize="19" fill="#14213d" {...text}>{word}</text><rect x={x - 8} y="142" width="16" height="12" rx="3" fill="#9a6233" />
        </g>
      ))}
      <g className="preview-aim" style={{ transformOrigin: "200px 236px" }}><path d="M160 240Q172 208 200 208T240 240" fill="none" stroke="#d59a5b" strokeWidth="6" strokeLinecap="round" /><path d="M160 240L200 250L240 240" fill="none" stroke="#f6ead2" /><path d="M200 250V190" stroke="#f1e3c8" strokeWidth="3" /><path d="M200 180L207 196H193Z" fill="#e8edf5" /></g>
    </>
  );
}

const PICTURES = { drive: Drive, catch: Catch, archer: Archer };

export default function Preview({ game }) {
  const Picture = PICTURES[game];
  return <svg viewBox="0 0 400 260" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="h-full w-full"><Picture /></svg>;
}
