// shared.jsx — small reusable bits: cars, patterns, ios bits, maps.

// ── Stylized geometric cars (side profile) ─────────────────
// Variants: sedan, hatch, suv, mini. Color = body fill.
function CarIllustration({ variant = 'sedan', color = '#C5532E', accent = '#241712', style = {}, label }) {
  // viewBox 200×88
  const wheel = (cx) => (
    <g key={cx}>
      <circle cx={cx} cy="72" r="12" fill={accent} />
      <circle cx={cx} cy="72" r="6" fill="#F4EBDD" />
      <circle cx={cx} cy="72" r="2.5" fill={accent} />
    </g>
  );
  const shapes = {
    sedan: (
      <>
        <path d="M14 60 L26 36 Q34 28 50 28 L120 28 Q140 28 152 38 L186 50 Q194 52 194 60 L194 70 Q194 76 188 76 L14 76 Q8 76 8 70 Z" fill={color} />
        <path d="M44 36 Q50 30 60 30 L108 30 Q120 30 128 38 L138 50 L48 50 Z" fill="#F4EBDD" opacity="0.9" />
        <rect x="86" y="30" width="3" height="22" fill={accent} opacity="0.5" />
        <rect x="180" y="58" width="10" height="3" rx="1.5" fill="#E8B43A" />
      </>
    ),
    hatch: (
      <>
        <path d="M14 60 L24 34 Q32 24 48 24 L132 24 Q146 24 154 36 L186 50 Q194 52 194 60 L194 70 Q194 76 188 76 L14 76 Q8 76 8 70 Z" fill={color} />
        <path d="M40 34 Q46 28 56 28 L120 28 Q132 28 138 36 L150 50 L44 50 Z" fill="#F4EBDD" opacity="0.9" />
        <rect x="84" y="28" width="3" height="22" fill={accent} opacity="0.5" />
        <rect x="180" y="58" width="10" height="3" rx="1.5" fill="#E8B43A" />
      </>
    ),
    suv: (
      <>
        <path d="M10 56 L18 30 Q26 20 44 20 L150 20 Q166 20 176 30 L190 44 Q198 48 198 58 L198 70 Q198 78 190 78 L10 78 Q4 78 4 70 Z" fill={color} />
        <path d="M40 28 Q46 24 56 24 L140 24 Q152 24 158 32 L168 44 L46 44 Z" fill="#F4EBDD" opacity="0.9" />
        <rect x="96" y="24" width="3" height="20" fill={accent} opacity="0.5" />
        <rect x="184" y="56" width="10" height="3" rx="1.5" fill="#E8B43A" />
      </>
    ),
    mini: (
      <>
        <path d="M28 58 L36 38 Q44 30 60 30 L120 30 Q132 30 140 40 L156 50 Q162 52 162 60 L162 70 Q162 76 156 76 L28 76 Q22 76 22 70 Z" fill={color} />
        <path d="M50 38 Q56 32 66 32 L110 32 Q120 32 126 38 L134 50 L54 50 Z" fill="#F4EBDD" opacity="0.9" />
        <rect x="148" y="58" width="8" height="3" rx="1.5" fill="#E8B43A" />
      </>
    ),
    mini_bus: (
      <>
        <path d="M10 24 Q10 18 18 18 L182 18 Q190 18 190 26 L190 70 Q190 76 184 76 L14 76 Q8 76 8 70 Z" fill={color} />
        <rect x="20" y="28" width="32" height="18" fill="#F4EBDD" opacity="0.9" />
        <rect x="58" y="28" width="32" height="18" fill="#F4EBDD" opacity="0.9" />
        <rect x="96" y="28" width="32" height="18" fill="#F4EBDD" opacity="0.9" />
        <rect x="134" y="28" width="32" height="18" fill="#F4EBDD" opacity="0.9" />
        <rect x="180" y="56" width="8" height="3" rx="1.5" fill="#E8B43A" />
      </>
    ),
  };
  const wheels = {
    sedan: [50, 162], hatch: [50, 162], suv: [50, 168], mini: [60, 144], mini_bus: [44, 158],
  };
  return (
    <div style={{ position: 'relative', width: '100%', ...style }}>
      <svg viewBox="0 0 200 88" preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: 'auto', display: 'block' }}>
        {shapes[variant] || shapes.sedan}
        {wheels[variant].map(wheel)}
      </svg>
      {label && (
        <div style={{ position: 'absolute', bottom: -2, right: 6, fontFamily: 'var(--cp-mono)', fontSize: 10, color: 'var(--cp-cocoa-3)', opacity: .6 }}>{label}</div>
      )}
    </div>
  );
}

// ── Pattern bar — three geometric variants ─────────────────
function PatternBar({ kind = 'chevron', color = 'var(--cp-cocoa)', height = 16, style = {} }) {
  const cls = kind === 'dots' ? 'cp-strip-dots' : kind === 'tri' ? 'cp-strip-tri' : 'cp-strip-chevron';
  return <div className={cls} style={{ height, color, ...style }} />;
}

// ── Geometric logo mark ────────────────────────────────────
function CarPoolMark({ size = 40, dark = false }) {
  const fg = dark ? '#F4EBDD' : '#241712';
  const accent = '#C5532E';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      {/* Outer diamond */}
      <path d="M20 2 L38 20 L20 38 L2 20 Z" fill={fg} />
      {/* Inner cut */}
      <path d="M20 9 L31 20 L20 31 L9 20 Z" fill={accent} />
      {/* Spark */}
      <circle cx="20" cy="20" r="3" fill={fg} />
    </svg>
  );
}

function CarPoolWordmark({ size = 28, dark = false }) {
  const fg = dark ? '#F4EBDD' : '#241712';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <CarPoolMark size={size} dark={dark} />
      <span className="cp-display" style={{ fontSize: size * 0.85, fontWeight: 700, color: fg, letterSpacing: '-0.04em' }}>
        car<span style={{ color: '#C5532E' }}>Pool</span>
      </span>
    </span>
  );
}

// ── iOS status bar (matches our cream palette) ─────────────
function StatusBar({ dark = false, time = '09:41' }) {
  const c = dark ? '#F4EBDD' : '#241712';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '14px 26px 6px', height: 44, flexShrink: 0,
      position: 'relative', zIndex: 30,
    }}>
      <span style={{ fontFamily: '-apple-system, "SF Pro Display"', fontWeight: 600, fontSize: 15, color: c }}>{time}</span>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <svg width="17" height="11" viewBox="0 0 17 11"><rect x="0" y="7" width="3" height="4" rx=".5" fill={c}/><rect x="4.5" y="5" width="3" height="6" rx=".5" fill={c}/><rect x="9" y="2.5" width="3" height="8.5" rx=".5" fill={c}/><rect x="13.5" y="0" width="3" height="11" rx=".5" fill={c}/></svg>
        <svg width="15" height="11" viewBox="0 0 17 12"><path d="M8.5 3C10.6 3 12.6 3.8 14 5.2L15 4.1C13.3 2.4 11 1.4 8.5 1.4S3.7 2.4 2 4.1L3 5.2C4.4 3.8 6.4 3 8.5 3Z" fill={c}/><circle cx="8.5" cy="9.5" r="1.3" fill={c}/></svg>
        <svg width="25" height="11" viewBox="0 0 27 13"><rect x="0.5" y="0.5" width="22" height="12" rx="3" stroke={c} strokeOpacity=".4" fill="none"/><rect x="2" y="2" width="19" height="9" rx="2" fill={c}/><path d="M24 4.5V8.5C24.8 8.2 25.2 7.5 25.2 6.5C25.2 5.5 24.8 4.8 24 4.5Z" fill={c} fillOpacity=".5"/></svg>
      </div>
    </div>
  );
}

// home indicator
function HomeIndicator({ dark = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 9, paddingTop: 6, flexShrink: 0 }}>
      <div style={{ width: 134, height: 5, borderRadius: 3, background: dark ? '#F4EBDD' : '#241712', opacity: .85 }} />
    </div>
  );
}

// Generic icon glyph set (minimal, stroke-based)
const Icon = ({ name, size = 20, color = 'currentColor', stroke = 2 }) => {
  const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const paths = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
    map: <><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></>,
    list: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    chev_r: <path d="m9 6 6 6-6 6"/>,
    chev_l: <path d="m15 6-6 6 6 6"/>,
    chev_d: <path d="m6 9 6 6 6-6"/>,
    close: <><path d="M6 6l12 12M18 6 6 18"/></>,
    check: <path d="M4 12l5 5L20 6"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    bell: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9Z"/><path d="M10 21a2 2 0 0 0 4 0"/></>,
    car: <><path d="M5 17V11l2-5h10l2 5v6"/><path d="M5 17h14"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/></>,
    pin: <><path d="M12 22s7-7.5 7-13a7 7 0 1 0-14 0c0 5.5 7 13 7 13Z"/><circle cx="12" cy="9" r="2.5"/></>,
    star: <path d="m12 3 2.6 5.6 6 .9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.3 9.5l6-.9L12 3Z"/>,
    cal: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></>,
    shield: <path d="M12 3 4 6v6c0 5 4 9 8 9s8-4 8-9V6l-8-3Z"/>,
    cam: <><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></>,
    sliders: <><path d="M4 6h11M19 6h1M4 12h5M13 12h7M4 18h11M19 18h1"/><circle cx="17" cy="6" r="2"/><circle cx="11" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></>,
    msg: <path d="M5 5h14v11H9l-4 4Z"/>,
    phone: <path d="M5 4h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C9 22 2 15 2 6c0-1 1-2 2-2Z"/>,
    arrow_r: <><path d="M5 12h14"/><path d="m13 5 7 7-7 7"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></>,
    bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.5-2.4.9a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.5a7 7 0 0 0-2 1.2L5 5.8 3 9.3l2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-.9a7 7 0 0 0 2 1.2L10 21h4l.5-2.5a7 7 0 0 0 2-1.2l2.4.9 2-3.5-2-1.5c.1-.4.1-.8.1-1.2Z"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    money: <><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></>,
    upload: <><path d="M12 17V5M6 11l6-6 6 6"/><path d="M4 19h16"/></>,
    heart: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/>,
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 9v11h14V9"/></>,
    receipt: <><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
    flame: <path d="M12 22c4 0 6-2.5 6-6 0-3-2-4-3-7-1 2-2 3-3.5 3.5C10 8 9 6 9 4c-2 2-4 5-4 9 0 5 3 9 7 9Z"/>,
    key: <><circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M16 7l3 3M14 9l3 3"/></>,
    fuel: <><rect x="4" y="4" width="10" height="16" rx="1.5"/><path d="M4 12h10M14 8h2l2 3v7a2 2 0 0 1-2 2"/></>,
    gear: <><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M22 12h-2M4 12H2M19 5l-1.5 1.5M6.5 17.5 5 19M19 19l-1.5-1.5M6.5 6.5 5 5"/></>,
    seat: <><path d="M6 4h3l1 9h4l1-9h3v10l-3 5H9l-3-5Z"/></>,
    ac: <><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    download: <><path d="M12 5v12M6 13l6 6 6-6"/><path d="M4 21h16"/></>,
    flag: <path d="M5 3v18M5 4h13l-3 4 3 4H5"/>,
    waze: <path d="M5 12a7 7 0 1 1 14 0c0 4-3 6-7 6h-4l-3 2v-3a7 7 0 0 1 0-5Z"/>,
    file: <><path d="M6 3h9l3 3v15H6Z"/><path d="M14 3v4h4"/></>,
    play: <path d="M7 5v14l12-7Z"/>,
    refresh: <><path d="M4 9a8 8 0 0 1 14-2"/><path d="M20 4v5h-5"/><path d="M20 15a8 8 0 0 1-14 2"/><path d="M4 20v-5h5"/></>,
    eyeoff: <><path d="M2 12s4-7 10-7c2 0 3.5.5 5 1.3M22 12s-4 7-10 7c-2 0-3.5-.5-5-1.3"/><path d="M3 3l18 18"/></>,
  };
  return <svg {...props}>{paths[name] || null}</svg>;
};

// ── Mini map "tile" — generic abstract street network ─────
function MiniMap({ children, dark = false, style = {} }) {
  const bg = dark ? '#3A2620' : '#EADFCB';
  const road = dark ? '#F4EBDD' : '#FBF6EC';
  const block = dark ? '#5A3C32' : '#DCCDB1';
  return (
    <div style={{ position: 'relative', overflow: 'hidden', background: bg, ...style }}>
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        {/* blocks */}
        {[
          [20, 30, 110, 80], [150, 20, 70, 60], [240, 40, 90, 70], [340, 30, 60, 90],
          [10, 130, 80, 90], [110, 140, 110, 70], [240, 130, 80, 100], [340, 140, 60, 90],
          [20, 250, 90, 80], [130, 250, 80, 110], [230, 250, 100, 80], [350, 260, 50, 90],
          [30, 350, 120, 50], [170, 360, 110, 40], [300, 350, 90, 50],
        ].map((r, i) => (
          <rect key={i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} fill={block} rx="3" opacity={0.85}/>
        ))}
        {/* roads (gaps already implied by gaps; layer light cross-roads on top for legibility) */}
        <g stroke={road} strokeWidth="6" opacity=".9">
          <line x1="0" y1="115" x2="400" y2="115"/>
          <line x1="0" y1="232" x2="400" y2="232"/>
          <line x1="0" y1="338" x2="400" y2="338"/>
          <line x1="135" y1="0" x2="135" y2="400"/>
          <line x1="225" y1="0" x2="225" y2="400"/>
          <line x1="325" y1="0" x2="325" y2="400"/>
        </g>
        {/* highway accent */}
        <line x1="0" y1="232" x2="400" y2="232" stroke="#D9923A" strokeWidth="2" strokeDasharray="6 8" opacity=".9" />
      </svg>
      {children}
    </div>
  );
}

// ── Tiny "ring" rating ─────────────────────────────────────
function Rating({ value = 4.8, count, size = 13 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: size, fontWeight: 600, color: 'var(--cp-cocoa)' }}>
      <svg width={size + 1} height={size + 1} viewBox="0 0 24 24" fill="#E8B43A"><path d="m12 2 3 6.5 7 .8-5 4.9 1.4 7-6.4-3.6L5.6 21l1.4-7-5-4.9 7-.8L12 2Z"/></svg>
      {value}
      {count != null && <span style={{ color: 'var(--cp-cocoa-3)', fontWeight: 500 }}>({count})</span>}
    </span>
  );
}

// expose globally
Object.assign(window, {
  CarIllustration, PatternBar, CarPoolMark, CarPoolWordmark,
  StatusBar, HomeIndicator, Icon, MiniMap, Rating,
});
