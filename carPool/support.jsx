// support.jsx — WhatsApp support thread + dispute (litige) flow

// ── 12 WhatsApp support thread (mobile) ────────────────────
function SupportWhatsApp() {
  const Msg = ({ from, time, children, mediaTop, sys }) => (
    sys ? (
      <div style={{ alignSelf: 'center', padding: '6px 10px', background: 'rgba(244,235,221,.9)', borderRadius: 8, fontSize: 11, color: 'var(--cp-cocoa-3)', maxWidth: '80%', textAlign: 'center', boxShadow: '0 1px 1px rgba(0,0,0,.06)' }}>{children}</div>
    ) : (
      <div style={{ alignSelf: from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '78%' }}>
        <div style={{
          padding: mediaTop ? '6px 6px 6px 6px' : '7px 11px 6px',
          borderRadius: from === 'me' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
          background: from === 'me' ? '#D9F4D8' : '#fff',
          boxShadow: '0 1px 1px rgba(0,0,0,.08)',
          fontSize: 13.5, lineHeight: 1.4, color: '#241712',
        }}>
          {mediaTop}
          <div style={{ padding: mediaTop ? '6px 8px 0' : 0 }}>{children}</div>
          <div style={{ fontSize: 10, color: 'rgba(36,23,18,.5)', textAlign: 'right', marginTop: 2, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 3 }}>
            {time}
            {from === 'me' && <svg width="14" height="9" viewBox="0 0 14 9"><path d="M1 5l3 3 5-6M6 5l3 3 5-6" stroke="#34B7F1" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
          </div>
        </div>
      </div>
    )
  );

  return (
    <div className="cp-root cp-screen" style={{ background: '#EAE0D2' }}>
      <StatusBar />
      {/* WhatsApp header */}
      <div style={{ padding: '8px 14px', background: '#075E54', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
        <Icon name="chev_l" size={22} color="#fff"/>
        <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--cp-cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CarPoolMark size={22}/>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: 6 }}>
            carPool Support <svg width="14" height="14" viewBox="0 0 24 24" fill="#34B7F1"><path d="M12 2 4 6v6c0 5 4 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,.75)' }}>en ligne · répond en ~4 min</div>
        </div>
        <Icon name="phone" size={20} color="#fff"/>
        <Icon name="cam" size={20} color="#fff"/>
      </div>

      {/* Pattern bg */}
      <div className="cp-scroll" style={{
        padding: '14px 12px 8px',
        backgroundImage: 'radial-gradient(rgba(36,23,18,.06) 1.5px, transparent 1.6px)',
        backgroundSize: '14px 14px',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        <Msg sys>aujourd'hui</Msg>

        <Msg from="me" time="14:02">
          Bonsoir 👋 j'ai loué la RAV4 de Cheikh ce week-end, je dois la rendre demain à 18h. Mais j'ai un petit souci sur le pare-choc avant.
        </Msg>

        <Msg from="them" time="14:03">
          Bonsoir Bineta 🙂 Pas de souci, on s'en occupe. Vous pouvez m'envoyer une photo du pare-choc + le contexte ?
        </Msg>

        <Msg from="me" time="14:06"
          mediaTop={
            <div style={{ width: '100%', aspectRatio: '4/3', borderRadius: 8, background: '#241712', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(135deg, #3A2620 0 10px, #241712 10px 20px)' }}/>
              <div style={{ position: 'absolute', bottom: 8, left: 8, color: '#F4EBDD', fontFamily: 'var(--cp-mono)', fontSize: 10, opacity: .8 }}>IMG_4452 · 1.2 Mo</div>
            </div>
          }>
          Petite rayure de ~10 cm. Je touchais un trottoir en sortant de la station-service.
        </Msg>

        <Msg from="them" time="14:08">
          OK reçu. Je vois bien la rayure, ce n'est pas un dommage majeur. Je vous propose ceci :
        </Msg>
        <Msg from="them" time="14:08">
          1. Vous documentez la rayure au check-out (4 photos guidées)<br/>
          2. Cheikh confirme l'état<br/>
          3. On évalue selon le barème — pour une rayure 10 cm : <strong>~22 000 F</strong> de retenue sur la caution<br/>
          4. Vous récupérez <strong>228 000 F</strong> sous 24h
        </Msg>

        {/* Offer card */}
        <div style={{ alignSelf: 'flex-start', maxWidth: '88%' }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 12, boxShadow: '0 1px 2px rgba(0,0,0,.08)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Icon name="receipt" size={16} color="var(--cp-cocoa)"/>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Proposition de règlement</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--cp-cocoa-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Caution bloquée</span><span className="cp-mono">250 000 F</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Retenue · rayure 10 cm</span><span className="cp-mono" style={{ color: 'var(--cp-bad)' }}>− 22 000 F</span></div>
              <div style={{ height: 1, background: 'var(--cp-line)' }}/>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>À vous rendre</span><span className="cp-mono">228 000 F</span></div>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--cp-line-2)', background: '#fff', fontSize: 12, fontWeight: 600 }}>Contester</button>
              <button style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: 'none', background: 'var(--cp-cocoa)', color: '#fff', fontSize: 12, fontWeight: 600 }}>Accepter</button>
            </div>
            <div style={{ fontSize: 9.5, color: 'var(--cp-cocoa-3)', marginTop: 6, textAlign: 'center', fontFamily: 'var(--cp-mono)' }}>signé par carPool · 14:08 · #trip-4421</div>
          </div>
          <div style={{ fontSize: 10, color: 'rgba(36,23,18,.55)', marginTop: 2, paddingLeft: 4 }}>14:08 ✓✓</div>
        </div>

        <Msg from="me" time="14:09">D'accord, je préfère accepter. C'est juste.</Msg>
      </div>

      {/* Input */}
      <div style={{ padding: '8px 8px 8px', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, background: '#EAE0D2' }}>
        <div style={{ flex: 1, background: '#fff', borderRadius: 999, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--cp-cocoa-3)' }}>
          <span>😊</span>
          <span style={{ flex: 1 }}>Message</span>
          <span>📎</span>
          <span>📷</span>
        </div>
        <div style={{ width: 42, height: 42, borderRadius: 999, background: '#075E54', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M2 12 22 4l-4 9 4 9L2 12Z"/></svg>
        </div>
      </div>
      <HomeIndicator />
    </div>
  );
}

// ── 13 Dispute (litige) flow — mobile evidence collector ────
function SupportDispute() {
  return (
    <div className="cp-root cp-screen">
      <StatusBar />
      <ScreenHeader title="Litige" right={<span className="cp-chip cp-chip-terra" style={{ fontSize: 11 }}>#LIT-0312</span>}/>
      <div className="cp-scroll" style={{ padding: '0 16px 100px' }}>
        {/* Status banner */}
        <div style={{ padding: 14, borderRadius: 16, background: 'rgba(232,180,58,.18)', border: '1px solid rgba(232,180,58,.4)', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--cp-mustard)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flag" size={16} color="#241712"/>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#5A4309' }}>En instruction · médiateur assigné</div>
            <div style={{ fontSize: 12, color: '#7A5A0F', marginTop: 2, lineHeight: 1.4 }}>Décision sous 48h ouvrées. Vous serez notifié sur WhatsApp.</div>
          </div>
        </div>

        {/* Timeline */}
        <div style={{ marginTop: 18 }}>
          {[
            { time: '23/05 · 18:14', label: 'Litige ouvert par l\'hôte', desc: 'Cheikh K. signale un kilométrage dépassé et un niveau d\'essence inférieur.', done: true },
            { time: '23/05 · 19:02', label: 'Preuves soumises par les deux parties', desc: '4 photos + relevé GPS + reçu carburant.', done: true },
            { time: '24/05 · 09:30', label: 'Médiateur assigné', desc: 'Awa Diallo · agent carPool · awa.d@carpool.app', done: true, active: true },
            { time: '~26/05', label: 'Décision rendue', desc: 'Avec justification écrite, application automatique.', done: false },
            { time: '+24h', label: 'Application & appel possible', desc: 'Vous pouvez faire appel une fois si désaccord.', done: false },
          ].map((s, i, a) => (
            <div key={i} style={{ display: 'flex', gap: 12, paddingBottom: i < a.length - 1 ? 14 : 0 }}>
              <div style={{ position: 'relative', paddingTop: 4 }}>
                <div style={{
                  width: 18, height: 18, borderRadius: 999,
                  background: s.done ? (s.active ? 'var(--cp-terra)' : 'var(--cp-sage)') : '#fff',
                  border: '2px solid', borderColor: s.done ? 'transparent' : 'var(--cp-line-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {s.done && !s.active && <Icon name="check" size={10} color="#fff" stroke={4}/>}
                  {s.active && <div style={{ width: 6, height: 6, borderRadius: 999, background: '#fff' }}/>}
                </div>
                {i < a.length - 1 && <div style={{ position: 'absolute', top: 24, left: 9, width: 1, bottom: -14, borderLeft: '1.5px dashed var(--cp-line-2)' }}/>}
              </div>
              <div style={{ flex: 1, paddingBottom: 4 }}>
                <div className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cocoa-3)', letterSpacing: '.05em', textTransform: 'uppercase' }}>{s.time}</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2, color: s.done ? 'var(--cp-cocoa)' : 'var(--cp-cocoa-3)' }}>{s.label}</div>
                <div style={{ fontSize: 12.5, color: 'var(--cp-cocoa-3)', marginTop: 3, lineHeight: 1.45 }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Claim */}
        <div style={{ marginTop: 14, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Détail de la réclamation</div>
        <div className="cp-card" style={{ padding: 14, marginTop: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Toyota RAV4 · trip #4421</div>
              <div style={{ fontSize: 12, color: 'var(--cp-cocoa-3)' }}>21–23 mai · Cheikh K. ↔ vous</div>
            </div>
            <div className="cp-mono" style={{ fontSize: 13, color: 'var(--cp-cocoa-3)' }}>250 000 F</div>
          </div>
          <div style={{ height: 1, background: 'var(--cp-line)', margin: '12px 0' }}/>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Motif</div>
          <div style={{ fontSize: 12.5, color: 'var(--cp-cocoa-2)', marginTop: 4, lineHeight: 1.5 }}>Kilométrage déclaré 388 km vs. 600 km inclus · niveau carburant ¼ vs. ¾ à la remise.</div>
          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            <div style={{ padding: 10, borderRadius: 10, background: 'var(--cp-cream)' }}>
              <div className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cocoa-3)' }}>RÉCLAMÉ</div>
              <div className="cp-mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--cp-bad)' }}>54 200 F</div>
            </div>
            <div style={{ padding: 10, borderRadius: 10, background: 'var(--cp-cream)' }}>
              <div className="cp-mono" style={{ fontSize: 10, color: 'var(--cp-cocoa-3)' }}>VOTRE PROPOSITION</div>
              <div className="cp-mono" style={{ fontSize: 16, fontWeight: 700 }}>18 000 F</div>
            </div>
          </div>
        </div>

        {/* Evidence */}
        <div style={{ marginTop: 14, fontSize: 12, fontWeight: 600, color: 'var(--cp-cocoa-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Vos preuves <span style={{ fontWeight: 400, textTransform: 'none' }}>· 4 pièces</span></div>
        <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {[
            { kind: 'photo', label: 'Compteur' },
            { kind: 'photo', label: 'Carburant' },
            { kind: 'doc',   label: 'Reçu pompe' },
            { kind: 'plus',  label: 'Ajouter' },
          ].map((e, i) => (
            <div key={i} style={{ aspectRatio: '1', borderRadius: 10, background: e.kind === 'plus' ? '#fff' : 'var(--cp-cocoa)', border: e.kind === 'plus' ? '1.5px dashed var(--cp-line-2)' : 'none', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {e.kind === 'plus' ? (
                <Icon name="plus" size={20} color="var(--cp-cocoa-3)"/>
              ) : (
                <>
                  <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg, #3A2620 0 8px, #241712 8px 16px)' }}/>
                  <Icon name={e.kind === 'doc' ? 'file' : 'cam'} size={18} color="rgba(244,235,221,.5)"/>
                </>
              )}
              <span style={{ position: 'absolute', bottom: 4, left: 4, right: 4, textAlign: 'center', fontSize: 9, fontWeight: 600, color: e.kind === 'plus' ? 'var(--cp-cocoa-3)' : '#F4EBDD' }}>{e.label}</span>
            </div>
          ))}
        </div>

        {/* Mediator */}
        <div className="cp-card" style={{ padding: 14, marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 999, background: 'var(--cp-terra)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>AD</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Awa Diallo</div>
            <div style={{ fontSize: 11.5, color: 'var(--cp-cocoa-3)' }}>Médiatrice carPool · répond sous 2h</div>
          </div>
          <button style={{ width: 36, height: 36, borderRadius: 999, background: '#25D366', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="msg" size={16} color="#fff"/></button>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '12px 16px', background: 'rgba(251,246,236,.95)', backdropFilter: 'blur(10px)', borderTop: '1px solid var(--cp-line)', display: 'flex', gap: 10 }}>
        <button className="cp-btn cp-btn-ghost" style={{ flex: 1 }}>Voir le barème</button>
        <button className="cp-btn cp-btn-primary" style={{ flex: 1 }}>Parler à un agent</button>
      </div>
      <HomeIndicator />
    </div>
  );
}

window.SupportWhatsApp = SupportWhatsApp;
window.SupportDispute = SupportDispute;
