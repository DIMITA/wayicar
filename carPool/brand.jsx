// brand.jsx — Brand board artboard contents

function BrandBoard() {
  const swatch = (name, hex, tone) => (
    <div key={name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ height: 92, borderRadius: 14, background: hex, border: '1px solid var(--cp-line)' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--cp-cocoa)' }}>{name}</span>
        <span className="cp-mono" style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>{hex}</span>
      </div>
      {tone && <span style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>{tone}</span>}
    </div>
  );

  return (
    <div className="cp-root" style={{ width: '100%', height: '100%', padding: 48, overflow: 'auto', background: 'var(--cp-paper)' }}>
      {/* Top: logo & manifesto */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 40, alignItems: 'end', paddingBottom: 32, borderBottom: '1px solid var(--cp-line)' }}>
        <div>
          <div style={{ fontSize: 12, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>
            01 · Identity system
          </div>
          <div style={{ marginBottom: 20 }}><CarPoolWordmark size={64} /></div>
          <div className="cp-display" style={{ fontSize: 56, fontWeight: 600, lineHeight: 1.05, color: 'var(--cp-cocoa)', maxWidth: 580 }}>
            Une voiture, deux mains de confiance.
          </div>
          <div style={{ marginTop: 14, fontSize: 17, color: 'var(--cp-cocoa-3)', maxWidth: 520, lineHeight: 1.55 }}>
            Marketplace pair-à-pair pour la location de véhicules en Afrique de l'Ouest. Phone-first, Mobile Money, caution en escrow, chauffeur optionnel.
          </div>
        </div>
        <div>
          <PatternBar kind="chevron" color="var(--cp-terra)" height={28} style={{ marginBottom: 8 }} />
          <PatternBar kind="tri" color="var(--cp-cocoa)" height={48} style={{ marginBottom: 8 }} />
          <PatternBar kind="dots" color="var(--cp-sage)" height={24} style={{ marginBottom: 8 }} />
          <PatternBar kind="chevron" color="var(--cp-mustard)" height={20} />
          <div style={{ marginTop: 14, fontFamily: 'var(--cp-mono)', fontSize: 11, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.08em' }}>
            chevron · weave · grain · dots — used as section dividers and trust ribbons
          </div>
        </div>
      </div>

      {/* Palette */}
      <div style={{ marginTop: 32 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 18 }}>
          <span style={{ fontSize: 12, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>02 · Palette</span>
          <span style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>Earth, clay, sun, sage.</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 14 }}>
          {swatch('Cocoa',    '#241712', 'Primary ink')}
          {swatch('Terra',    '#C5532E', 'Primary brand')}
          {swatch('Ochre',    '#D9923A', 'Secondary')}
          {swatch('Mustard',  '#E8B43A', 'Accent · highlight')}
          {swatch('Sage',     '#5F7355', 'Success · trust')}
          {swatch('Cream',    '#F4EBDD', 'Surface')}
        </div>
      </div>

      {/* Type */}
      <div style={{ marginTop: 36, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
        <div>
          <div style={{ fontSize: 12, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 10 }}>03 · Type</div>
          <div className="cp-display" style={{ fontSize: 72, lineHeight: 1, color: 'var(--cp-cocoa)', fontWeight: 700 }}>Bricolage <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--cp-terra)' }}>Grotesque</span></div>
          <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', marginTop: 6 }}>Display · 36–96px · titles, hero figures</div>
          <div style={{ marginTop: 20, fontSize: 32, fontWeight: 500, color: 'var(--cp-cocoa)', letterSpacing: '-0.01em' }}>Geist — interface body.</div>
          <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', marginTop: 4 }}>UI · 13–24px · paragraphs, buttons, labels</div>
          <div className="cp-mono" style={{ marginTop: 18, fontSize: 14, color: 'var(--cp-cocoa-2)' }}>
            45 000 FCFA / jour · 4.8 ★ · 12 km
          </div>
          <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', marginTop: 4 }}>JetBrains Mono · prices, distances, IDs</div>
        </div>
        <div>
          <div style={{ fontSize: 12, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 10 }}>04 · Vehicle marks</div>
          <div style={{ background: 'var(--cp-cream)', borderRadius: 18, padding: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <CarIllustration variant="sedan" color="var(--cp-terra)" />
            <CarIllustration variant="suv" color="var(--cp-sage)" />
            <CarIllustration variant="hatch" color="var(--cp-ochre)" />
            <CarIllustration variant="mini" color="var(--cp-cocoa)" />
            <div style={{ gridColumn: 'span 2' }}><CarIllustration variant="mini_bus" color="var(--cp-mustard)" /></div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', marginTop: 8 }}>Citadine · Berline · SUV · 4×4 · Minibus — stylized side profiles, swapped for real photos in production.</div>
        </div>
      </div>

      {/* Buttons + chips */}
      <div style={{ marginTop: 36 }}>
        <div style={{ fontSize: 12, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 14 }}>05 · Components</div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="cp-btn cp-btn-primary">Réserver maintenant</button>
          <button className="cp-btn cp-btn-terra">Confirmer · 45 000 F</button>
          <button className="cp-btn cp-btn-ghost">Plus tard</button>
          <span className="cp-chip cp-chip-terra"><Icon name="key" size={12}/> Instant Book</span>
          <span className="cp-chip cp-chip-sage"><Icon name="shield" size={12}/> Hôte vérifié</span>
          <span className="cp-chip cp-chip-mustard"><Icon name="user" size={12}/> Chauffeur dispo</span>
          <span className="cp-chip"><Icon name="pin" size={12}/> Livraison Dakar</span>
        </div>
      </div>

      {/* Footer rule */}
      <div style={{ marginTop: 36, padding: '18px 0', borderTop: '1px dashed var(--cp-line-2)', display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--cp-mono)', fontSize: 11, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.1em' }}>
        <span>carPool · Dakar · Abidjan</span>
        <span>v0.1 · {new Date().toISOString().slice(0, 10)}</span>
        <span>EN / FR</span>
      </div>
    </div>
  );
}

window.BrandBoard = BrandBoard;
