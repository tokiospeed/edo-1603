/* ------------------------------------------------------------------
   EDO 1603 — cinematic introduction
-------------------------------------------------------------------*/

export interface IntroStage {
  dur: number;
  title: string;
  note: string;
  cam: [number, number, number];
}

export const STAGES: IntroStage[] = [
  {
    dur: 4400,
    title: 'EDO',
    note: '1603 — The Birth of Tokyo. An illustrated journey into the world of early Edo.',
    cam: [1080, 420, 0.62],
  },
  {
    dur: 4600,
    title: 'I · The Land',
    note: 'A coastal plain of paddy, pine and tidal water. Edo begins as a small bright knot in an older agricultural world.',
    cam: [1250, 520, 0.78],
  },
  {
    dur: 4800,
    title: 'II · Edo Castle',
    note: 'Tokugawa Ieyasu makes the old Hōjō stronghold the seat of the new shogunate. The great keep is still years away — what stands here is walls, gates, palaces and constant construction.',
    cam: [-360, -420, 1.12],
  },
  {
    dur: 4000,
    title: 'III · The Waterways',
    note: 'Dōsan-bori is cut from the Nihonbashi river to the southern moat: the working throat of a town still growing out of a marsh.',
    cam: [140, 280, 1.32],
  },
  {
    dur: 4200,
    title: 'IV · Nihonbashi',
    note: 'A timber bridge raised across the river in the very year of the shogunate. From here the highways of Japan are counted.',
    cam: [250, 548, 1.72],
  },
  {
    dur: 3800,
    title: 'V · The Samurai Quarter',
    note: 'Walled estates of daimyo and retainers, ordered gardens between the gate and the reception hall.',
    cam: [220, -720, 1.18],
  },
  {
    dur: 3800,
    title: 'VI · The Merchant Streets',
    note: 'Rice, timber, textiles and pottery crowd the road to the bridge; warehouses take what the canal delivers.',
    cam: [520, 330, 1.48],
  },
  {
    dur: 3800,
    title: 'VII · Temples & Shrines',
    note: 'Senso-ji is ancient. The town around it is not — the precinct is only just beginning to form.',
    cam: [985, -760, 1.42],
  },
  {
    dur: 3800,
    title: 'VIII · The Living City',
    note: 'Carpenters, porters, monks, boats and smoke. The castle town breathes.',
    cam: [300, -260, 0.92],
  },
];

export function IntroSequence({
  stage,
  onSkip,
}: {
  stage: number;
  onSkip: () => void;
}) {
  const s = STAGES[stage];
  return (
    <div className="intro">
      <div className="intro-veil" />
      <div className="intro-card" key={stage}>
        {stage === 0 ? (
          <>
            <div className="intro-main">EDO</div>
            <div className="intro-year">1603 — THE BIRTH OF TOKYO</div>
            <div className="intro-rule" />
            <div className="intro-sub">{s.note}</div>
          </>
        ) : (
          <>
            <div className="intro-stage">{s.title}</div>
            <div className="intro-rule" />
            <div className="intro-note">{s.note}</div>
          </>
        )}
      </div>
      <div className="intro-progress">
        {STAGES.map((st, i) => (
          <span key={i} className={i <= stage ? 'is-on' : ''} style={{ flexGrow: st.dur }} />
        ))}
      </div>
      <button className="intro-skip" onClick={onSkip}>
        Skip the introduction
      </button>
    </div>
  );
}
