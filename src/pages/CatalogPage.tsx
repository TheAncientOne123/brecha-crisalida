import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { ITEMS, TIERS, CATEGORY_INFO, CLASS_PROFICIENCY, canUse, tierById, SPELLS, SPELL_SCHOOLS, SPELL_RULE, type Category, type Tier } from '../../shared/catalog/equipment'
import { MONSTERS, FINAL_BOSS, type Rank } from '../../shared/catalog/monsters'
import { THEMES, ROOM_KINDS, TRAPS, PUZZLES, TIMED_ROOMS, CRYSTALS, LOCKS, MERCHANTS, DISCOVERY_RULE } from '../../shared/catalog/dungeons'
import { GUILDS, MAGES, BOONS, MISSIONS, APPROACHES, MACULA_TIERS, REP_TIERS, REPRESENTATIVE_TURN, DIALOGUE_RULE } from '../../shared/catalog/guilds'
import { FEATS, CHEM_GAINS, CHEM_LOSSES, SYNC_LEVELS, BOND_LEVELS, BOND_RULE } from '../../shared/catalog/chemistry'
import { VENUES, BIOMES, ARENA_EVENTS, EVENT_KINDS } from '../../shared/catalog/arena'
import { RACES, CLASSES, CORE_RULES, FACTIONS, CLASS_STYLE, RACE_STYLE, HECHICERO_RACE_TALENTS, type ClassId } from '../../shared/lore/lore'
import { BRAND, HISTORY, CRIBA_RULES } from '../../shared/lore/brecha'
import { TierTag, signed } from '../components/ui/bits'

const SECTIONS = [
  ['', 'Lore'], ['equipo', 'Equipo'], ['hechizos', 'Hechizos'], ['bestiario', 'Bestiario'], ['catacumbas', 'Catacumbas'],
  ['gremios', 'Gremios'], ['quimica', 'Química'], ['arena', 'Arena'],
] as const

export default function CatalogPage() {
  useEffect(() => { document.title = 'Catálogo · La Brecha Crisálida' }, [])
  return (
    <div className="catalog">
      <header className="cat-top">
        <Link to="/" className="brand"><span>🦋</span>{BRAND.name}</Link>
        <nav>{SECTIONS.map(([p, l]) => <NavLink key={p} to={`/catalogo/${p}`} end={p === ''}>{l}</NavLink>)}</nav>
      </header>
      <main className="cat-main">
        <Routes>
          <Route index element={<LoreSection />} />
          <Route path="equipo" element={<EquipmentSection />} />
          <Route path="hechizos" element={<SpellsSection />} />
          <Route path="bestiario" element={<BestiarySection />} />
          <Route path="catacumbas" element={<DungeonSection />} />
          <Route path="gremios" element={<GuildSection />} />
          <Route path="quimica" element={<ChemSection />} />
          <Route path="arena" element={<ArenaSection />} />
        </Routes>
      </main>
    </div>
  )
}

function LoreSection() {
  return (
    <div className="col gap">
      <section className="cat-hero"><h1>{BRAND.name}</h1><p>{BRAND.tagline}</p></section>
      <div className="timeline">{HISTORY.map((h) => <article key={h.id}><small>{h.era}</small><h3>{h.title}</h3><p>{h.text}</p></article>)}</div>
      <h2>Reglas de la Criba</h2>
      <div className="auto-grid">{CRIBA_RULES.map((r) => <div key={r.id} className="panel"><h3>{r.title}</h3><p>{r.text}</p></div>)}</div>
      <h2>Razas de Meridyan</h2>
      <div className="auto-grid">
        {RACES.map((r) => (
          <div key={r.id} className="panel" style={{ borderColor: `hsl(${RACE_STYLE[r.id].hue} 50% 45% / .5)` }}>
            <h3>{RACE_STYLE[r.id].glyph} {r.name}</h3>
            <p className="small">{r.description}</p>
            <p className="small muted">MOV {r.movBase} · Aguante {r.dadoAguante}</p>
            {r.talentos.map((t) => <p key={t.id} className="small"><b>{t.name}:</b> {t.description}</p>)}
          </div>
        ))}
      </div>
      <h2>Clases</h2>
      <div className="auto-grid">
        {CLASSES.map((c) => (
          <div key={c.id} className="panel">
            <h3>{CLASS_STYLE[c.id].glyph} {c.name} <span className="dim small">· {CLASS_STYLE[c.id].role}</span></h3>
            <p className="small">{c.description}</p>
            {c.talentos.map((t) => <p key={t.id} className="small"><b>{t.name}:</b> {t.description}</p>)}
            {c.specialRules && <p className="small muted">{c.specialRules}</p>}
            <p className="small dim">Usa: {CLASS_PROFICIENCY[c.id].map((k) => CATEGORY_INFO[k].name).join(', ')}</p>
          </div>
        ))}
      </div>
      <div className="panel"><h3>Talentos de hechicero por raza</h3>{Object.entries(HECHICERO_RACE_TALENTS).map(([race, ts]) => <p key={race} className="small"><b>{RACES.find((r) => r.id === race)?.name}:</b> {ts?.map((t) => `${t.name} (${t.description})`).join(' · ')}</p>)}</div>
      <h2>Reglas base</h2>
      <div className="auto-grid">{CORE_RULES.map((r) => <div key={r.id} className="panel"><h3>{r.title}</h3><p className="small">{r.text}</p></div>)}</div>
      <h2>Facciones</h2>
      <div className="auto-grid">{FACTIONS.map((f) => <div key={f.id} className="panel"><h3>{f.name}</h3><p className="small">{f.description}</p></div>)}</div>
    </div>
  )
}

function EquipmentSection() {
  const [cls, setCls] = useState<ClassId | ''>('')
  const [tier, setTier] = useState<Tier | ''>('')
  const [cat, setCat] = useState<Category | ''>('')
  const [q, setQ] = useState('')
  const list = useMemo(() => ITEMS.filter((i) => (!cls || canUse(i, cls)) && (!tier || i.tier === tier) && (!cat || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase()))), [cls, tier, cat, q])
  return (
    <div className="col gap">
      <h1>Equipo <span className="dim small">{list.length} de {ITEMS.length}</span></h1>
      <p className="muted">Común, Refinado y Raro se generan sobre cada pieza base con reglas fijas. Épico y Legendario son piezas únicas. La categoría decide qué clase puede usarlo.</p>
      <div className="row wrap">
        <select className="input" value={cls} onChange={(e) => setCls(e.target.value as ClassId)}><option value="">Todas las clases</option>{CLASSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input" value={tier} onChange={(e) => setTier(e.target.value as Tier)}><option value="">Todos los tiers</option>{TIERS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value as Category)}><option value="">Todas las categorías</option>{(Object.keys(CATEGORY_INFO) as Category[]).map((k) => <option key={k} value={k}>{CATEGORY_INFO[k].name}</option>)}</select>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" />
      </div>
      <div className="tier-legend">{TIERS.map((t) => <span key={t.id} style={{ color: t.color }}>■ {t.name}: ATQ +{t.atq} · daño +{t.dmg} · DEF +{t.def} · POD +{t.pod}</span>)}</div>
      <table className="cat-table">
        <thead><tr><th>Objeto</th><th>Tier</th><th>Categoría</th><th>Estadísticas</th><th>Efecto</th><th>Clases</th><th>Precio</th></tr></thead>
        <tbody>
          {list.map((i) => (
            <tr key={i.id}>
              <td><b style={{ color: tierById(i.tier).color }}>{i.name}</b>{i.lore && <div className="dim small">«{i.lore}»</div>}</td>
              <td><TierTag tier={i.tier} /></td>
              <td className="small">{CATEGORY_INFO[i.category].name}</td>
              <td className="small mono">{[i.damage && `${i.damage}${i.dmgBonus ? `+${i.dmgBonus}` : ''}`, i.atq && `ATQ ${signed(i.atq)}`, i.def && `DEF +${i.def}`, i.pod && `POD +${i.pod}`, i.mana && `MN +${i.mana}`, i.movCost && `MOV −${i.movCost}`, i.range, i.reload && `Rec ${i.reload}`].filter(Boolean).join(' · ')}</td>
              <td className="small">{[i.properties.join(', '), i.effect].filter(Boolean).join(' — ')}</td>
              <td className="small dim">{CLASSES.filter((c) => canUse(i, c.id)).map((c) => CLASS_STYLE[c.id].glyph).join(' ')}</td>
              <td className="mono small">{i.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SpellsSection() {
  return (
    <div className="col gap">
      <h1>Hechizos</h1>
      <p className="muted">{SPELL_RULE}</p>
      <div className="auto-grid">
        {SPELLS.map((s) => { const sc = SPELL_SCHOOLS[s.school]; return <div key={s.id} className="panel" style={{ borderColor: sc.color + '66' }}><h3 style={{ color: sc.color }}>{s.name}</h3><p className="small muted">{sc.name} · {s.cost} maná{s.forbidden ? ' · PROHIBIDA' : ''}</p><p className="small">{s.effect}</p><p className="small dim">Escalado: {s.scaling}</p></div> })}
      </div>
    </div>
  )
}

function BestiarySection() {
  const [rank, setRank] = useState<Rank | ''>('')
  return (
    <div className="col gap">
      <h1>Bestiario</h1>
      <div className="row">{(['', 'minion', 'medio', 'jefe'] as const).map((r) => <button key={r} className={`btn sm ${rank === r ? 'on' : 'ghost'}`} onClick={() => setRank(r)}>{r || 'Todos'}</button>)}</div>
      <div className="auto-grid wide">
        {MONSTERS.filter((m) => !rank || m.rank === rank).map((m) => (
          <div key={m.id} className={`panel monster r-${m.rank}`}>
            <div className="spread"><h3>{m.glyph} {m.name}</h3><span className="chip">{m.rank}</span></div>
            <p className="small mono">PV {m.pv} · DEF {m.def} · ATQ +{m.atq} · {m.damage} · MOV {m.mov}{m.groupSize ? ` · grupo ${m.groupSize}` : ''}</p>
            {m.abilities.map((a) => <p key={a.name} className="small"><b>{a.name}</b>{a.recharge ? ` (${a.recharge})` : ''}: {a.text}</p>)}
            {m.phases?.map((p) => <p key={p.name} className="small phase"><b>Fase {p.at} · {p.name}:</b> {p.text}</p>)}
            {(m.weakness || m.resist) && <p className="small">{m.weakness && <span className="ok">Débil: {m.weakness}. </span>}{m.resist && <span className="bad">Resiste: {m.resist}.</span>}</p>}
            <p className="small muted">{m.background}</p>
            <p className="small dim">{m.family} · {m.habitats.join(', ')} · botín {m.loot.map((l) => `${l.tier} ${Math.round(l.chance * 100)}%`).join(', ') || '—'}</p>
          </div>
        ))}
      </div>
      <div className="panel"><h3>{FINAL_BOSS.name}</h3><p className="small mono">PV {FINAL_BOSS.pv} · DEF {FINAL_BOSS.def} · ATQ +{FINAL_BOSS.atq}</p><p className="small muted">{FINAL_BOSS.note}</p></div>
    </div>
  )
}

function DungeonSection() {
  return (
    <div className="col gap">
      <h1>Catacumbas</h1>
      <h2>Cristales primigenios</h2>
      <div className="auto-grid">{CRYSTALS.map((c) => <div key={c.id} className="panel" style={{ borderColor: c.color }}><h3 style={{ color: c.color }}>◆ {c.name}</h3><p className="small">{c.power}</p><p className="small muted">{c.lore}</p></div>)}</div>
      <h2>Temas</h2>
      <div className="auto-grid">{THEMES.map((t) => <div key={t.id} className="panel" style={{ background: `linear-gradient(160deg, ${t.palette[0]}, var(--panel))` }}><h3 style={{ color: t.palette[1] }}>{t.name}</h3><p className="small">{t.desc}</p><p className="small muted">Jefe: {MONSTERS.find((m) => m.id === t.bossId)?.name} · Peligros: {t.hazards.join(', ')}</p><p className="small dim">{t.ambience.join(' · ')}</p></div>)}</div>
      <h2>Salas</h2>
      <div className="auto-grid">{ROOM_KINDS.map((r) => <div key={r.id} className="panel" style={{ borderColor: r.color + '88' }}><h3 style={{ color: r.color }}>{r.icon} {r.name}</h3><p className="small">{r.desc}</p><p className="small muted">🎭 {r.dmGuide}</p></div>)}</div>
      <div className="panel"><h3>Descubrimiento por sala</h3><p>{DISCOVERY_RULE}</p></div>
      <h2>Cerraduras</h2>
      <div className="auto-grid">{Object.entries(LOCKS).map(([k, l]) => <div key={k} className="panel"><h3>{l.icon} {l.name}</h3><p className="small">{l.desc}</p></div>)}</div>
      <h2>Trampas</h2>
      <table className="cat-table"><thead><tr><th>Trampa</th><th>Detectar</th><th>Desactivar</th><th>Salvación</th><th>Efecto</th><th>Temas</th></tr></thead><tbody>{TRAPS.map((t) => <tr key={t.id}><td><b>{t.name}</b></td><td className="mono">{t.detect}</td><td className="mono">{t.disarm}</td><td className="small">{t.save}</td><td className="small">{t.effect}{t.timed ? ` (${t.timed} asaltos)` : ''}</td><td className="small dim">{t.themes === 'todas' ? 'todas' : t.themes.join(', ')}</td></tr>)}</tbody></table>
      <h2>Salas trampa (cuenta atrás)</h2>
      <div className="auto-grid">{TIMED_ROOMS.map((t) => <div key={t.id} className="panel"><h3>⏳ {t.name} · {t.rounds} asaltos</h3><p className="small">{t.setup}</p><p className="small ok">Escape: {t.escape}</p><p className="small bad">Fallo: {t.failure}</p></div>)}</div>
      <h2>Puzzles</h2>
      <div className="auto-grid wide">{PUZZLES.map((p) => <div key={p.id} className={`panel ${p.legendary ? 'legendary' : ''}`}><h3>{p.legendary ? '✶' : '🧩'} {p.name} <span className="dim small">dificultad {p.difficulty}</span></h3><p className="small">{p.setup}</p><p className="small ok">Solución: {p.solution}</p><p className="small muted">Pistas: {p.hints.join(' / ')}</p><p className="small bad">Fallo: {p.failure}</p></div>)}</div>
      <h2>Mercaderes</h2>
      <div className="auto-grid">{MERCHANTS.map((m) => <div key={m.id} className="panel"><h3>⚖ {m.name}</h3><p className="small muted">{m.race}</p><p className="small">{m.quirk}</p><p className="small ok">{m.discount}</p></div>)}</div>
    </div>
  )
}

function GuildSection() {
  return (
    <div className="col gap">
      <h1>Gremios y Representante</h1>
      <div className="panel"><h3>El turno del representante</h3>{REPRESENTATIVE_TURN.map((t, i) => <p key={i} className="small">• {t}</p>)}<p className="small muted">{DIALOGUE_RULE}</p></div>
      {GUILDS.map((g) => (
        <section key={g.id} className="panel guild-cat" style={{ borderColor: g.color }}>
          <h2 style={{ color: g.color }}>{g.sigil} {g.name} <span className="small dim">· {g.domain} · moneda: {g.currency}</span></h2>
          <p>{g.desc}</p>
          <p className="small"><span className="ok">Valora: {g.wants}</span> · <span className="bad">Detesta: {g.hates}</span></p>
          <div className="auto-grid">
            {MAGES.filter((m) => m.guild === g.id).map((m) => <div key={m.id} className="panel inner"><h3>{m.portrait} {m.name}</h3><p className="small muted">{m.title} · {m.race} · {m.rank} · CD {m.difficulty}</p><p className="small">{m.personality}</p><p className="small"><span className="ok">♥ {m.likes.map((a) => APPROACHES[a].name).join(', ')}</span> · <span className="bad">✕ {m.dislikes.map((a) => APPROACHES[a].name).join(', ')}</span></p><p className="small dim">Secreto: {m.secret}</p></div>)}
          </div>
          <h3>Ventajas</h3>
          <table className="cat-table"><tbody>{BOONS.filter((b) => b.guild === g.id).map((b) => <tr key={b.id}><td><b>{b.name}</b></td><td className="mono">{b.cost}</td><td className="small">rep ≥ {b.minRep}</td><td className="small">{b.effect}{b.macula ? ` (+${b.macula} Mácula)` : ''}</td></tr>)}</tbody></table>
          <h3>Misiones</h3>
          {MISSIONS.filter((m) => m.guild === g.id).map((m) => <p key={m.id} className="small"><b>N{m.tier} · {m.title}</b> ({MAGES.find((x) => x.id === m.giver)?.name}): {m.task} <span className="ok">→ {m.reward}</span>{m.conflict && <span className="bad"> · {m.conflict}</span>}</p>)}
        </section>
      ))}
      <div className="grid2">
        <div className="panel"><h3>Acercamientos</h3>{Object.values(APPROACHES).map((a) => <p key={a.name} className="small"><b>{a.icon} {a.name}</b> ({a.skill}): {a.desc} <span className="bad">{a.risk}</span></p>)}</div>
        <div className="panel"><h3>Reputación</h3>{REP_TIERS.map((t) => <p key={t.name} className="small"><b style={{ color: t.color }}>{t.name} (≥{t.min})</b>: {t.perk}</p>)}<h3 style={{ marginTop: 10 }}>Mácula</h3>{MACULA_TIERS.map((m) => <p key={m.name} className="small"><b>{m.at}+ {m.name}</b>: {m.effect}</p>)}</div>
      </div>
    </div>
  )
}

function ChemSection() {
  return (
    <div className="col gap">
      <h1>Química</h1>
      <p>La Química es la moneda del escuadrón: se gana con decisiones que ayudan al otro y se gasta en Proezas. La <b>Sintonía</b> (total ganado en la edición) desbloquea Proezas más poderosas y no baja al gastar. Los <b>Vínculos</b> entre pares habilitan los Combos.</p>
      <div className="grid2">
        <div className="panel"><h3>Cómo se gana</h3>{CHEM_GAINS.map((g) => <p key={g.id} className="small"><b className="ok">+{g.amount} {g.name}</b>: {g.desc}</p>)}{CHEM_LOSSES.map((g) => <p key={g.id} className="small"><b className="bad">{g.amount} {g.name}</b>: {g.desc}</p>)}</div>
        <div className="panel"><h3>Sintonía</h3>{SYNC_LEVELS.map((l) => <p key={l.level} className="small"><b>{l.level} · {l.name}</b> ({l.at}+): {l.desc}</p>)}<h3 style={{ marginTop: 10 }}>Vínculos</h3><p className="small muted">{BOND_RULE}</p>{BOND_LEVELS.map((b) => <p key={b.level} className="small"><b>{b.name}</b>: {b.effect}</p>)}</div>
      </div>
      <h2>Proezas</h2>
      <div className="auto-grid">{FEATS.map((f) => <div key={f.id} className="panel"><h3>{f.icon} {f.name}</h3><p className="small mono">{f.cost} ⟡ · Sintonía {f.minSync} · {f.kind}</p><p className="small">{f.effect}</p>{f.dmNote && <p className="small muted">🎭 {f.dmNote}</p>}</div>)}</div>
    </div>
  )
}

function ArenaSection() {
  return (
    <div className="col gap">
      <h1>La arena</h1>
      <h2>Sedes</h2>
      <div className="auto-grid">{VENUES.map((v) => <div key={v.id} className="panel"><h3>{v.name} <span className="dim small">Ed. {v.edition}</span></h3><p className="small">{v.desc}</p><p className="small ok">{v.signature}</p><p className="small muted">Catacumbas: {v.dungeonThemes.map((t) => THEMES.find((x) => x.id === t)?.name).join(', ')}</p></div>)}</div>
      <h2>Biomas</h2>
      <div className="auto-grid">{BIOMES.map((b) => <div key={b.id} className="panel" style={{ borderLeft: `6px solid ${b.color}` }}><h3>{b.glyph} {b.name}</h3><p className="small mono">Coste de movimiento {b.moveCost}</p><p className="small">{b.effect}</p></div>)}</div>
      <h2>Eventos</h2>
      <div className="auto-grid">{ARENA_EVENTS.map((e) => <div key={e.id} className="panel" style={{ borderColor: EVENT_KINDS[e.kind].color + '88' }}><h3>{e.icon} {e.name}</h3><p className="small muted">{EVENT_KINDS[e.kind].name} · peso {e.weight}</p><p className="small">{e.text}</p><p className="small dim">{e.mechanics}</p></div>)}</div>
    </div>
  )
}
