// web-dashboard.jsx — Host web dashboard (1440×900 inside browser frame)

function HostWebDashboard() {
  const days = ['L','M','M','J','V','S','D'];
  // Build a calendar matrix May 2026 (1st = Friday)
  // weeks of 7: 0 = empty
  const calendar = [
    [0,0,0,0,1,2,3],
    [4,5,6,7,8,9,10],
    [11,12,13,14,15,16,17],
    [18,19,20,21,22,23,24],
    [25,26,27,28,29,30,31],
  ];
  // bookings: dayNum -> {type, label}
  const bookings = {
    3:  { car: 'logan', type: 'past' },
    4:  { car: 'logan', type: 'past' },
    8:  { car: 'i10',   type: 'past' },
    9:  { car: 'i10',   type: 'past' },
    10: { car: 'i10',   type: 'past' },
    15: { car: 'logan', type: 'past' },
    16: { car: 'logan', type: 'past' },
    22: { car: 'logan', type: 'live' },
    23: { car: 'rav4',  type: 'pending' },
    24: { car: 'rav4',  type: 'pending' },
    25: { car: 'rav4',  type: 'pending' },
    28: { car: 'i10',   type: 'block' },
    29: { car: 'logan', type: 'pending' },
    30: { car: 'logan', type: 'pending' },
  };
  const carColor = (c) => ({ logan: 'var(--cp-sage)', i10: 'var(--cp-ochre)', rav4: 'var(--cp-terra)' }[c]);

  return (
    <div className="cp-root" style={{ width: '100%', height: '100%', display: 'flex', background: 'var(--cp-paper)', overflow: 'hidden' }}>
      {/* Sidebar */}
      <div style={{ width: 240, background: 'var(--cp-cocoa)', color: 'var(--cp-cream)', padding: '22px 18px', display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <CarPoolMark size={28} dark/>
          <span className="cp-display" style={{ fontSize: 20, fontWeight: 700 }}>car<span style={{ color: 'var(--cp-terra)' }}>Pool</span></span>
          <span className="cp-mono" style={{ fontSize: 9, padding: '2px 6px', background: 'rgba(244,235,221,.1)', borderRadius: 4, marginLeft: 'auto' }}>HOST</span>
        </div>
        {[
          ['grid', 'Tableau de bord', true],
          ['cal', 'Calendrier', false],
          ['car', 'Mes véhicules', false],
          ['msg', 'Messages', false, 4],
          ['receipt', 'Paiements', false],
          ['user', 'Conducteurs', false],
          ['settings', 'Réglages', false],
        ].map((it, i) => (
          <div key={i} style={{ padding: '11px 12px', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, fontSize: 13.5, fontWeight: it[2] ? 600 : 500, color: it[2] ? 'var(--cp-cream)' : 'rgba(244,235,221,.7)', background: it[2] ? 'rgba(244,235,221,.08)' : 'transparent', cursor: 'pointer' }}>
            <Icon name={it[0]} size={17}/>
            <span style={{ flex: 1 }}>{it[1]}</span>
            {it[3] && <span style={{ background: 'var(--cp-terra)', color: '#fff', fontSize: 10, padding: '2px 6px', borderRadius: 999, fontWeight: 700 }}>{it[3]}</span>}
          </div>
        ))}
        <div style={{ marginTop: 'auto', padding: 14, borderRadius: 14, background: 'rgba(232,180,58,.12)', border: '1px solid rgba(232,180,58,.25)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Icon name="bolt" size={14} color="var(--cp-mustard)"/>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--cp-mustard)' }}>SUPERHÔTE</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(244,235,221,.75)', lineHeight: 1.4 }}>Encore <strong>2 trips</strong> ce mois pour réduire votre commission à 15%.</div>
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Top bar */}
        <div style={{ padding: '14px 28px', borderBottom: '1px solid var(--cp-line)', display: 'flex', alignItems: 'center', gap: 16, background: '#fff', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>Bonsoir,</div>
            <div className="cp-display" style={{ fontSize: 18, fontWeight: 600 }}>Diatou Faye</div>
          </div>
          <div style={{ flex: 1, maxWidth: 360, marginLeft: 28, padding: '9px 14px', background: 'var(--cp-cream)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="search" size={15} color="var(--cp-cocoa-3)"/>
            <span style={{ fontSize: 13, color: 'var(--cp-cocoa-3)', flex: 1 }}>Rechercher un trip, un conducteur…</span>
            <span className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cocoa-3)', padding: '2px 5px', border: '1px solid var(--cp-line-2)', borderRadius: 4 }}>⌘K</span>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="cp-btn cp-btn-ghost" style={{ padding: '10px 16px', fontSize: 13 }}><Icon name="plus" size={15}/> Ajouter véhicule</button>
            <div style={{ position: 'relative' }}>
              <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={17}/></div>
              <div style={{ position: 'absolute', top: -2, right: -2, padding: '1px 5px', borderRadius: 999, background: 'var(--cp-terra)', color: '#fff', fontSize: 9, fontWeight: 700 }}>3</div>
            </div>
            <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-ochre)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14 }}>DF</div>
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: 'auto', padding: '24px 28px' }}>
          {/* KPI row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
            {[
              { label: 'Revenus · mai', value: '342 800', unit: 'F', delta: '+18%', deltaColor: 'var(--cp-sage)', chart: 'up' },
              { label: 'Taux d\'occupation', value: '67', unit: '%', delta: '+4 pts', deltaColor: 'var(--cp-sage)', chart: 'up' },
              { label: 'Trips ce mois', value: '11', unit: '', delta: '3 en cours', deltaColor: 'var(--cp-cocoa-3)' },
              { label: 'Note moyenne', value: '4.92', unit: '★', delta: '47 avis', deltaColor: 'var(--cp-mustard)' },
            ].map((k, i) => (
              <div key={i} className="cp-card" style={{ padding: 18 }}>
                <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)' }}>{k.label}</div>
                <div style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span className="cp-display" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>{k.value}</span>
                  <span style={{ fontSize: 14, color: 'var(--cp-cocoa-3)', fontWeight: 600 }}>{k.unit}</span>
                </div>
                <div style={{ marginTop: 8, fontSize: 11.5, color: k.deltaColor, fontWeight: 500 }}>{k.delta}</div>
              </div>
            ))}
          </div>

          {/* Two-column */}
          <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14 }}>
            {/* Calendar */}
            <div className="cp-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <div className="cp-display" style={{ fontSize: 18, fontWeight: 600 }}>Calendrier · mai 2026</div>
                  <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)' }}>Vue consolidée 3 véhicules</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--cp-cream)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chev_l" size={14}/></button>
                  <button style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--cp-cream)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="chev_r" size={14}/></button>
                </div>
              </div>
              {/* Header */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, fontFamily: 'var(--cp-mono)', fontSize: 10, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', marginBottom: 6 }}>
                {days.map((d, i) => <div key={i} style={{ padding: '4px 6px', letterSpacing: '.05em' }}>{d}</div>)}
              </div>
              {/* Weeks */}
              <div style={{ display: 'grid', gridTemplateRows: 'repeat(5, 1fr)', gap: 4 }}>
                {calendar.map((week, wi) => (
                  <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                    {week.map((d, di) => {
                      if (!d) return <div key={di}/>;
                      const b = bookings[d];
                      const today = d === 22;
                      return (
                        <div key={di} style={{ aspectRatio: '1.4/1', borderRadius: 8, background: today ? 'var(--cp-cocoa)' : '#fff', border: '1px solid var(--cp-line)', padding: 6, position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div style={{ fontSize: 11, fontWeight: 600, color: today ? 'var(--cp-mustard)' : (b?.type === 'past' ? 'var(--cp-cocoa-3)' : 'var(--cp-cocoa)') }}>{d}</div>
                          {b && (
                            <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end' }}>
                              {b.type === 'block' ? (
                                <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'repeating-linear-gradient(45deg, var(--cp-cocoa-3) 0 3px, transparent 3px 6px)' }}/>
                              ) : (
                                <div style={{ flex: 1, height: 4, borderRadius: 2, background: carColor(b.car), opacity: b.type === 'pending' ? .45 : 1, position: 'relative' }}>
                                  {b.type === 'pending' && <div style={{ position: 'absolute', inset: 0, borderRadius: 2, background: `repeating-linear-gradient(45deg, ${carColor(b.car)} 0 4px, transparent 4px 8px)` }}/>}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              {/* Legend */}
              <div style={{ marginTop: 14, display: 'flex', gap: 16, fontSize: 12, color: 'var(--cp-cocoa-3)', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, borderRadius: 2, background: 'var(--cp-sage)' }}/>Logan</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, borderRadius: 2, background: 'var(--cp-ochre)' }}/>i10</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, borderRadius: 2, background: 'var(--cp-terra)' }}/>RAV4</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, borderRadius: 2, background: 'repeating-linear-gradient(45deg, var(--cp-terra) 0 4px, transparent 4px 8px)' }}/>En attente</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, borderRadius: 2, background: 'repeating-linear-gradient(45deg, var(--cp-cocoa-3) 0 3px, transparent 3px 6px)' }}/>Bloqué</span>
              </div>
            </div>

            {/* Right column: requests + vehicles */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="cp-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div className="cp-display" style={{ fontSize: 17, fontWeight: 600 }}>Demandes en attente</div>
                  <span className="cp-chip cp-chip-terra" style={{ fontSize: 11 }}>3</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    { who: 'Maïmouna A.', car: 'Logan', date: '24–26 mai', price: '66 000', urgent: true, init: 'MA' },
                    { who: 'Pape T.', car: 'RAV4', date: '23–25 mai', price: '114 000', urgent: false, init: 'PT' },
                    { who: 'Aïssatou N.', car: 'i10', date: '29 mai → 02 juin', price: '80 000', urgent: false, init: 'AN' },
                  ].map((r, i) => (
                    <div key={i} style={{ padding: 12, borderRadius: 12, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--cp-cocoa)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12 }}>{r.init}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{r.who} <span style={{ fontWeight: 400, color: 'var(--cp-cocoa-3)' }}>· {r.car}</span></div>
                        <div style={{ fontSize: 11, color: 'var(--cp-cocoa-3)' }}>{r.date} · <span className="cp-mono">{r.price} F</span></div>
                      </div>
                      {r.urgent && <span style={{ padding: '2px 6px', background: 'var(--cp-terra)', color: '#fff', fontSize: 9.5, borderRadius: 999, fontWeight: 700 }}>URGENT</span>}
                      <button style={{ width: 30, height: 30, borderRadius: 999, background: 'var(--cp-cocoa)', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} stroke={3}/></button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="cp-card" style={{ padding: 18 }}>
                <div className="cp-display" style={{ fontSize: 17, fontWeight: 600, marginBottom: 4 }}>Performance véhicules</div>
                <div style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)', marginBottom: 14 }}>Taux d'occupation sur 30 jours</div>
                {[
                  { name: 'Renault Logan', occ: 76, rev: '178 200', color: 'var(--cp-sage)' },
                  { name: 'Hyundai i10', occ: 54, rev: '108 000', color: 'var(--cp-ochre)' },
                  { name: 'Toyota RAV4', occ: 88, rev: '264 000', color: 'var(--cp-terra)' },
                ].map((v, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < 2 ? '1px dashed var(--cp-line)' : 'none' }}>
                    <div style={{ width: 44, background: 'var(--cp-cream)', borderRadius: 8, padding: 4 }}>
                      <CarIllustration variant={['sedan','mini','suv'][i]} color={v.color}/>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{v.name}</div>
                      <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1, height: 5, borderRadius: 3, background: 'var(--cp-cream-2)', overflow: 'hidden' }}>
                          <div style={{ width: `${v.occ}%`, height: '100%', background: v.color }}/>
                        </div>
                        <span className="cp-mono" style={{ fontSize: 11, fontWeight: 600 }}>{v.occ}%</span>
                      </div>
                    </div>
                    <div className="cp-mono" style={{ fontSize: 12, fontWeight: 600, textAlign: 'right' }}>{v.rev} F</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent trips table */}
          <div className="cp-card" style={{ padding: 20, marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="cp-display" style={{ fontSize: 17, fontWeight: 600 }}>Derniers trips</div>
              <button className="cp-btn cp-btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }}><Icon name="download" size={13}/> Export CSV</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.2fr 1fr 0.8fr 1fr 0.6fr 0.4fr', gap: 8, fontSize: 11, fontFamily: 'var(--cp-mono)', color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.05em', paddingBottom: 8, borderBottom: '1px solid var(--cp-line)' }}>
              <span>Conducteur</span><span>Véhicule</span><span>Dates</span><span>Km</span><span>Montant</span><span>Note</span><span></span>
            </div>
            {[
              ['Pape Thiam',     'PT', 'sage',  'Logan',  '15–16 mai', 142, '44 000',  5.0],
              ['Yacine Sow',     'YS', 'ochre', 'i10',    '08–10 mai', 188, '48 000',  4.8],
              ['Bineta Diop',    'BD', 'terra', 'RAV4',   '03–04 mai', 96,  '76 000',  5.0],
              ['Oumou Bâ',       'OB', 'sage',  'Logan',  '01–02 mai', 124, '44 000',  4.7],
            ].map((r, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.2fr 1fr 0.8fr 1fr 0.6fr 0.4fr', gap: 8, fontSize: 13, padding: '12px 0', borderBottom: i < 3 ? '1px dashed var(--cp-line)' : 'none', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 999, background: `var(--cp-${r[2]==='sage'?'sage':r[2]==='ochre'?'ochre':'terra'})`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11 }}>{r[1]}</div>
                  <span>{r[0]}</span>
                </div>
                <span style={{ color: 'var(--cp-cocoa-3)' }}>{r[3]}</span>
                <span className="cp-mono" style={{ fontSize: 12 }}>{r[4]}</span>
                <span className="cp-mono" style={{ fontSize: 12 }}>{r[5]} km</span>
                <span className="cp-mono" style={{ fontWeight: 600 }}>{r[6]} F</span>
                <span><Rating value={r[7]} size={12}/></span>
                <span><Icon name="chev_r" size={14} color="var(--cp-cocoa-3)"/></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

window.HostWebDashboard = HostWebDashboard;
