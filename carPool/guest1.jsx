// guest.jsx — Guest mobile screens (iOS)
// Each component returns a 390×844 screen body (no device frame, no status bar).
// Wrapped in IOSDevice within the canvas.

// Common header used inside many screens
function ScreenHeader({ title, back = true, right, dark = false }) {
  return (
    <div style={{ padding: '8px 16px 12px', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
      {back && (
        <button style={{ width: 38, height: 38, borderRadius: 999, background: dark ? '#3A2620' : '#fff', border: '1px solid var(--cp-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <Icon name="chev_l" size={18} color={dark ? '#F4EBDD' : '#241712'}/>
        </button>
      )}
      <div className="cp-display" style={{ fontSize: 22, fontWeight: 600, color: dark ? '#F4EBDD' : '#241712', flex: 1 }}>{title}</div>
      {right}
    </div>
  );
}

// ── 01 Onboarding · phone OTP + KYC ────────────────────────
function GuestOnboarding() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <div className="cp-scroll" style={{ padding: '12px 24px 32px' }}>
        {/* Brand block */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <CarPoolMark size={28} />
          <span className="cp-display" style={{ fontSize: 20, fontWeight: 700 }}>
            car<span style={{ color: 'var(--cp-terra)' }}>Pool</span>
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', background: 'var(--cp-cream-2)', borderRadius: 999, padding: 3, fontSize: 12, fontWeight: 600 }}>
            <span style={{ padding: '6px 10px', borderRadius: 999, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)' }}>FR</span>
            <span style={{ padding: '6px 10px', color: 'var(--cp-cocoa-3)' }}>EN</span>
          </div>
        </div>

        <h1 className="cp-display" style={{ fontSize: 38, fontWeight: 600, lineHeight: 1.05, margin: 0, color: 'var(--cp-cocoa)' }}>
          Bonjour.<br/>
          <span style={{ color: 'var(--cp-terra)' }}>Votre numéro,</span> et c'est parti.
        </h1>
        <p style={{ fontSize: 15, color: 'var(--cp-cocoa-3)', lineHeight: 1.5, marginTop: 14 }}>
          Le même numéro nous sert à vous identifier <em>et</em> à vous payer en Mobile Money. On envoie un code par SMS et WhatsApp.
        </p>

        {/* Phone field */}
        <div style={{ marginTop: 26 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Numéro de téléphone</label>
          <div style={{ marginTop: 8, display: 'flex', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '14px 14px', background: 'var(--cp-cream)', borderRadius: 14, fontWeight: 600 }}>
              <span style={{ fontSize: 20 }}>🇸🇳</span>
              <span style={{ fontSize: 15 }}>+221</span>
              <Icon name="chev_d" size={14} color="var(--cp-cocoa-3)"/>
            </div>
            <input className="cp-field cp-mono" placeholder="77 123 45 67" defaultValue="77 412 06 89" style={{ flex: 1, fontSize: 17, letterSpacing: '0.04em' }} />
          </div>
          {/* Mobile Money detection */}
          <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: 'rgba(95,115,85,0.10)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--cp-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 11, fontWeight: 700 }}>W</div>
            <div style={{ flex: 1, fontSize: 12.5, color: 'var(--cp-sage-2)', lineHeight: 1.35 }}>
              <strong>Wave</strong> détecté sur ce numéro · vous pourrez payer & recevoir directement.
            </div>
            <Icon name="check" size={16} color="var(--cp-sage)"/>
          </div>
        </div>

        {/* OAuth */}
        <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ height: 1, flex: 1, background: 'var(--cp-line)' }} />
          <span style={{ fontSize: 12, color: 'var(--cp-cocoa-3)' }}>ou</span>
          <div style={{ height: 1, flex: 1, background: 'var(--cp-line)' }} />
        </div>
        <button className="cp-btn cp-btn-ghost" style={{ width: '100%', marginTop: 14 }}>
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22 12.3c0-.7-.1-1.4-.2-2H12v3.8h5.6c-.2 1.2-1 2.3-2 3v2.5h3.3c1.9-1.8 3.1-4.4 3.1-7.3Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4H3v2.5C4.7 19.8 8.1 22 12 22Z"/><path fill="#FBBC04" d="M6.4 14.1c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.6H3c-.7 1.4-1.1 2.9-1.1 4.5s.4 3.1 1.1 4.5l3.4-2.5Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9C16.9 3 14.7 2 12 2 8.1 2 4.7 4.2 3 7.6L6.4 10c.8-2.3 3-4 5.6-4Z"/></svg>
          Continuer avec Google
        </button>

        <p style={{ marginTop: 26, fontSize: 11, color: 'var(--cp-cocoa-3)', lineHeight: 1.5 }}>
          En continuant, vous acceptez nos <u>Conditions</u> et la <u>Politique de confidentialité</u>. Vérification d'identité requise avant toute réservation.
        </p>
      </div>
      <div style={{ padding: '12px 24px 16px', flexShrink: 0 }}>
        <button className="cp-btn cp-btn-primary" style={{ width: '100%', padding: '16px 22px', fontSize: 16 }}>
          Recevoir le code <Icon name="arrow_r" size={16}/>
        </button>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 02 KYC · ID + selfie ───────────────────────────────────
function GuestKYC() {
  const Step = ({ n, label, state }) => (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ height: 4, borderRadius: 2, background: state === 'done' ? 'var(--cp-sage)' : state === 'active' ? 'var(--cp-terra)' : 'var(--cp-cream-2)' }} />
      <span style={{ fontSize: 11, color: state === 'idle' ? 'var(--cp-cocoa-3)' : 'var(--cp-cocoa)', fontWeight: state === 'idle' ? 400 : 600 }}>{n}. {label}</span>
    </div>
  );
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Vérification" right={<span className="cp-chip cp-chip-mustard">étape 2/3</span>} />
      <div className="cp-scroll" style={{ padding: '0 16px 20px' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 22 }}>
          <Step n="1" label="Téléphone" state="done"/>
          <Step n="2" label="Pièces" state="active"/>
          <Step n="3" label="Selfie" state="idle"/>
        </div>

        <h2 className="cp-display" style={{ fontSize: 26, fontWeight: 600, margin: 0, lineHeight: 1.15 }}>
          Photo de votre permis de conduire
        </h2>
        <p style={{ fontSize: 14, color: 'var(--cp-cocoa-3)', marginTop: 8, lineHeight: 1.5 }}>
          Tous les formats AOF sont acceptés — Sénégal, Côte d'Ivoire, Mali, Burkina, Ghana, Bénin, Togo, Niger. Validation manuelle sous 24h.
        </p>

        {/* Camera viewfinder mock */}
        <div style={{ marginTop: 18, position: 'relative', aspectRatio: '4/3', borderRadius: 22, overflow: 'hidden', background: '#241712' }}>
          <div className="cp-placeholder" style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg,#3A2620 0 12px,#241712 12px 24px)' }}>
          </div>
          {/* Document overlay */}
          <div style={{ position: 'absolute', inset: '14% 8%', border: '2px dashed #E8B43A', borderRadius: 16, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 14 }}>
            <span style={{ background: 'rgba(36,23,18,.8)', color: '#F4EBDD', fontFamily: 'var(--cp-mono)', fontSize: 11, padding: '6px 10px', borderRadius: 999, letterSpacing: '.05em' }}>
              ALIGNEZ LE RECTO DANS LE CADRE
            </span>
          </div>
          {/* corners */}
          {[[14, 8], [14, 92], [80, 8], [80, 92]].map((p, i) => (
            <div key={i} style={{
              position: 'absolute', top: `${p[0]}%`, left: `${p[1]}%`,
              width: 22, height: 22,
              borderTop: i < 2 ? '3px solid #E8B43A' : 'none',
              borderBottom: i >= 2 ? '3px solid #E8B43A' : 'none',
              borderLeft: p[1] < 50 ? '3px solid #E8B43A' : 'none',
              borderRight: p[1] >= 50 ? '3px solid #E8B43A' : 'none',
              transform: 'translate(-50%,-50%)',
            }}/>
          ))}
        </div>

        {/* What we'll check */}
        <div className="cp-card" style={{ padding: 16, marginTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Ce qu'on vérifie</div>
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ['Lisibilité de la photo et du numéro', true],
              ['Validité (date d\'expiration)', true],
              ['Correspondance avec votre selfie (étape 3)', false],
              ['Historique de conduite (si disponible)', false],
            ].map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: 'var(--cp-cocoa-2)' }}>
                <div style={{ width: 18, height: 18, borderRadius: 6, background: r[1] ? 'var(--cp-sage)' : 'var(--cp-cream-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {r[1] ? <Icon name="check" size={12} color="#fff" stroke={3}/> : <span style={{ fontSize: 10, color: 'var(--cp-cocoa-3)' }}>{i+1}</span>}
                </div>
                {r[0]}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: '12px 16px 16px', display: 'flex', gap: 10 }}>
        <button className="cp-btn cp-btn-ghost" style={{ flex: 1 }}>
          <Icon name="upload" size={16}/> Importer
        </button>
        <button className="cp-btn cp-btn-primary" style={{ flex: 2 }}>
          <Icon name="cam" size={16}/> Prendre la photo
        </button>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 03 Search & map results ────────────────────────────────
function GuestSearch() {
  const cars = [
    { name: 'Toyota Yaris', year: '2021', price: '18 500', d: '0.4', rating: 4.9, count: 47, color: '#C5532E', variant: 'hatch', tags: ['chauffeur', 'livraison'], host: 'Awa D.' },
    { name: 'Renault Logan', year: '2019', price: '22 000', d: '0.8', rating: 4.7, count: 31, color: '#5F7355', variant: 'sedan', tags: ['instant'], host: 'Moussa S.' },
    { name: 'Hyundai i10', year: '2022', price: '16 000', d: '1.2', rating: 4.8, count: 12, color: '#D9923A', variant: 'mini', tags: ['livraison'], host: 'Ndèye F.' },
    { name: 'Toyota RAV4', year: '2020', price: '38 000', d: '1.6', rating: 5.0, count: 22, color: '#241712', variant: 'suv', tags: ['chauffeur', 'instant'], host: 'Cheikh K.' },
  ];
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      {/* Map */}
      <MiniMap style={{ height: 280, flexShrink: 0 }}>
        {/* Pins */}
        {[
          { left: '22%', top: '38%', price: '18,5k', highlight: true },
          { left: '52%', top: '28%', price: '22k' },
          { left: '36%', top: '64%', price: '16k' },
          { left: '72%', top: '52%', price: '38k', highlight: false },
          { left: '60%', top: '78%', price: '24k' },
        ].map((p, i) => (
          <div key={i} style={{ position: 'absolute', left: p.left, top: p.top, transform: 'translate(-50%, -100%)' }}>
            <div style={{
              padding: '5px 11px', borderRadius: 999, background: p.highlight ? 'var(--cp-terra)' : 'var(--cp-cocoa)',
              color: '#fff', fontFamily: 'var(--cp-mono)', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(36,23,18,.3)',
            }}>{p.price}</div>
            <div style={{ width: 0, height: 0, borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderTop: `8px solid ${p.highlight ? 'var(--cp-terra)' : 'var(--cp-cocoa)'}`, margin: '0 auto' }}/>
          </div>
        ))}
        {/* Me */}
        <div style={{ position: 'absolute', left: '46%', top: '50%', transform: 'translate(-50%,-50%)' }}>
          <div style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--cp-sage)', border: '3px solid #fff', boxShadow: '0 0 0 6px rgba(95,115,85,.25)' }} />
        </div>
        {/* Search bar overlay */}
        <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex', gap: 8 }}>
          <div style={{ flex: 1, background: '#fff', borderRadius: 999, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 4px 16px rgba(36,23,18,.12)' }}>
            <Icon name="search" size={16} color="var(--cp-cocoa-3)"/>
            <span style={{ fontSize: 14, color: 'var(--cp-cocoa)', flex: 1 }}>Almadies, Dakar</span>
            <span className="cp-mono" style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>23–25 mai</span>
          </div>
          <div style={{ width: 42, height: 42, borderRadius: 999, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(36,23,18,.12)' }}>
            <Icon name="sliders" size={18} color="var(--cp-cocoa)"/>
          </div>
        </div>
        {/* Bottom filter row */}
        <div style={{ position: 'absolute', bottom: 12, left: 14, right: 14, display: 'flex', gap: 6, overflowX: 'auto' }}>
          {['Citadine','Berline','SUV','Auto','Chauffeur','< 25k F'].map((t, i) => (
            <div key={i} style={{ padding: '6px 12px', background: i === 0 ? 'var(--cp-cocoa)' : '#fff', color: i === 0 ? '#fff' : 'var(--cp-cocoa)', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(36,23,18,.08)' }}>{t}</div>
          ))}
        </div>
      </MiniMap>

      {/* Bottom sheet */}
      <div className="cp-scroll" style={{ background: 'var(--cp-paper)', borderRadius: '20px 20px 0 0', marginTop: -16, position: 'relative', padding: '14px 16px 0', flex: 1 }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--cp-line-2)', margin: '0 auto 12px' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
          <span className="cp-display" style={{ fontSize: 18, fontWeight: 600 }}>34 véhicules</span>
          <span style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>Tri · distance ↓</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 20 }}>
          {cars.map((c, i) => (
            <div key={i} className="cp-card" style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 110, flexShrink: 0, background: 'var(--cp-cream)', borderRadius: 12, padding: 6 }}>
                <CarIllustration variant={c.variant} color={c.color} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--cp-cocoa)' }}>{c.name}</span>
                  <Rating value={c.rating} count={c.count} size={12} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>{c.year} · {c.host} · {c.d} km</div>
                <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                  {c.tags.includes('chauffeur') && <span className="cp-chip cp-chip-mustard" style={{ fontSize: 10.5, padding: '3px 7px' }}>Chauffeur</span>}
                  {c.tags.includes('instant') && <span className="cp-chip cp-chip-terra" style={{ fontSize: 10.5, padding: '3px 7px' }}>Instant Book</span>}
                  {c.tags.includes('livraison') && <span className="cp-chip" style={{ fontSize: 10.5, padding: '3px 7px' }}>Livraison</span>}
                </div>
                <div className="cp-mono" style={{ marginTop: 6, fontSize: 14, fontWeight: 600, color: 'var(--cp-cocoa)' }}>{c.price} F<span style={{ color: 'var(--cp-cocoa-3)', fontWeight: 400 }}> / jour</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 04 Vehicle detail ──────────────────────────────────────
function GuestVehicleDetail() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <div className="cp-scroll" style={{ paddingBottom: 100 }}>
        {/* Hero */}
        <div style={{ position: 'relative', background: 'linear-gradient(135deg, #F4EBDD 0%, #EADFCB 100%)', padding: '0 24px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0 18px' }}>
            <button style={{ width: 38, height: 38, borderRadius: 999, background: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chev_l" size={18}/></button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={{ width: 38, height: 38, borderRadius: 999, background: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" size={17}/></button>
              <button style={{ width: 38, height: 38, borderRadius: 999, background: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="upload" size={17}/></button>
            </div>
          </div>
          <CarIllustration variant="suv" color="var(--cp-terra)" />
          {/* gallery dots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {[0,1,2,3,4,5].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: 3, background: i === 0 ? 'var(--cp-cocoa)' : 'rgba(36,23,18,.2)' }}/>)}
          </div>
        </div>

        <div style={{ padding: '20px 20px 0' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <span className="cp-chip cp-chip-sage" style={{ marginBottom: 8 }}><Icon name="shield" size={11}/> Vérifié par notre agent terrain</span>
              <h1 className="cp-display" style={{ fontSize: 28, fontWeight: 600, margin: '8px 0 4px', lineHeight: 1.1 }}>Toyota RAV4 <span style={{ color: 'var(--cp-cocoa-3)', fontWeight: 400 }}>2020</span></h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: 'var(--cp-cocoa-3)' }}>
                <Rating value={5.0} count={22} size={13} />
                <span>·</span>
                <span><Icon name="pin" size={11}/> Almadies, 1.6 km</span>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="cp-mono" style={{ fontSize: 24, fontWeight: 600 }}>38 000<span style={{ fontSize: 14, color: 'var(--cp-cocoa-3)' }}> F</span></div>
              <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>par jour</div>
            </div>
          </div>

          {/* Spec grid */}
          <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {[
              ['seat', '5'], ['gear', 'Auto'], ['fuel', 'Essence'], ['ac', 'Clim'],
            ].map((s, i) => (
              <div key={i} style={{ padding: '12px 8px', background: 'var(--cp-cream)', borderRadius: 14, textAlign: 'center' }}>
                <Icon name={s[0]} size={20} color="var(--cp-cocoa)"/>
                <div style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--cp-cocoa-2)', marginTop: 4 }}>{s[1]}</div>
              </div>
            ))}
          </div>

          {/* Host */}
          <div className="cp-card" style={{ padding: 14, marginTop: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 48, height: 48, borderRadius: 999, background: 'var(--cp-ochre)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 18 }}>CK</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Cheikh K. <span style={{ fontWeight: 400, color: 'var(--cp-cocoa-3)' }}>· Hôte depuis 2023</span></div>
              <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>Répond en <strong style={{ color: 'var(--cp-sage-2)' }}>~12 min</strong> · 97% de réponse</div>
            </div>
            <button style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-cream)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="msg" size={16}/></button>
          </div>

          {/* Chauffeur option callout */}
          <div style={{ marginTop: 14, padding: 16, borderRadius: 18, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)', position: 'relative', overflow: 'hidden' }}>
            <PatternBar kind="chevron" color="rgba(232,180,58,.3)" height={6} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}/>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ width: 36, height: 36, borderRadius: 12, background: 'var(--cp-mustard)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name="user" size={18} color="#241712"/>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Cheikh peut être votre chauffeur</div>
                <div style={{ fontSize: 12, opacity: .75, marginTop: 3, lineHeight: 1.4 }}>+ 15 000 F / jour · français, wolof, anglais. Disponible 7h–22h.</div>
              </div>
              <div style={{ width: 22, height: 22, borderRadius: 6, border: '2px solid var(--cp-mustard)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--cp-mustard)' }}><Icon name="check" size={12} color="#241712" stroke={3}/></div>
            </div>
          </div>

          {/* Description */}
          <div style={{ marginTop: 20 }}>
            <div className="cp-display" style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>Le mot de l'hôte</div>
            <p style={{ fontSize: 14, color: 'var(--cp-cocoa-2)', lineHeight: 1.55, margin: 0 }}>
              RAV4 entretenu chez Toyota CFAO, 4 pneus changés en mars. Idéal pour Saly, Lac Rose, Toubab Dialaw — clim glaciale, GPS à jour. Pas de fumée à l'intérieur SVP.
            </p>
          </div>

          {/* Rules */}
          <div style={{ marginTop: 18, padding: 14, background: 'var(--cp-cream)', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--cp-cocoa-3)' }}>Kilométrage inclus</span>
              <span className="cp-mono" style={{ fontWeight: 600 }}>200 km / jour</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--cp-cocoa-3)' }}>Surcoût</span>
              <span className="cp-mono" style={{ fontWeight: 600 }}>150 F / km</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--cp-cocoa-3)' }}>Caution bloquée</span>
              <span className="cp-mono" style={{ fontWeight: 600 }}>250 000 F</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky CTA */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '14px 16px', background: 'rgba(251,246,236,.92)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)', display: 'flex', gap: 10, alignItems: 'center' }}>
        <div>
          <div className="cp-mono" style={{ fontSize: 18, fontWeight: 600 }}>114 000 F</div>
          <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>3 jours · 23–25 mai</div>
        </div>
        <button className="cp-btn cp-btn-terra" style={{ flex: 1 }}>Réserver <Icon name="arrow_r" size={16}/></button>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 05 Booking summary ────────────────────────────────────
function GuestBooking() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Récapitulatif" />
      <div className="cp-scroll" style={{ padding: '0 16px 100px' }}>
        {/* Trip card */}
        <div className="cp-card" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 92, background: 'var(--cp-cream)', borderRadius: 10, padding: 4 }}>
            <CarIllustration variant="suv" color="var(--cp-terra)"/>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Toyota RAV4 2020</div>
            <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>Hôte · Cheikh K.</div>
            <span className="cp-chip cp-chip-mustard" style={{ marginTop: 6, fontSize: 10.5, padding: '3px 7px' }}><Icon name="user" size={10}/>Chauffeur inclus</span>
          </div>
        </div>

        {/* Dates */}
        <div style={{ marginTop: 16, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Période</div>
        <div className="cp-card" style={{ padding: 14, marginTop: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>DÉBUT</div>
            <div className="cp-display" style={{ fontSize: 18, fontWeight: 600 }}>Ven. 23 mai</div>
            <div className="cp-mono" style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>09:00</div>
          </div>
          <div style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="arrow_r" size={14}/>
          </div>
          <div style={{ flex: 1, textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>FIN</div>
            <div className="cp-display" style={{ fontSize: 18, fontWeight: 600 }}>Dim. 25 mai</div>
            <div className="cp-mono" style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>18:00</div>
          </div>
        </div>

        {/* Pickup mode */}
        <div style={{ marginTop: 16, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Remise des clés</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <div style={{ flex: 1, padding: 14, borderRadius: 16, background: 'var(--cp-cream)', border: '2px solid var(--cp-cocoa)' }}>
            <Icon name="key" size={18}/>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>Sur place</div>
            <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>Almadies · Gratuit</div>
          </div>
          <div style={{ flex: 1, padding: 14, borderRadius: 16, background: '#fff', border: '1px solid var(--cp-line)' }}>
            <Icon name="pin" size={18} color="var(--cp-cocoa-3)"/>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6, color: 'var(--cp-cocoa-3)' }}>Livraison</div>
            <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>+ 5 000 F</div>
          </div>
        </div>

        {/* Reason */}
        <div style={{ marginTop: 16, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Motif <span style={{ fontWeight: 400, textTransform: 'none' }}>(optionnel)</span></div>
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {['Week-end Saly','Voyage famille','Mariage','Travail','Autre'].map((t,i)=>(
            <div key={i} className="cp-chip" style={{ background: i === 0 ? 'var(--cp-cocoa)' : 'var(--cp-cream-2)', color: i === 0 ? '#fff' : 'var(--cp-cocoa-2)' }}>{t}</div>
          ))}
        </div>

        {/* Price breakdown */}
        <div style={{ marginTop: 18, padding: 16, background: 'var(--cp-cream)', borderRadius: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Détail du prix</div>
          {[
            ['38 000 F × 3 jours', '114 000 F', false],
            ['Chauffeur · 3 jours', '45 000 F', false],
            ['Frais de service plateforme', '6 800 F', false],
            ['Caution bloquée (remboursée)', '250 000 F', true],
          ].map((r, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', color: r[2] ? 'var(--cp-cocoa-3)' : 'var(--cp-cocoa-2)' }}>
              <span>{r[0]}{r[2] && <Icon name="info" size={11} color="var(--cp-cocoa-3)" style={{ marginLeft: 4 }}/>}</span>
              <span className="cp-mono">{r[1]}</span>
            </div>
          ))}
          <div style={{ height: 1, background: 'var(--cp-line-2)', margin: '10px 0' }}/>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>À débiter aujourd'hui</span>
            <span className="cp-mono" style={{ fontSize: 22, fontWeight: 700 }}>165 800 F</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)', marginTop: 4 }}>+ 250 000 F bloqués (non débités) · libérés sous 48h après le trip.</div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '14px 16px', background: 'rgba(251,246,236,.92)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)' }}>
        <button className="cp-btn cp-btn-terra" style={{ width: '100%' }}>Payer 165 800 F <Icon name="arrow_r" size={16}/></button>
      </div>
      <HomeIndicator />
    </div>
  );
}

window.GuestOnboarding = GuestOnboarding;
window.GuestKYC = GuestKYC;
window.GuestSearch = GuestSearch;
window.GuestVehicleDetail = GuestVehicleDetail;
window.GuestBooking = GuestBooking;
