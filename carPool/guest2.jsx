// guest2.jsx — Guest mobile screens part 2: payment, check-in, trip, review

// ── 06 Mobile Money payment + caution explanation ─────────
function GuestPayment() {
  const Provider = ({ label, sub, color, dot, selected }) => (
    <div style={{
      padding: 14, borderRadius: 16, background: '#fff',
      border: selected ? '2px solid var(--cp-cocoa)' : '1px solid var(--cp-line)',
      display: 'flex', alignItems: 'center', gap: 12,
    }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: color, color: dot || '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>{label.slice(0,2).toUpperCase()}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{label}</div>
        <div className="cp-mono" style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)' }}>{sub}</div>
      </div>
      <div style={{ width: 20, height: 20, borderRadius: 999, border: '2px solid', borderColor: selected ? 'var(--cp-cocoa)' : 'var(--cp-line-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {selected && <div style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--cp-cocoa)' }}/>}
      </div>
    </div>
  );
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Paiement" right={<span className="cp-chip cp-chip-sage" style={{ fontSize: 11 }}><Icon name="shield" size={11}/>Sécurisé</span>} />
      <div className="cp-scroll" style={{ padding: '0 16px 100px' }}>
        {/* Caution explainer */}
        <div style={{ padding: 16, borderRadius: 18, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ display: 'flex', gap: 14 }}>
            <div style={{ flex: 1 }}>
              <div className="cp-display" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.1 }}>La caution n'est <span style={{ color: 'var(--cp-mustard)' }}>pas débitée.</span></div>
              <div style={{ fontSize: 13, opacity: .8, marginTop: 8, lineHeight: 1.5 }}>250 000 F sont réservés sur votre compte. Vous les récupérez intégralement sous 48h après la restitution, sauf litige.</div>
            </div>
            <div style={{ position: 'relative', width: 84, height: 84, flexShrink: 0 }}>
              <svg viewBox="0 0 100 100" width="84" height="84">
                <circle cx="50" cy="50" r="40" stroke="rgba(244,235,221,.15)" strokeWidth="8" fill="none"/>
                <circle cx="50" cy="50" r="40" stroke="var(--cp-mustard)" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray="200 251" transform="rotate(-90 50 50)"/>
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                <span className="cp-mono" style={{ fontSize: 11, opacity: .7 }}>caution</span>
                <span className="cp-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--cp-mustard)' }}>250k</span>
              </div>
            </div>
          </div>
          {/* Timeline */}
          <div style={{ marginTop: 14, padding: 10, background: 'rgba(244,235,221,.06)', borderRadius: 12 }}>
            {[
              ['Aujourd\'hui', 'Caution réservée · tarif débité (165 800 F)', true],
              ['25 mai · 18h', 'Restitution + check-out photo', false],
              ['27 mai', 'Caution libérée → Wave', false],
            ].map((r, i, a) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', paddingBottom: i < a.length - 1 ? 10 : 0 }}>
                <div style={{ position: 'relative', paddingTop: 4 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 999, background: r[2] ? 'var(--cp-mustard)' : 'rgba(244,235,221,.4)' }}/>
                  {i < a.length - 1 && <div style={{ position: 'absolute', top: 14, left: 3.5, width: 1, height: 18, background: 'rgba(244,235,221,.2)' }}/>}
                </div>
                <div>
                  <div className="cp-mono" style={{ fontSize: 10, opacity: .65, textTransform: 'uppercase', letterSpacing: '.05em' }}>{r[0]}</div>
                  <div style={{ fontSize: 12, marginTop: 1 }}>{r[1]}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Methods */}
        <div style={{ marginTop: 18, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Mode de paiement</div>
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Provider label="Wave"          sub="+221 77 412 06 89" color="#1E8DEB" selected />
          <Provider label="Orange Money"  sub="+221 77 412 06 89" color="#FF6600" />
          <Provider label="Free Money"    sub="autre numéro" color="#CB1F2A" />
          <Provider label="Carte bancaire" sub="Visa · Mastercard" color="#241712" />
        </div>

        {/* Cash option */}
        <div style={{ marginTop: 12, padding: 12, borderRadius: 14, background: 'var(--cp-cream)', display: 'flex', gap: 10, alignItems: 'center' }}>
          <Icon name="money" size={20} color="var(--cp-cocoa-3)"/>
          <div style={{ fontSize: 12.5, color: 'var(--cp-cocoa-2)', lineHeight: 1.4, flex: 1 }}>
            Payer le tarif en <strong>espèces à la remise</strong>. La caution reste bloquée en Mobile Money.
          </div>
          <div style={{ width: 32, height: 18, borderRadius: 999, background: 'var(--cp-line-2)', position: 'relative' }}>
            <div style={{ width: 14, height: 14, background: '#fff', borderRadius: 999, position: 'absolute', top: 2, left: 2 }}/>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '14px 16px', background: 'rgba(251,246,236,.95)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)' }}>
        <button className="cp-btn cp-btn-terra" style={{ width: '100%' }}>
          Confirmer · <span className="cp-mono">165 800 F</span> avec Wave
        </button>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 07 Check-in photo flow with guided overlay ─────────────
function GuestCheckIn() {
  const angles = [
    { id: 1, label: 'Avant', done: true },
    { id: 2, label: 'Côté droit', done: true },
    { id: 3, label: 'Arrière', done: true },
    { id: 4, label: 'Côté gauche', done: false, active: true },
    { id: 5, label: 'Intérieur avant', done: false },
    { id: 6, label: 'Compteur', done: false },
  ];
  return (
    <div className="cp-root cp-screen dark">
      <StatusBar dark />
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {/* Viewfinder */}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 40% 60%, #5A3C32 0%, #241712 70%)' }}>
          {/* "ghost car" overlay */}
          <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: .4 }}>
            <g stroke="#E8B43A" strokeWidth="2.5" fill="none" strokeDasharray="6 6">
              <path d="M40 380 L80 270 Q100 240 140 240 L290 240 Q320 240 340 270 L370 320 Q380 330 380 360 L380 410 Q380 430 360 430 L60 430 Q40 430 40 410 Z"/>
              <circle cx="120" cy="430" r="40"/>
              <circle cx="320" cy="430" r="40"/>
            </g>
          </svg>
          {/* Cross-hair */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: 80, height: 80, borderRadius: 999, border: '2px solid rgba(244,235,221,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--cp-mustard)' }}/>
            </div>
          </div>
        </div>

        {/* Top bar */}
        <div style={{ position: 'absolute', top: 8, left: 16, right: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <button style={{ width: 38, height: 38, borderRadius: 999, background: 'rgba(36,23,18,.6)', backdropFilter: 'blur(10px)', border: '1px solid rgba(244,235,221,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={18} color="#F4EBDD"/></button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cream)', opacity: .6, letterSpacing: '.1em' }}>CHECK-IN · 4/6</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--cp-cream)' }}>Côté gauche</div>
          </div>
          <div style={{ width: 38, height: 38, borderRadius: 999, background: 'rgba(36,23,18,.6)', backdropFilter: 'blur(10px)', border: '1px solid rgba(244,235,221,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="info" size={18} color="#F4EBDD"/></div>
        </div>

        {/* Hint */}
        <div style={{ position: 'absolute', top: 80, left: 16, right: 16, padding: '10px 14px', background: 'rgba(232,180,58,.95)', borderRadius: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: '#241712', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="cam" size={14} color="#E8B43A"/>
          </div>
          <div style={{ flex: 1, fontSize: 12.5, color: '#241712', lineHeight: 1.35 }}>
            <strong>Reculez de 2 pas.</strong> Cadrez tout le côté gauche, des roues au toit.
          </div>
        </div>

        {/* Bottom panel */}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '20px 16px 14px', background: 'linear-gradient(180deg, transparent, rgba(36,23,18,.95) 30%)' }}>
          {/* Thumbnail strip */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 22 }}>
            {angles.map(a => (
              <div key={a.id} style={{ flex: 1, position: 'relative', aspectRatio: '1', borderRadius: 9, background: a.done ? '#3A2620' : 'rgba(36,23,18,.5)', border: a.active ? '2px solid #E8B43A' : '1px solid rgba(244,235,221,.15)', overflow: 'hidden' }}>
                {a.done && (
                  <>
                    <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg, #5A3C32 0 6px, #3A2620 6px 12px)' }}/>
                    <div style={{ position: 'absolute', top: 3, right: 3, width: 14, height: 14, borderRadius: 999, background: 'var(--cp-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={9} color="#fff" stroke={4}/>
                    </div>
                  </>
                )}
                <div style={{ position: 'absolute', bottom: 2, left: 0, right: 0, textAlign: 'center', fontSize: 8.5, color: a.done ? '#F4EBDD' : 'rgba(244,235,221,.6)', fontWeight: 600 }}>{a.label}</div>
              </div>
            ))}
          </div>
          {/* Capture button row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(244,235,221,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="upload" size={18} color="#F4EBDD"/></div>
            <button style={{ width: 74, height: 74, borderRadius: 999, background: 'var(--cp-mustard)', border: '4px solid rgba(244,235,221,.3)', boxShadow: '0 0 0 6px rgba(232,180,58,.2)' }}/>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(244,235,221,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="refresh" size={18} color="#F4EBDD"/></div>
          </div>
        </div>
      </div>
      <HomeIndicator dark />
    </div>
  );
}

// ── 08 Trip in progress + GPS tracking ─────────────────────
function GuestTrip() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <MiniMap style={{ height: 360, flexShrink: 0 }}>
        {/* Route */}
        <svg viewBox="0 0 400 360" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path d="M60 320 Q120 280 160 240 T280 140 L340 60" stroke="#C5532E" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M60 320 Q120 280 160 240 T280 140 L340 60" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeDasharray="4 6" />
        </svg>
        {/* Start */}
        <div style={{ position: 'absolute', left: '15%', top: '88%', transform: 'translate(-50%,-50%)' }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: 'var(--cp-cocoa)', border: '3px solid #fff' }}/>
        </div>
        {/* Current */}
        <div style={{ position: 'absolute', left: '54%', top: '46%', transform: 'translate(-50%,-50%)' }}>
          <div style={{ width: 56, height: 56, borderRadius: 999, background: 'rgba(197,83,46,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pulse 2s infinite' }}>
            <div style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--cp-terra)', border: '3px solid #fff', boxShadow: '0 4px 12px rgba(197,83,46,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="car" size={14} color="#fff" stroke={2.5}/>
            </div>
          </div>
        </div>
        {/* Destination */}
        <div style={{ position: 'absolute', left: '85%', top: '15%', transform: 'translate(-50%,-50%)' }}>
          <div style={{ padding: '4px 10px', borderRadius: 999, background: 'var(--cp-cocoa)', color: '#fff', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>Saly</div>
        </div>
      </MiniMap>

      <div className="cp-scroll" style={{ background: 'var(--cp-paper)', borderRadius: '24px 24px 0 0', marginTop: -20, padding: '14px 16px 100px', flex: 1, position: 'relative' }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--cp-line-2)', margin: '0 auto 14px' }}/>

        {/* Trip status header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <span className="cp-chip cp-chip-sage"><span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--cp-sage)', display: 'inline-block', marginRight: 2 }}/>Trip en cours</span>
            <h2 className="cp-display" style={{ fontSize: 24, fontWeight: 600, margin: '8px 0 4px', lineHeight: 1.1 }}>Vers Saly Portudal</h2>
            <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>Reste 47 min · 62 km</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="cp-mono" style={{ fontSize: 22, fontWeight: 700 }}>11:32</div>
            <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>arrivée prévue</div>
          </div>
        </div>

        {/* Metric strip */}
        <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {[
            ['Km parcourus', '88', 'de 200 inclus'],
            ['Vitesse', '74', 'km/h'],
            ['Carburant', '¾', 'restant'],
          ].map((m, i) => (
            <div key={i} className="cp-card" style={{ padding: 12 }}>
              <div className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{m[0]}</div>
              <div className="cp-display" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>{m[1]}</div>
              <div style={{ fontSize: 10.5, color: 'var(--cp-cocoa-3)' }}>{m[2]}</div>
            </div>
          ))}
        </div>

        {/* Host card */}
        <div className="cp-card" style={{ padding: 12, marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-ochre)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 14 }}>CK</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Cheikh K. <span style={{ fontWeight: 400, color: 'var(--cp-cocoa-3)' }}>· Hôte</span></div>
            <div style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)' }}>Position partagée jusqu'à la restitution</div>
          </div>
          <button style={{ width: 38, height: 38, borderRadius: 999, background: '#25D366', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="msg" size={16} color="#fff"/></button>
          <button style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-cocoa)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="phone" size={16} color="#F4EBDD"/></button>
        </div>

        {/* Quick actions */}
        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div style={{ padding: 14, borderRadius: 14, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="shield" size={18} color="var(--cp-sage-2)"/>
            <div><div style={{ fontSize: 13, fontWeight: 600 }}>Assistance</div><div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>24/7 · WhatsApp</div></div>
          </div>
          <div style={{ padding: 14, borderRadius: 14, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="flag" size={18} color="var(--cp-terra)"/>
            <div><div style={{ fontSize: 13, fontWeight: 600 }}>Signaler</div><div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>incident · panne</div></div>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '12px 16px', background: 'rgba(251,246,236,.95)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)' }}>
        <button className="cp-btn cp-btn-primary" style={{ width: '100%' }}>
          <Icon name="key" size={16}/> Restituer le véhicule
        </button>
      </div>
      <HomeIndicator />
      <style>{`@keyframes pulse {0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.1)}}`}</style>
    </div>
  );
}

// ── 09 Post-trip review ────────────────────────────────────
function GuestReview() {
  const Crit = ({ label, value }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px dashed var(--cp-line)' }}>
      <span style={{ fontSize: 14, color: 'var(--cp-cocoa-2)' }}>{label}</span>
      <div style={{ display: 'flex', gap: 4 }}>
        {[1,2,3,4,5].map(i => (
          <Icon key={i} name="star" size={20} color={i <= value ? '#E8B43A' : '#DCCDB1'}/>
        ))}
      </div>
    </div>
  );
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Votre avis" />
      <div className="cp-scroll" style={{ padding: '0 20px 100px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', padding: '8px 0 14px' }}>
          <div style={{ width: 84, background: 'var(--cp-cream)', borderRadius: 16, padding: 8, margin: '0 auto' }}>
            <CarIllustration variant="suv" color="var(--cp-terra)"/>
          </div>
          <div className="cp-display" style={{ fontSize: 24, fontWeight: 600, marginTop: 14, lineHeight: 1.15 }}>
            Comment c'était avec<br/><span style={{ color: 'var(--cp-terra)' }}>Cheikh & la RAV4 ?</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', marginTop: 6 }}>3 jours · 188 km · Dakar → Saly → Dakar</div>
        </div>

        {/* Star pickers */}
        <div className="cp-card" style={{ padding: '4px 16px', marginTop: 14 }}>
          <Crit label="État du véhicule" value={5} />
          <Crit label="Conformité avec l'annonce" value={5} />
          <Crit label="Communication" value={5} />
          <Crit label="Ponctualité" value={4} />
        </div>

        {/* Text */}
        <div style={{ marginTop: 16, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Quelques mots <span style={{ fontWeight: 400, textTransform: 'none' }}>(optionnel)</span></div>
        <textarea className="cp-field" rows={4} placeholder="Cheikh a été super flexible sur l'horaire de remise. La voiture était impeccable, clim parfaite pour la route de Saly…" defaultValue="Voiture impeccable, clim glaciale. Cheikh très flexible — m'a laissé décaler la remise d'une heure. Je recommande à 100%." style={{ marginTop: 8, resize: 'none', fontFamily: 'var(--cp-sans)' }}/>

        {/* Tags */}
        <div style={{ marginTop: 16, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['Voiture propre','Hôte flexible','Très ponctuel','Clim parfaite','Bonne communication','Comme l\'annonce'].map((t,i)=>(
            <div key={i} className="cp-chip" style={{ background: i < 4 ? 'var(--cp-cocoa)' : 'var(--cp-cream-2)', color: i < 4 ? '#fff' : 'var(--cp-cocoa-2)' }}>{i < 4 && '✓ '}{t}</div>
          ))}
        </div>

        {/* Hidden until reveal */}
        <div className="cp-card" style={{ padding: 14, marginTop: 16, background: 'var(--cp-cream)', border: '1px dashed var(--cp-line-2)' }}>
          <div style={{ fontSize: 12.5, color: 'var(--cp-cocoa-3)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="eyeoff" size={14}/>
            <span>L'avis de Cheikh est masqué jusqu'à votre publication ou 14 jours.</span>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '12px 16px', background: 'rgba(251,246,236,.95)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)' }}>
        <button className="cp-btn cp-btn-primary" style={{ width: '100%' }}>Publier mon avis</button>
      </div>
      <HomeIndicator />
    </div>
  );
}

window.GuestPayment = GuestPayment;
window.GuestCheckIn = GuestCheckIn;
window.GuestTrip = GuestTrip;
window.GuestReview = GuestReview;
