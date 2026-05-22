// host.jsx — Host mobile screens (listing creation, dashboard)

// ── 10 Host listing creation ───────────────────────────────
function HostListing() {
  const PhotoSlot = ({ label, done }) => (
    <div style={{ aspectRatio: '1', borderRadius: 12, background: done ? 'var(--cp-cocoa)' : '#fff', border: done ? 'none' : '1.5px dashed var(--cp-line-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
      {done ? (
        <>
          <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg, #3A2620 0 8px, #241712 8px 16px)' }}/>
          <span className="cp-mono" style={{ position: 'absolute', bottom: 6, left: 8, fontSize: 9, color: '#F4EBDD', opacity: .9 }}>{label}</span>
          <div style={{ position: 'absolute', top: 6, right: 6, width: 16, height: 16, borderRadius: 999, background: 'var(--cp-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={10} color="#fff" stroke={4}/></div>
        </>
      ) : (
        <>
          <Icon name="plus" size={20} color="var(--cp-cocoa-3)"/>
          <span style={{ position: 'absolute', bottom: 6, fontSize: 10, color: 'var(--cp-cocoa-3)' }}>{label}</span>
        </>
      )}
    </div>
  );

  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Nouveau véhicule" right={<span className="cp-mono" style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>brouillon</span>} />
      <div className="cp-scroll" style={{ padding: '0 16px 110px' }}>
        {/* Progress */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
          {[1,2,3,4,5].map(i => (
            <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= 3 ? 'var(--cp-cocoa)' : 'var(--cp-cream-2)' }}/>
          ))}
        </div>
        <div style={{ fontSize: 11, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Étape 3/5 · Photos</div>
        <h2 className="cp-display" style={{ fontSize: 26, fontWeight: 600, margin: '6px 0 6px', lineHeight: 1.15 }}>Montrez votre véhicule sous tous les angles</h2>
        <p style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', lineHeight: 1.5, margin: 0 }}>Les annonces avec 6+ photos guidées convertissent 3× mieux. Suivez les cadres — on s'occupe du recadrage.</p>

        {/* Photo grid */}
        <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <PhotoSlot label="Avant" done />
          <PhotoSlot label="Côté D" done />
          <PhotoSlot label="Arrière" done />
          <PhotoSlot label="Côté G" done />
          <PhotoSlot label="Intérieur" />
          <PhotoSlot label="Compteur" />
        </div>
        <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: 'var(--cp-cream)', display: 'flex', gap: 10, alignItems: 'center' }}>
          <Icon name="info" size={16} color="var(--cp-cocoa-3)"/>
          <span style={{ fontSize: 12, color: 'var(--cp-cocoa-2)' }}>Un agent terrain peut passer vérifier le véhicule — gratuit pour les 50 premiers. <u>Demander</u></span>
        </div>

        {/* Spec preview */}
        <div style={{ marginTop: 20, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Aperçu de l'annonce</div>
        <div className="cp-card" style={{ padding: 14, marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 96, background: 'var(--cp-cream)', borderRadius: 10, padding: 5 }}>
            <CarIllustration variant="sedan" color="var(--cp-sage)"/>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Renault Logan 2019</div>
            <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)', marginTop: 2 }}>Mermoz · 5 places · Auto · Essence</div>
            <div className="cp-mono" style={{ marginTop: 4, fontSize: 13, fontWeight: 600 }}>22 000 F<span style={{ color: 'var(--cp-cocoa-3)', fontWeight: 400 }}> / jour</span></div>
          </div>
          <Icon name="eye" size={18} color="var(--cp-cocoa-3)"/>
        </div>

        {/* Chauffeur option */}
        <div style={{ marginTop: 16, padding: 14, borderRadius: 16, background: 'rgba(232,180,58,.18)', border: '1px solid rgba(232,180,58,.35)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="user" size={18} color="#7A5A0F"/>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: '#5A4309' }}>Vous proposer comme chauffeur</div>
              <div style={{ fontSize: 11.5, color: '#7A5A0F', marginTop: 1 }}>Beaucoup d'hôtes préfèrent garder leurs clés. C'est OK — proposez un service avec chauffeur.</div>
            </div>
            <div style={{ width: 36, height: 22, borderRadius: 999, background: 'var(--cp-cocoa)', position: 'relative' }}>
              <div style={{ width: 18, height: 18, background: '#fff', borderRadius: 999, position: 'absolute', top: 2, right: 2 }}/>
            </div>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '12px 16px', background: 'rgba(251,246,236,.95)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)', display: 'flex', gap: 10 }}>
        <button className="cp-btn cp-btn-ghost" style={{ flex: 1 }}>Retour</button>
        <button className="cp-btn cp-btn-primary" style={{ flex: 2 }}>Continuer · Prix <Icon name="arrow_r" size={16}/></button>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 11 Host mobile dashboard ───────────────────────────────
function HostDashboardMobile() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      {/* Header */}
      <div style={{ padding: '8px 20px 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>Diatou ·</div>
            <div className="cp-display" style={{ fontSize: 24, fontWeight: 600 }}>Bonsoir 👋</div>
          </div>
          <div style={{ position: 'relative' }}>
            <div style={{ width: 42, height: 42, borderRadius: 999, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={18}/></div>
            <div style={{ position: 'absolute', top: -2, right: -2, padding: '2px 6px', borderRadius: 999, background: 'var(--cp-terra)', color: '#fff', fontSize: 10, fontWeight: 700 }}>3</div>
          </div>
        </div>
      </div>

      <div className="cp-scroll" style={{ padding: '0 16px 100px' }}>
        {/* Revenue card */}
        <div style={{ padding: 18, borderRadius: 22, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)', position: 'relative', overflow: 'hidden' }}>
          <PatternBar kind="tri" color="rgba(232,180,58,.12)" height={120} style={{ position: 'absolute', right: -40, top: -10, width: 200, transform: 'rotate(12deg)' }}/>
          <div style={{ fontSize: 12, opacity: .7, fontFamily: 'var(--cp-mono)', textTransform: 'uppercase', letterSpacing: '.08em' }}>Revenus · mai 2026</div>
          <div className="cp-display" style={{ fontSize: 44, fontWeight: 700, lineHeight: 1, marginTop: 6 }}>
            342 800<span style={{ fontSize: 18, fontWeight: 500, opacity: .7, marginLeft: 4 }}>F</span>
          </div>
          <div style={{ marginTop: 4, fontSize: 12, color: 'var(--cp-mustard)' }}>↑ 18% vs avril · 11 trips terminés</div>

          {/* Sparkline */}
          <svg viewBox="0 0 280 60" style={{ width: '100%', height: 50, marginTop: 14 }}>
            <path d="M0 50 L30 42 L60 46 L90 38 L120 30 L150 32 L180 22 L210 28 L240 18 L280 10" stroke="var(--cp-mustard)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M0 50 L30 42 L60 46 L90 38 L120 30 L150 32 L180 22 L210 28 L240 18 L280 10 L280 60 L0 60 Z" fill="url(#g1)" opacity=".25"/>
            <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E8B43A"/><stop offset="100%" stopColor="#E8B43A" stopOpacity="0"/></linearGradient></defs>
          </svg>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontFamily: 'var(--cp-mono)', fontSize: 10, opacity: .55 }}>
            <span>1 mai</span><span>15 mai</span><span>22 mai</span>
          </div>
        </div>

        {/* Quick actions */}
        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
          {[
            ['cal', 'Calendrier'],
            ['cam', 'Photos'],
            ['receipt', 'Paiements'],
            ['plus', 'Ajouter'],
          ].map((a, i) => (
            <div key={i} style={{ aspectRatio: '1', borderRadius: 16, background: '#fff', border: '1px solid var(--cp-line)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name={a[0]} size={20}/>
              <span style={{ fontSize: 10.5, fontWeight: 500 }}>{a[1]}</span>
            </div>
          ))}
        </div>

        {/* Pending requests */}
        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="cp-display" style={{ fontSize: 17, fontWeight: 600 }}>Demandes</span>
          <span className="cp-chip cp-chip-terra" style={{ fontSize: 11 }}>3 en attente</span>
        </div>
        <div className="cp-card" style={{ padding: 14, marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 999, background: 'var(--cp-terra)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14 }}>MA</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Maïmouna A.</div>
              <div style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)' }}>Logan · 24–26 mai · 3 jours</div>
            </div>
            <div className="cp-mono" style={{ fontSize: 14, fontWeight: 600 }}>66 000 F</div>
          </div>
          <div style={{ marginTop: 8, padding: 8, background: 'rgba(232,180,58,.15)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="flame" size={14} color="#7A5A0F"/>
            <span style={{ fontSize: 11.5, color: '#5A4309' }}><strong>Urgent · besoin d'une réponse sous 1h40</strong></span>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="cp-btn cp-btn-ghost" style={{ flex: 1, padding: '10px 14px', fontSize: 13 }}>Décliner</button>
            <button className="cp-btn cp-btn-primary" style={{ flex: 2, padding: '10px 14px', fontSize: 13 }}>Accepter</button>
          </div>
        </div>

        {/* My vehicles */}
        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="cp-display" style={{ fontSize: 17, fontWeight: 600 }}>Mes véhicules</span>
          <span style={{ fontSize: 12, color: 'var(--cp-cocoa-3)' }}>2 actifs</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {[
            { name: 'Renault Logan 2019', variant: 'sedan', color: 'var(--cp-sage)', occ: 76, last: '21 mai' },
            { name: 'Hyundai i10 2022', variant: 'mini', color: 'var(--cp-ochre)', occ: 54, last: '18 mai' },
          ].map((v, i) => (
            <div key={i} className="cp-card" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 80, background: 'var(--cp-cream)', borderRadius: 10, padding: 5 }}>
                <CarIllustration variant={v.variant} color={v.color}/>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{v.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)' }}>Dernier trip · {v.last}</div>
                <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 6, borderRadius: 4, background: 'var(--cp-cream-2)', overflow: 'hidden' }}>
                    <div style={{ width: `${v.occ}%`, height: '100%', background: 'var(--cp-sage)' }}/>
                  </div>
                  <span className="cp-mono" style={{ fontSize: 11, fontWeight: 600 }}>{v.occ}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom nav */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '1px solid var(--cp-line)', display: 'flex', padding: '8px 16px 12px', justifyContent: 'space-around', alignItems: 'center' }}>
        {[
          ['home', 'Accueil', true],
          ['cal', 'Calendrier', false],
          ['msg', 'Messages', false],
          ['user', 'Profil', false],
        ].map((n, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, color: n[2] ? 'var(--cp-terra)' : 'var(--cp-cocoa-3)', flex: 1 }}>
            <Icon name={n[0]} size={22}/>
            <span style={{ fontSize: 10, fontWeight: 600 }}>{n[1]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

window.HostListing = HostListing;
window.HostDashboardMobile = HostDashboardMobile;
