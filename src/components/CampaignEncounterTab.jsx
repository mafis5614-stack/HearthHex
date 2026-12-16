import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './CampaignEncounterTab.css'

const STATUS_OPTIONS = [
  'Poisoned', 'Stunned', 'Frightened', 'Prone',
  'Unconscious', 'Restrained', 'Charmed', 'Blinded', 'Concentrating',
]

function parseBaseHp(rawHp) {
  const match = String(rawHp ?? '').match(/\d+/)
  const parsed = match ? Number.parseInt(match[0], 10) : 10
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10
}

export function mapEncounterFromDb(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id || null,
    name: row.name,
    creatures: Array.isArray(row.creatures) ? row.creatures : [],
    currentTurnId: row.current_turn_id || null,
    round: Number.parseInt(String(row.round ?? 1), 10) || 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export default function CampaignEncounterTab({
  campaignId,
  selectedCreatures = [],
  players = [],
  onGoToNpcs,
  onEncounterChanged,
}) {
  const [encounters, setEncounters] = useState([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [selections, setSelections] = useState({})
  const [playerSelections, setPlayerSelections] = useState({})
  const [openStats, setOpenStats] = useState({})
  const [syncingId, setSyncingId] = useState(null)

  useEffect(() => {
    let active = true
    async function loadEncounters() {
      setLoading(true)
      const { data, error } = await supabase
        .from('encounters')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })

      if (!active) return
      if (!error && data) {
        const mapped = data.map(mapEncounterFromDb)
        const party = await fetchLatestParty()
        if (party) {
          for (const enc of mapped) {
            const next = reconcileParty(enc.creatures, party, false)
            if (JSON.stringify(next) !== JSON.stringify(enc.creatures)) {
              enc.creatures = next
              supabase.from("encounters").update({ creatures: next, updated_at: new Date().toISOString() }).eq("id", enc.id)
            }
          }
        }
        setEncounters(mapped)
      }
      setLoading(false)
    }
    loadEncounters()

    const ccChannel = supabase
      .channel(`enc_cc_sync_${campaignId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'campaign_characters', filter: `campaign_id=eq.${campaignId}` },
        async () => {
          if (!active) return;
          const party = await fetchLatestParty();
          if (!party || !active) return;
          setEncounters(prev => prev.map(enc => {
            const nextCreatures = reconcileParty(enc.creatures, party, false);
            if (JSON.stringify(nextCreatures) === JSON.stringify(enc.creatures)) return enc;
            supabase.from('encounters').update({ creatures: nextCreatures, updated_at: new Date().toISOString() }).eq('id', enc.id);
            return { ...enc, creatures: nextCreatures };
          }));
        }
      )
      .subscribe();

    const hpBroadcastCh = supabase
      .channel(`player_alerts_${campaignId}`, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'player_hp_sync' }, ({ payload }) => {
        if (!active || !payload?.campaignCharacterId) return;
        setEncounters(prev => prev.map(enc => {
          let changed = false;
          const nextCreatures = enc.creatures.map(u => {
            if (u.kind !== 'player') return u;
            const matchByCcId = payload.campaignCharacterId && String(u.campaignCharacterId) === String(payload.campaignCharacterId);
            const matchByCharId = payload.characterId && String(u.characterId) === String(payload.characterId);
            const matchByName = payload.charName && u.name && u.name.trim().toLowerCase() === String(payload.charName).trim().toLowerCase();
            if (!matchByCcId && !matchByCharId && !matchByName) return u;
            changed = true;
            return {
              ...u,
              hp: Number(payload.hp ?? u.hp),
              maxHp: Number(payload.maxHp ?? u.maxHp),
              statusEffects: Array.isArray(payload.conditions) ? payload.conditions : (u.statusEffects || []),
            };
          });
          return changed ? { ...enc, creatures: nextCreatures } : enc;
        }));
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(ccChannel);
      supabase.removeChannel(hpBroadcastCh);
    };
  }, [campaignId])

  const broadcastEncounterToMap = (encPayload) => {
    if (!campaignId) return;
    const ch = supabase.channel(`enc_live_${campaignId}`, {
      config: { broadcast: { self: false, ack: false } },
    });
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.send({
          type: 'broadcast',
          event: 'encounter_sync',
          payload: {
            id: encPayload.id,
            name: encPayload.name,
            creatures: encPayload.creatures,
            current_turn_id: encPayload.currentTurnId,
            round: encPayload.round,
            updatedAt: Date.now(),
          },
        });
        setTimeout(() => supabase.removeChannel(ch), 300);
      }
    });
  };

  const saveEncounterState = async (updated) => {
    setEncounters(prev => prev.map(item => (item.id === updated.id ? updated : item)))
    onEncounterChanged?.(updated)
    broadcastEncounterToMap(updated)
    setSyncingId(updated.id)
    await supabase
      .from('encounters')
      .update({
        name: updated.name,
        creatures: updated.creatures,
        current_turn_id: updated.currentTurnId,
        round: updated.round,
        updated_at: new Date().toISOString(),
      })
      .eq('id', updated.id)
    setSyncingId(null)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    const cleanName = newName.trim()
    if (!cleanName) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase
      .from('encounters')
      .insert({
        user_id: user.id,
        campaign_id: campaignId,
        name: cleanName,
        creatures: [],
        current_turn_id: null,
        round: 1,
      })
      .select()
      .single()

    if (error) {
      alert('Gagal membuat Encounter: ' + error.message)
      return
    }
    const mappedNew = mapEncounterFromDb(data)
    setEncounters(prev => [mappedNew, ...prev])
    onEncounterChanged?.(mappedNew)
    broadcastEncounterToMap(mappedNew)
    setNewName('')
  }
  const deleteEncounter = async (enc) => {
    if (!window.confirm(`Hapus Encounter "${enc.name}"?`)) return
    const { error } = await supabase.from('encounters').delete().eq('id', enc.id)
    if (!error) {
      const remaining = encounters.filter(item => item.id !== enc.id)
      setEncounters(remaining)
      onEncounterChanged?.(remaining[0] || null)
      broadcastEncounterToMap(remaining[0] || { deleted: true })
    }
  }

  const addCreature = (enc) => {
    const cid = selections[enc.id]
    const c = selectedCreatures.find(item => String(item.id) === String(cid))
    if (!c) return
    const baseHp = parseBaseHp(c.hp)
    const unit = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceCreatureId: c.id,
      kind: 'creature',
      name: c.name,
      type: c.type || 'Monster',
      size: c.size || '',
      armorClass: c.armorClass || '',
      speed: c.speed || '',
      description: c.description || '',
      hp: baseHp,
      maxHp: baseHp,
      initiative: 0,
      statusEffects: [],
      lootable: false,
    }
    saveEncounterState({ ...enc, creatures: [...enc.creatures, unit] })
    setSelections(prev => ({ ...prev, [enc.id]: '' }))
  }

  const fetchLatestParty = async () => {
    const [{ data: members }, { data: ccRows }] = await Promise.all([
      supabase.from("campaign_members").select("id, user_id, player_name").eq("campaign_id", campaignId).eq("role", "player"),
      supabase.from("campaign_characters").select("id, character_id, current_state, characters(id, name, user_id, character_data)").eq("campaign_id", campaignId),
    ])
    if (!members) return null
    const ccByUser = Object.fromEntries((ccRows || []).filter(r => r.characters?.user_id).map(r => [r.characters.user_id, r]))
    return members.map(m => {
      const cc = ccByUser[m.user_id] || null
      const ch = cc?.characters || null
      const charName = ch?.character_data?.characterData?.identity?.name?.trim() || ch?.name || ""
      return { id: m.id, name: m.player_name || "Player", character: charName, campaignCharacter: cc }
    })
  }

  const reconcileParty = (creatures, partyList, includeNew) => {
    const partyMap = new Map(partyList.map(p => [p.id, p]))
    const kept = creatures.map(unit => {
      if (unit.kind !== "player") return unit
      const p = partyMap.get(unit.playerMemberId)
      if (!p || (!p.campaignCharacter && !p.character)) return null
      const st = p.campaignCharacter?.current_state || {}
      const ch = p.campaignCharacter?.characters?.character_data?.characterData || {}
      const maxHp = parseBaseHp(st.maxHp ?? ch.combat?.maxHp ?? unit.maxHp ?? 10)
      const nextName = p.character || p.name || "Player"
      const nextCcId = p.campaignCharacter?.id || null
      const changed = unit.campaignCharacterId !== nextCcId || unit.name !== nextName
      const hp = Math.min(maxHp, parseBaseHp(st.hp ?? (changed ? ch.combat?.hp : unit.hp) ?? maxHp))
      const nextConditions = Array.isArray(st.conditions) ? st.conditions : (unit.statusEffects || []);
      return { ...unit, name: nextName, campaignCharacterId: nextCcId, armorClass: st.ac ?? ch.combat?.ac ?? unit.armorClass ?? "", maxHp, hp, statusEffects: nextConditions }
    }).filter(Boolean)
    if (!includeNew) return kept
    const existingIds = new Set(kept.map(u => u.playerMemberId).filter(Boolean))
    const added = partyList.filter(p => !existingIds.has(p.id) && (p.campaignCharacter || p.name)).map(p => {
      const st = p.campaignCharacter?.current_state || {}
      const ch = p.campaignCharacter?.characters?.character_data?.characterData || {}
      const maxHp = parseBaseHp(st.maxHp ?? ch.combat?.maxHp ?? 10)
      return { id: `player-${p.id}-${Date.now()}`, playerMemberId: p.id, campaignCharacterId: p.campaignCharacter?.id || null, kind: "player", name: p.character || p.name || "Player", type: "Player Character", armorClass: st.ac ?? ch.combat?.ac ?? "", hp: Math.min(maxHp, parseBaseHp(st.hp ?? ch.combat?.hp ?? maxHp)), maxHp, initiative: 0, statusEffects: [], lootable: false }
    })
    return [...kept, ...added]
  }

  const addSinglePlayer = async (enc) => {
    const pid = playerSelections[enc.id]
    if (!pid) return
    const party = (await fetchLatestParty()) || players
    const p = party.find(item => String(item.id) === String(pid))
    if (!p) return
    if (enc.creatures.some(u => u.kind === "player" && String(u.playerMemberId) === String(p.id))) {
      return alert("Player tersebut sudah masuk di Encounter ini.")
    }
    const st = p.campaignCharacter?.current_state || {}
    const ch = p.campaignCharacter?.characters?.character_data?.characterData || {}
    const maxHp = parseBaseHp(st.maxHp ?? ch.combat?.maxHp ?? 10)
    const unit = {
      id: `player-${p.id}-${Date.now()}`,
      playerMemberId: p.id,
      campaignCharacterId: p.campaignCharacter?.id || null,
      kind: "player",
      name: p.character || p.name || "Player",
      type: "Player Character",
      armorClass: st.ac ?? ch.combat?.ac ?? "",
      hp: Math.min(maxHp, parseBaseHp(st.hp ?? ch.combat?.hp ?? maxHp)),
      maxHp,
      initiative: 0,
      statusEffects: [],
      lootable: false,
    }
    saveEncounterState({ ...enc, creatures: [...enc.creatures, unit] })
    setPlayerSelections(prev => ({ ...prev, [enc.id]: "" }))
  }

  const syncExistingParty = async (enc) => {
    const party = (await fetchLatestParty()) || players
    if (!party.length) return
    const nextCreatures = reconcileParty(enc.creatures, party, false)
    if (JSON.stringify(nextCreatures) === JSON.stringify(enc.creatures)) {
      return alert("Peserta Encounter sudah sinkron.")
    }
    saveEncounterState({ ...enc, creatures: nextCreatures })
  }

  const pushPlayerUnitToSheet = async (unit) => {
    if (!unit || unit.kind !== 'player' || !unit.campaignCharacterId) return;
    const { data: row } = await supabase
      .from('campaign_characters')
      .select('current_state')
      .eq('id', unit.campaignCharacterId)
      .maybeSingle();
    const baseState = row?.current_state && typeof row.current_state === 'object' ? row.current_state : {};
    const nextHp = unit.hp === '' ? 0 : Math.max(0, Number(unit.hp) || 0);
    const nextConditions = Array.isArray(unit.statusEffects) ? unit.statusEffects : [];
    await supabase
      .from('campaign_characters')
      .update({
        current_state: { ...baseState, hp: nextHp, conditions: nextConditions },
        updated_at: new Date().toISOString(),
      })
      .eq('id', unit.campaignCharacterId);
  };

  const updateUnit = (enc, id, fn) => {
    let changedPlayer = null;
    const nextCreatures = enc.creatures.map(c => {
      if (c.id !== id) return c;
      const updated = fn(c);
      if (updated.kind === 'player') changedPlayer = updated;
      return updated;
    });
    saveEncounterState({
      ...enc,
      creatures: nextCreatures,
    });
    if (changedPlayer) {
      pushPlayerUnitToSheet(changedPlayer);
    }
  }

  const getLabel = (enc, c) => {
    const same = enc.creatures.filter(item => item.name === c.name)
    return same.length <= 1 ? c.name : `${c.name} #${same.findIndex(i => i.id === c.id) + 1}`
  }

  const applyHp = (enc, c, delta) => {
    updateUnit(enc, c.id, cur => ({
      ...cur,
      hp: Math.max(0, Math.min(Number(cur.maxHp) || 1, (Number(cur.hp) || 0) + delta)),
    }))
  }

  const nextTurn = (enc) => {
    const active = [...enc.creatures]
      .filter(c => c.hp === '' || Number(c.hp) > 0)
      .sort((a, b) => (Number(b.initiative) || 0) - (Number(a.initiative) || 0))
    if (!active.length) return saveEncounterState({ ...enc, currentTurnId: null })
    const idx = active.findIndex(c => c.id === enc.currentTurnId)
    if (idx === -1 || idx + 1 >= active.length) {
      saveEncounterState({ ...enc, currentTurnId: active[0].id, round: (enc.round || 1) + 1 })
    } else {
      saveEncounterState({ ...enc, currentTurnId: active[idx + 1].id })
    }
  }
  return (
    <div className="enc-wrap">
      <div className="enc-topbar">
        <div>
          <h2>Encounter Campaign</h2>
          <p>Susun Encounter, tambahkan Player / NPC / Monster, dan atur urutan inisiatif.</p>
        </div>
        <span className="enc-badge-count">{encounters.length} Encounter</span>
      </div>

      <form className="enc-create-bar" onSubmit={handleCreate}>
        <input className="enc-input" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nama Encounter baru..." />
        <button type="submit" className="enc-btn enc-btn-gold" disabled={!newName.trim()}>+ Buat</button>
      </form>

      {loading ? <p>Memuat Encounter...</p> : !encounters.length ? (
        <div className="campaign-placeholder"><span>⚔</span><h2>Belum ada Encounter</h2><p>Buat Encounter baru di atas untuk memulai.</p></div>
      ) : encounters.map(enc => {
        const active = [...enc.creatures].filter(c => c.hp === '' || Number(c.hp) > 0).sort((a, b) => (Number(b.initiative) || 0) - (Number(a.initiative) || 0))
        const dead = enc.creatures.filter(c => c.hp !== '' && Number(c.hp) <= 0)
        const curTurn = active.find(c => c.id === enc.currentTurnId)

        return (
          <article className="enc-card" key={enc.id}>
            <div className="enc-card-head">
              <div>
                <small>RONDE {enc.round || 1} · {enc.creatures.length} PESERTA{syncingId === enc.id ? ' · Menyimpan...' : ''}</small>
                <h3>{enc.name}</h3>
              </div>
              <button type="button" className="enc-btn enc-btn-danger" onClick={() => deleteEncounter(enc)}>Hapus</button>
            </div>


            <div className="enc-add-row">
              {selectedCreatures.length > 0 ? (
                <>
                  <select className="enc-select" value={selections[enc.id] || ''} onChange={e => setSelections(p => ({ ...p, [enc.id]: e.target.value }))}>
                    <option value="">Pilih Monster / NPC...</option>
                    {selectedCreatures.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
                  </select>
                  <button type="button" className="enc-btn" onClick={() => addCreature(enc)} disabled={!selections[enc.id]}>+ Monster</button>
                </>
              ) : (
                <button type="button" className="enc-btn" onClick={onGoToNpcs}>+ Pilih Monster di Tab NPC</button>
              )}
              {(() => {
                const availPlayers = players.filter(p => !enc.creatures.some(u => u.kind === "player" && String(u.playerMemberId) === String(p.id)))
                return (
                  <>
                    <select className="enc-select" value={playerSelections[enc.id] || ""} onChange={e => setPlayerSelections(p => ({ ...p, [enc.id]: e.target.value }))}>
                      <option value="">{availPlayers.length ? "Pilih Player..." : "Semua Player Masuk"}</option>
                      {availPlayers.map(p => <option key={p.id} value={p.id}>{p.character ? `${p.character} (${p.name})` : p.name}</option>)}
                    </select>
                    <button type="button" className="enc-btn" onClick={() => addSinglePlayer(enc)} disabled={!playerSelections[enc.id]}>+ Player</button>
                  </>
                )
              })()}
              <button type="button" className="enc-btn" onClick={() => syncExistingParty(enc)} title="Perbarui karakter/HP peserta yang sudah masuk">↻ Sync</button>
            </div>

            <div className="enc-sec-title">Peserta Aktif ({active.length})</div>
            {active.map(c => {
              const showStat = Boolean(openStats[c.id])
              return (
                <div key={c.id} className={`enc-unit ${c.id === enc.currentTurnId ? 'is-turn' : ''} ${c.kind === 'player' ? 'is-player' : ''}`}>
                  <div className="enc-unit-top">
                    <div>
                      <div className="enc-unit-name">{getLabel(enc, c)}</div>
                      <div className="enc-unit-sub">{c.type}{c.armorClass ? ` · AC ${c.armorClass}` : ''}</div>
                    </div>
                    <div className="enc-unit-tools">
                      {c.kind !== 'player' && (
                        <>
                          <button type="button" className="enc-chip-btn" onClick={() => setOpenStats(p => ({ ...p, [c.id]: !p[c.id] }))}>{showStat ? 'Tutup Stat' : 'Stat'}</button>
                          <button type="button" className={`enc-chip-btn ${c.lootable ? 'is-loot' : ''}`} onClick={() => updateUnit(enc, c.id, cur => ({ ...cur, lootable: !cur.lootable }))}>💰 {c.lootable ? 'Loot ON' : 'Loot OFF'}</button>
                        </>
                      )}
                      <button type="button" className="enc-chip-btn" onClick={() => saveEncounterState({ ...enc, creatures: enc.creatures.filter(x => x.id !== c.id) })}>✕</button>
                    </div>
                  </div>

                  {showStat && c.kind !== 'player' && (
                    <div className="enc-stat-drawer">
                      <div><strong>Ukuran:</strong> {c.size || '-'} · <strong>AC:</strong> {c.armorClass || '-'} · <strong>Max HP:</strong> {c.maxHp} · <strong>Speed:</strong> {c.speed || '-'}</div>
                      {c.description && <div style={{ marginTop: 4 }}>{c.description}</div>}
                    </div>
                  )}

                  <div className="enc-grid-2">
                    <label className="enc-field">
                      <span>Initiative</span>
                      <input type="text" inputMode="numeric" value={c.initiative} onChange={e => { const raw = e.target.value.replace(/[^0-9-]/g, ''); updateUnit(enc, c.id, cur => ({ ...cur, initiative: raw === '' || raw === '-' ? raw : Number(raw) })) }} onBlur={() => updateUnit(enc, c.id, cur => ({ ...cur, initiative: Number(cur.initiative) || 0 }))} />
                    </label>
                    <div className="enc-field">
                      <span>HP Maksimal</span>
                      <div style={{ padding: '7px 10px', borderRadius: '8px', background: 'rgba(15,23,42,0.55)', border: '1px solid rgba(148,163,184,0.2)', fontSize: '13px', fontWeight: 600 }}>
                        {c.hp === '' ? 0 : c.hp} / {c.maxHp} HP
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}

            {dead.length > 0 && (
              <div className="enc-dead-box">
                <div className="enc-sec-title">Tumbang / Defeated ({dead.length})</div>
                {dead.map(c => (
                  <div key={c.id} className="enc-dead-row">
                    <span>☠ {getLabel(enc, c)}</span>
                    <div className="enc-unit-tools">
                      {c.kind !== 'player' && <button type="button" className={`enc-chip-btn ${c.lootable ? 'is-loot' : ''}`} onClick={() => updateUnit(enc, c.id, cur => ({ ...cur, lootable: !cur.lootable }))}>💰 {c.lootable ? 'Loot ON' : 'Loot OFF'}</button>}
                      <button type="button" className="enc-hp-btn enc-hp-heal" style={{ padding: '0 8px' }} onClick={() => applyHp(enc, c, 1)}>+1 HP</button>
                      <button type="button" className="enc-chip-btn" onClick={() => saveEncounterState({ ...enc, creatures: enc.creatures.filter(x => x.id !== c.id) })}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
