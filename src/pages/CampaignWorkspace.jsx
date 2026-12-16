
// @ts-nocheck
import './CampaignWorkspace.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import CharacterSheet from '../components/CharacterSheet'
import CampaignEncounterTab from '../components/CampaignEncounterTab'
import CampaignNotesTab from '../components/CampaignNotesTab'
import BattleMapBoard from '../components/BattleMapBoard'
import { supabase } from '../lib/supabase'

import {
  buildInitialCampaignState,
  buildNormalizedFields,
  computeArmorClass,
} from '../lib/characterSheetUtils'
export default function CampaignWorkspace({ campaign, onBack }) {
  
const campaignId = campaign?.id ?? 'unknown'
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem(`hearthhex_cw_tab_${campaign?.id ?? 'unknown'}`) || 'overview')
  useEffect(() => {
    try { localStorage.setItem(`hearthhex_cw_tab_${campaignId}`, activeTab) } catch {}
  }, [campaignId, activeTab])
  const [selectedPlayer, setSelectedPlayer] = useState(null)
  const [newPlayer, setNewPlayer] = useState('')

  
  // ==========================================
  // DATA PEMAIN
  // ==========================================

const [players, setPlayers] = useState([])
  const [uploadingCreatureId, setUploadingCreatureId] = useState(null)
  const [playersLoading, setPlayersLoading] = useState(true)
  const [dmStateSaving, setDmStateSaving] = useState(false)
  const [dmStateMessage, setDmStateMessage] = useState('')
  const playersRef = useRef([])

  useEffect(() => {
    playersRef.current = players
  }, [players])

  useEffect(() => {
    async function loadPlayers() {
      setPlayersLoading(true)

      const { data, error } = await supabase
        .from('campaign_members')
        .select('id, user_id, role, player_name')
        .eq('campaign_id', campaignId)
        .eq('role', 'player')
        .order('joined_at', { ascending: true })

      if (error) {
        console.error('Gagal memuat anggota Campaign:', error)
        setPlayersLoading(false)
        return
      }

      const { data: campaignCharacters, error: ccError } = await supabase
        .from('campaign_characters')
        .select('id, campaign_id, character_id, current_state, characters(id, name, user_id, character_data)')
        .eq('campaign_id', campaignId)

      const ccByUserId = {}
      if (!ccError && campaignCharacters) {
        campaignCharacters.forEach(row => {
          const ch = row.characters
          if (ch?.user_id) {
            ccByUserId[ch.user_id] = row
          }
        })
      }

      setPlayers(
        (data || []).map(member => {
          const ccRow = ccByUserId[member.user_id] || null
          const ch = ccRow?.characters || null
          const charName =
            ch?.character_data?.characterData?.identity?.name?.trim() ||
            ch?.name ||
            ''

          return {
            id: member.id,
            userId: member.user_id,
            name: member.player_name || 'Player',
            character: charName,
          charName,
          tokenUrl: ccRow?.current_state?.tokenUrl || ch?.character_data?.tokenUrl || '',
          characterData: null,
          campaignCharacter: ccRow,
          }
        })
      )

      setPlayersLoading(false)
    }

    if (campaignId !== 'unknown') {
      loadPlayers()
    }
  }, [campaignId])

  const addPlayer = () => {
    const name = newPlayer.trim()
    if (!name) return

    setPlayers(prev => [
      ...prev,
      {
        id: Date.now(),
        name,
        character: '',
      },
    ])

    setNewPlayer('')
  }

  const removePlayer = async (id) => {
    if (!window.confirm('Hapus pemain ini dari Campaign?')) return

    const { error } = await supabase
      .from('campaign_members')
      .delete()
      .eq('id', id)
      .eq('campaign_id', campaignId)

    if (error) {
      console.error('Gagal menghapus Player:', error)
      alert('Gagal menghapus Player: ' + error.message)
      return
    }

    setPlayers(prev => prev.filter(player => player.id !== id))
  }

  const updatePlayerCharacter = (id, character) => {
    setPlayers(prev =>
      prev.map(player =>
        player.id === id
          ? { ...player, character }
          : player
      )
    )
  }

  const saveCharacterSheet = (characterData) => {
    if (!selectedPlayer) return

    setPlayers(prev =>
      prev.map(player =>
        player.id === selectedPlayer.id
          ? {
              ...player,
              character: characterData.name,
              characterData,
            }
          : player
      )
    )

    setSelectedPlayer(null)
  }

  const handleUpdatePlayerCampaignState = async (playerId, patch) => {
    setSelectedPlayer(prev => {
      if (!prev || prev.id !== playerId || !prev.campaignCharacter) return prev
      return {
        ...prev,
        campaignCharacter: {
          ...prev.campaignCharacter,
          current_state: {
            ...(prev.campaignCharacter.current_state || {}),
            ...patch,
          },
        },
      }
    })
    const targetPlayer = playersRef.current.find(p => p.id === playerId)
    const activeCC = targetPlayer?.campaignCharacter
    if (!activeCC?.id) return

    const baseState = buildInitialCampaignState(activeCC)
    const nextState = { ...baseState, ...patch }
    const updatedCC = { ...activeCC, current_state: nextState }

    const nextPlayers = playersRef.current.map(p =>
      p.id === playerId ? { ...p, campaignCharacter: updatedCC } : p
    )
    playersRef.current = nextPlayers
    setPlayers(nextPlayers)
    setSelectedPlayer(prev =>
      prev?.id === playerId ? { ...prev, campaignCharacter: updatedCC } : prev
    )

    setDmStateSaving(true)
    setDmStateMessage('')

    const { error } = await supabase
      .from('campaign_characters')
      .update({
        current_state: nextState,
        updated_at: new Date().toISOString(),
      })
      .eq('id', activeCC.id)

    setDmStateSaving(false)

    if (error) {
      setDmStateMessage('Gagal menyimpan: ' + error.message)
      return
    }

    setDmStateMessage('Perubahan DM tersimpan.')
  }


  // ==========================================
  // DATA PETA GLOBAL DAN CAMPAIGN
  // ==========================================

    const [mapLibrary, setMapLibrary] = useState([])

  useEffect(() => {
    let active = true

    async function loadGlobalMaps() {
      const { data, error } = await supabase
        .from('maps')
        .select('*')
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        console.error('Gagal memuat Global Map Library:', error)
        return
      }

      setMapLibrary(
        (data || []).map(row => ({
          id: row.id,
          name: row.name,
          description: row.description || '',
          image: row.image_url || '',
          imageUrl: row.image_url || '',
          gridSize: row.grid_size || 50,
          createdAt: row.created_at,
        }))
      )
    }

    loadGlobalMaps()
    return () => {
      active = false
    }
  }, [])


  const [campaignMaps, setCampaignMaps] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_campaign_maps_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [selectedMapId, setSelectedMapId] = useState('')
  const [focusedMapId, setFocusedMapId] = useState(() => localStorage.getItem(`hearthhex_cw_map_${campaign?.id ?? 'unknown'}`) || '')
  useEffect(() => {
    try {
      if (focusedMapId) localStorage.setItem(`hearthhex_cw_map_${campaignId}`, String(focusedMapId))
    } catch {}
  }, [campaignId, focusedMapId])
  const [showAllMapCards, setShowAllMapCards] = useState(false)
  const [activeBoardMapId, setActiveBoardMapId] = useState(null);
  const [boardHidden, setBoardHidden] = useState(false);
  const [vttState, setVttState] = useState(() => campaign?.vtt_state || null);
  const [vttLoaded, setVttLoaded] = useState(() => Boolean(campaign?.vtt_state));
  const [vttSyncError, setVttSyncError] = useState('');
  const [vttSyncStatus, setVttSyncStatus] = useState('');
  const vttChannelRef = useRef(null);
  const vttChannelJoinedRef = useRef(false);
  const dbWriteTimerRef = useRef(null);
  const latestVttToWriteRef = useRef(null);

  const flushVttToDb = useCallback(async (payload) => {
    if (!campaignId || campaignId === 'unknown' || !payload) return;
    setVttSyncStatus('Menyimpan...');
    const { data, error } = await supabase
      .from('campaigns')
      .update({ vtt_state: payload })
      .eq('id', campaignId)
      .select('id');
    if (error) {
      console.error('Update vtt_state DM gagal:', error);
      setVttSyncError('Gagal sinkron ke Player: ' + error.message);
      setVttSyncStatus('ERR');
      throw error;
    } else if (!data || data.length === 0) {
      setVttSyncError('Simpan DB ditolak RLS (0 baris terupdate). Cek policy UPDATE tabel campaigns.');
      setVttSyncStatus('RLS 0 ROW');
    } else {
      setVttSyncError('');
      setVttSyncStatus('LIVE ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }
  }, [campaignId]);

  useEffect(() => {
    let active = true;
    if (!campaignId || campaignId === 'unknown') return;
    supabase
      .from('campaigns')
      .select('vtt_state')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('Load vtt_state DM gagal:', error);
        if (!active) return;
        setVttLoaded(true);
        if (!data?.vtt_state) return;
        setVttState(data.vtt_state);
        latestVttToWriteRef.current = data.vtt_state;
        if (data.vtt_state.boardHidden) {
          setBoardHidden(true);
        } else if (data.vtt_state.mapId) {
          setActiveBoardMapId(data.vtt_state.mapId);
          setBoardHidden(false);
        }
      });

    const ch = supabase.channel(`vtt_live_${campaignId}`, {
      config: { broadcast: { self: false, ack: false } },
    });
    ch.on('broadcast', { event: 'player_token_move' }, ({ payload }) => {
      if (!active || !payload?.tokenId) return;
      const moveTs = payload.updatedAt || Date.now();
      setVttState((prev) => {
        const base = prev || latestVttToWriteRef.current;
        if (!base || !Array.isArray(base.tokens)) return prev;
        if (payload.mapId && base.mapId && String(payload.mapId) !== String(base.mapId)) return prev;
        let changed = false;
        const nextTokens = base.tokens.map((t) => {
          if (t.id === payload.tokenId && t.kind === 'player') {
            const patch = payload.patch || (typeof payload.x === 'number' ? { x: payload.x, y: payload.y } : null);
            if (!patch) return t;
            changed = true;
            return { ...t, ...patch };
          }
          return t;
        });
        if (!changed) return prev;
        const nextVtt = { ...base, tokens: nextTokens, _playerMovedAt: moveTs, updatedAt: Math.max(base.updatedAt || 0, moveTs) };
        latestVttToWriteRef.current = nextVtt;
        try {
          const lKey = `hearthhex_vtt_board_${campaignId}_${base.mapId || 'default'}`;
          localStorage.setItem(lKey, JSON.stringify(nextVtt));
        } catch {}
        if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
        dbWriteTimerRef.current = setTimeout(() => {
          flushVttToDb(latestVttToWriteRef.current);
        }, 120);
        return nextVtt;
      });
    });
    ch.subscribe((status) => {
      if (active) vttChannelJoinedRef.current = status === 'SUBSCRIBED';
    });
    vttChannelRef.current = ch;

    return () => {
      active = false;
      vttChannelJoinedRef.current = false;
      if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
      vttChannelRef.current = null;
      supabase.removeChannel(ch);
    };
  }, [campaignId, flushVttToDb]);

  const syncVttStateToSupabase = useCallback((nextVtt) => {
    setVttState(nextVtt);
    latestVttToWriteRef.current = nextVtt;
    if (!campaignId || campaignId === 'unknown') return;
    if (vttChannelRef.current && vttChannelJoinedRef.current) {
      vttChannelRef.current.send({ type: 'broadcast', event: 'vtt_sync', payload: nextVtt });
    }
    if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
    dbWriteTimerRef.current = setTimeout(() => {
      flushVttToDb(latestVttToWriteRef.current);
    }, 120);
  }, [campaignId, flushVttToDb]);

  const handleSaveBoardNow = useCallback(async (snap) => {
    const curEnc = latestEncounterRef.current;
    const hudObj = curEnc ? { round: curEnc.round || 1, turnName: curEnc.creatures.find((c) => c.id === curEnc.currentTurnId)?.name || '' } : null;
    const nextVtt = { ...snap, encounterHud: hudObj, boardHidden: false, updatedAt: Date.now() };
    setVttState(nextVtt);
    latestVttToWriteRef.current = nextVtt;
    if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
    if (vttChannelRef.current && vttChannelJoinedRef.current) {
      vttChannelRef.current.send({ type: 'broadcast', event: 'vtt_sync', payload: nextVtt });
    }
    await flushVttToDb(nextVtt);
  }, [flushVttToDb]);

  const latestEncounterRef = useRef(null);
  const applyEncounterToVttRef = useRef(null);
  const [activeEncounterHud, setActiveEncounterHud] = useState(null);
  const [playerAlertToast, setPlayerAlertToast] = useState(null);
  const playerAlertTimerRef = useRef(null);

  const enrichTokensWithEncounter = useCallback((tokensList, enc) => {
    if (!Array.isArray(tokensList)) return tokensList;
    if (!enc || !Array.isArray(enc.creatures)) {
      return tokensList.map((t) => ({
        ...t,
        hp: undefined,
        maxHp: undefined,
        statusEffects: [],
        isCurrentTurn: false,
      }));
    }
    const units = enc.creatures;
    const curTurnId = enc.currentTurnId || null;
    const usedUnitIds = new Set();

    return tokensList.map((t) => {
      let matched = null;
      if (t.kind === 'player') {
        const rawMemberId = String(t.id || '').startsWith('player-') ? String(t.id).slice(7) : '';
        matched = units.find(
          (u) => u.kind === 'player' && !usedUnitIds.has(u.id) && (
            (rawMemberId && String(u.playerMemberId) === rawMemberId) ||
            (t.name && u.name && u.name.toLowerCase() === String(t.name).toLowerCase())
          )
        );
      } else if (t.kind === 'creature' || t.kind === 'npc') {
        const rawCreatureId = String(t.id || '').startsWith('creature-') ? String(t.id).slice(9) : '';
        matched = units.find(
          (u) => u.kind !== 'player' && !usedUnitIds.has(u.id) && (
            (rawCreatureId && String(u.sourceCreatureId) === rawCreatureId) ||
            (t.name && u.name && u.name.toLowerCase() === String(t.name).toLowerCase())
          )
        );
      }
      if (!matched) {
        return { ...t, hp: undefined, maxHp: undefined, statusEffects: [], isCurrentTurn: false };
      }
      usedUnitIds.add(matched.id);
      return {
        ...t,
        hp: matched.hp === '' ? 0 : Number(matched.hp ?? 0),
        maxHp: Number(matched.maxHp ?? 1),
        statusEffects: Array.isArray(matched.statusEffects) ? matched.statusEffects : [],
        isCurrentTurn: Boolean(curTurnId && matched.id === curTurnId),
      };
    });
  }, []);

  useEffect(() => {
    let active = true;
    if (!campaignId || campaignId === 'unknown') return;

    const applyEncounterToVtt = (encRow) => {
      const normalized = encRow
        ? {
            id: encRow.id,
            name: encRow.name || 'Encounter',
            round: Number(encRow.round) || 1,
            creatures: Array.isArray(encRow.creatures) ? encRow.creatures : [],
            currentTurnId: encRow.current_turn_id ?? encRow.currentTurnId ?? null,
          }
        : null;
      latestEncounterRef.current = normalized;
      setActiveEncounterHud(normalized);
      const hudObj = normalized
        ? { round: normalized.round || 1, turnName: normalized.creatures.find((c) => c.id === normalized.currentTurnId)?.name || '' }
        : null;
      const combatTs = Date.now();
      try {
        const prefix = `hearthhex_vtt_board_${campaignId}_`;
        Object.keys(localStorage).forEach((k) => {
          if (!k.startsWith(prefix)) return;
          const raw = localStorage.getItem(k);
          if (!raw) return;
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.tokens)) {
            parsed.tokens = enrichTokensWithEncounter(parsed.tokens, normalized);
            parsed.encounterHud = hudObj;
            parsed.updatedAt = Math.max((parsed.updatedAt || 0) + 1, combatTs);
            localStorage.setItem(k, JSON.stringify(parsed));
          }
        });
      } catch {}

      setVttState((prev) => {
        const base = prev || latestVttToWriteRef.current;
        if (!base) return prev;
        const enriched = Array.isArray(base.tokens) ? enrichTokensWithEncounter(base.tokens, normalized) : base.tokens;
        const tokensChanged = JSON.stringify(enriched) !== JSON.stringify(base.tokens);
        const hudChanged = JSON.stringify(base.encounterHud ?? null) !== JSON.stringify(hudObj);
        if (!tokensChanged && !hudChanged) return prev;
        const nextVtt = {
          ...base,
          tokens: enriched,
          encounterHud: hudObj,
          _combatSyncedAt: combatTs,
          updatedAt: Math.max((base.updatedAt || 0) + 1, combatTs),
        };
        latestVttToWriteRef.current = nextVtt;
        if (vttChannelRef.current && vttChannelJoinedRef.current) {
          vttChannelRef.current.send({ type: 'broadcast', event: 'vtt_sync', payload: nextVtt });
        }
        if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
        dbWriteTimerRef.current = setTimeout(() => {
          flushVttToDb(latestVttToWriteRef.current);
        }, 180);
        return nextVtt;
      });
    };

    applyEncounterToVttRef.current = applyEncounterToVtt;

    supabase
      .from('encounters')
      .select('id, name, round, creatures, current_turn_id, updated_at')
      .eq('campaign_id', campaignId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!active) return;
        applyEncounterToVtt(data && data[0] ? data[0] : null);
      });

    const encCh = supabase
      .channel(`cw_enc_vtt_${campaignId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'encounters', filter: `campaign_id=eq.${campaignId}` },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'DELETE') {
            applyEncounterToVtt(null);
          } else if (payload.new) {
            applyEncounterToVtt(payload.new);
          }
        }
      )
      .subscribe();

    const encBroadcastCh = supabase
      .channel(`enc_live_${campaignId}`, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'encounter_sync' }, ({ payload }) => {
        if (!active || !payload) return;
        if (payload.deleted) {
          applyEncounterToVtt(null);
          return;
        }
        applyEncounterToVtt(payload);
      })
      .subscribe();

    const playerAlertCh = supabase
      .channel(`player_alerts_${campaignId}`, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'player_hp_sync' }, async ({ payload }) => {
        if (!active || !payload) return;
        const delta = Number(payload.delta || 0);
        const hasNote = Boolean(payload.activityNote);
        const tone = payload.activityTone || (delta > 0 ? 'heal' : delta < 0 || payload.hp <= 0 ? 'dmg' : 'info');
        const icon = payload.hp <= 0 ? '☠' : hasNote ? (tone === 'heal' ? '🏕️' : tone === 'dmg' ? '⚠️' : '✨') : delta > 0 ? '💚' : delta < 0 ? '🩸' : '📡';
        const actionText = hasNote
          ? `${payload.charName} ${payload.activityNote} (HP ${payload.hp}/${payload.maxHp})`
          : payload.hp <= 0
          ? `${payload.charName} TUMBANG (0/${payload.maxHp} HP)!`
          : delta > 0
          ? `${payload.charName} memulihkan HP menjadi ${payload.hp}/${payload.maxHp} (+${delta})`
          : delta < 0
          ? `${payload.charName} terkena damage, HP sekarang ${payload.hp}/${payload.maxHp} (${delta})`
          : `${payload.charName} sinkron status: ${payload.hp}/${payload.maxHp} HP`;
        setPlayerAlertToast({ icon, text: actionText, tone });
        if (playerAlertTimerRef.current) clearTimeout(playerAlertTimerRef.current);
        playerAlertTimerRef.current = setTimeout(() => setPlayerAlertToast(null), 8000);

        const curEnc = latestEncounterRef.current;
        if (curEnc && Array.isArray(curEnc.creatures)) {
          let changed = false;
          const nextCreatures = curEnc.creatures.map((u) => {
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
          if (changed) {
            const nextEnc = { ...curEnc, creatures: nextCreatures };
            applyEncounterToVtt(nextEnc);
            if (curEnc.id) {
              await supabase
                .from('encounters')
                .update({ creatures: nextCreatures, updated_at: new Date().toISOString() })
                .eq('id', curEnc.id);
            }
          }
        }
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(encCh);
      supabase.removeChannel(encBroadcastCh);
      supabase.removeChannel(playerAlertCh);
    };
  }, [campaignId, enrichTokensWithEncounter, flushVttToDb]);

  const handleCombatActionFromMap = useCallback(async (action) => {
    const enc = latestEncounterRef.current;
    if (!enc || !enc.id) return;
    let nextCreatures = [...enc.creatures];
    let nextTurnId = enc.currentTurnId;
    let nextRound = enc.round || 1;
    let changedPlayerUnit = null;

    if (action.type === 'next_turn') {
      const alive = nextCreatures
        .filter((c) => c.hp === '' || Number(c.hp) > 0)
        .sort((a, b) => (Number(b.initiative) || 0) - (Number(a.initiative) || 0));
      if (!alive.length) {
        nextTurnId = null;
      } else {
        const idx = alive.findIndex((c) => c.id === nextTurnId);
        if (idx === -1 || idx + 1 >= alive.length) {
          nextTurnId = alive[0].id;
          nextRound += 1;
        } else {
          nextTurnId = alive[idx + 1].id;
        }
      }
    } else if (action.type === 'adjust_hp' && action.token) {
      const t = action.token;
      const delta = Number(action.delta) || 0;
      nextCreatures = nextCreatures.map((u) => {
        const isMatch =
          (t.kind === 'player' && u.kind === 'player' && (
            (String(t.id || '').startsWith('player-') && String(u.playerMemberId) === String(t.id).slice(7)) ||
            (t.name && u.name && u.name.toLowerCase() === String(t.name).toLowerCase())
          )) ||
          (t.kind !== 'player' && u.kind !== 'player' && (
            (String(t.id || '').startsWith('creature-') && String(u.sourceCreatureId) === String(t.id).slice(9)) ||
            (t.name && u.name && u.name.toLowerCase() === String(t.name).toLowerCase())
          ));
        if (!isMatch) return u;
        const maxHp = Number(u.maxHp) || 1;
        const nextHp = Math.max(0, Math.min(maxHp, (Number(u.hp) || 0) + delta));
        const updatedUnit = { ...u, hp: nextHp };
        if (updatedUnit.kind === 'player') changedPlayerUnit = updatedUnit;
        return updatedUnit;
      });
    }

    const updatedEnc = {
      ...enc,
      creatures: nextCreatures,
      currentTurnId: nextTurnId,
      round: nextRound,
    };
    latestEncounterRef.current = updatedEnc;
    setActiveEncounterHud(updatedEnc);

    setVttState((prev) => {
      if (!prev || !Array.isArray(prev.tokens)) return prev;
      const enriched = enrichTokensWithEncounter(prev.tokens, updatedEnc);
      const combatTs = Date.now();
      const nextVtt = {
        ...prev,
        tokens: enriched,
        encounterHud: {
          round: nextRound,
          turnName: nextCreatures.find((c) => c.id === nextTurnId)?.name || '',
        },
        _combatSyncedAt: combatTs,
        updatedAt: Math.max(prev.updatedAt || 0, combatTs),
      };
      latestVttToWriteRef.current = nextVtt;
      if (vttChannelRef.current && vttChannelJoinedRef.current) {
        vttChannelRef.current.send({ type: 'broadcast', event: 'vtt_sync', payload: nextVtt });
      }
      if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
      dbWriteTimerRef.current = setTimeout(() => flushVttToDb(latestVttToWriteRef.current), 150);
      return nextVtt;
    });

    await supabase
      .from('encounters')
      .update({
        creatures: nextCreatures,
        current_turn_id: nextTurnId,
        round: nextRound,
        updated_at: new Date().toISOString(),
      })
      .eq('id', enc.id);

    if (changedPlayerUnit && changedPlayerUnit.campaignCharacterId) {
      const { data: row } = await supabase
        .from('campaign_characters')
        .select('current_state')
        .eq('id', changedPlayerUnit.campaignCharacterId)
        .maybeSingle();
      const baseState = row?.current_state && typeof row.current_state === 'object' ? row.current_state : {};
      await supabase
        .from('campaign_characters')
        .update({
          current_state: {
            ...baseState,
            hp: Number(changedPlayerUnit.hp) || 0,
            conditions: Array.isArray(changedPlayerUnit.statusEffects) ? changedPlayerUnit.statusEffects : [],
          },
          updated_at: new Date().toISOString(),
        })
        .eq('id', changedPlayerUnit.campaignCharacterId);
    }
  }, [enrichTokensWithEncounter, flushVttToDb]);

  const handleBoardStateChange = useCallback((snap) => {
    const curEnc = latestEncounterRef.current;
    const hudObj = curEnc ? { round: curEnc.round || 1, turnName: curEnc.creatures.find((c) => c.id === curEnc.currentTurnId)?.name || '' } : null;
    const enrichedTokens = enrichTokensWithEncounter(snap?.tokens, curEnc);
    syncVttStateToSupabase({ ...snap, tokens: enrichedTokens, encounterHud: hudObj, boardHidden: false });
  }, [syncVttStateToSupabase, enrichTokensWithEncounter]);

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_campaign_maps_${campaignId}`,
      JSON.stringify(campaignMaps)
    )
  }, [campaignMaps, campaignId])

  useEffect(() => {
    if (!mapLibrary.length) return
    const validIds = new Set(mapLibrary.map(m => String(m.id)))
    setCampaignMaps(prev => {
      const cleaned = prev.filter(id => validIds.has(String(id)))
      return cleaned.length === prev.length ? prev : cleaned
    })
  }, [mapLibrary])

  const selectedMaps = mapLibrary.filter(map =>
    campaignMaps.some(id => String(id) === String(map.id))
  )

  const addMapToCampaign = () => {
    if (!selectedMapId) {
      alert('Pilih peta terlebih dahulu.')
      return
    }

    const selectedMap = mapLibrary.find(
      map => String(map.id) === String(selectedMapId)
    )

    if (!selectedMap) {
      alert('Peta tidak ditemukan di perpustakaan.')
      return
    }

    if (
      campaignMaps.some(
        id => String(id) === String(selectedMap.id)
      )
    ) {
      alert('Peta ini sudah ditambahkan ke Campaign.')
      return
    }

    setCampaignMaps(prev => [...prev, selectedMap.id])
    setSelectedMapId('')
  }

  const removeMapFromCampaign = (mapId) => {
    const map = mapLibrary.find(
      item => String(item.id) === String(mapId)
    )

    const confirmed = window.confirm(
      `Lepaskan peta "${map?.name || 'Peta'}" dari Campaign ini? Peta asli tetap tersimpan di perpustakaan.`
    )

    if (!confirmed) return

    setCampaignMaps(prev =>
      prev.filter(id => String(id) !== String(mapId))
    )
  }

  // ==========================================
  // DATA NPC DAN MAKHLUK
  // ==========================================

    const [creatureLibrary, setCreatureLibrary] = useState([])
  const [campaignCreatures, setCampaignCreatures] = useState([])
  const [selectedCreatureId, setSelectedCreatureId] = useState('')

  const handleUploadCreatureToken = async (creature, e) => {
    const file = e.target.files?.[0];
    if (!file || !creature?.id) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran token maksimal 5 MB.');
      e.target.value = '';
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setCreatureLibrary(prev =>
      prev.map(item => String(item.id) === String(creature.id)
        ? { ...item, token_url: previewUrl, tokenUrl: previewUrl }
        : item)
    );
    try {
      setUploadingCreatureId(creature.id);
      const { data: authData } = await supabase.auth.getUser();
      const uid = authData?.user?.id || 'dm';
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${uid}/tokens/creatures/${Date.now()}_${safeName}`;
      const bytes = await file.arrayBuffer();
      const uploadBlob = new Blob([bytes], { type: file.type || 'image/png' });
      const { error: upErr } = await supabase.storage
        .from('maps')
        .upload(path, uploadBlob, { upsert: false });
      if (upErr) throw new Error('Storage: ' + upErr.message);

      const { data: pub } = supabase.storage.from('maps').getPublicUrl(path);
      const tokenUrl = pub?.publicUrl || '';

      const { error: dbErr } = await supabase
        .from('creatures')
        .update({ token_url: tokenUrl })
        .eq('id', creature.id);
      if (dbErr) throw new Error('Database: ' + dbErr.message);

      setCreatureLibrary(prev =>
        prev.map(item => String(item.id) === String(creature.id)
          ? { ...item, token_url: tokenUrl, tokenUrl }
          : item)
      );
    } catch (err) {
      console.error('Upload token creature gagal:', err);
      alert('Gagal upload token: ' + (err.message || err));
    } finally {
      setUploadingCreatureId(null);
      e.target.value = '';
    }
  };

  useEffect(() => {
    let active = true

    async function loadCreaturesAndLinks() {
      const [libRes, linkRes] = await Promise.all([
        supabase
          .from('creatures')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('campaign_creatures')
          .select('creature_id')
          .eq('campaign_id', campaignId),
      ])

      if (!active) return

      if (!libRes.error && libRes.data) {
        setCreatureLibrary(
          libRes.data.map(row => ({
            id: row.id,
            name: row.name,
            type: row.type || 'Monster',
            size: row.size || '',
            armorClass: row.armor_class || '',
            hp: row.hp ?? '',
            speed: row.speed || '',
            description: row.description || '',
            source: row.source || 'Homebrew',
            token_url: row.token_url || '',
            tokenUrl: row.token_url || row.tokenUrl || '',
          }))
        )
      }

      if (!linkRes.error && linkRes.data) {
        setCampaignCreatures(linkRes.data.map(row => row.creature_id))
      }
    }

    loadCreaturesAndLinks()
    return () => {
      active = false
    }
  }, [campaignId])

  const selectedCreatures = creatureLibrary.filter(creature =>
    campaignCreatures.some(
      id => String(id) === String(creature.id)
    )
  )

  const availableCreatures = creatureLibrary.filter(creature =>
    !campaignCreatures.some(
      id => String(id) === String(creature.id)
    )
  )

  const addCreatureToCampaign = async () => {
    if (!selectedCreatureId) {
      alert('Pilih Monster atau NPC terlebih dahulu.')
      return
    }

    const creature = creatureLibrary.find(
      item => String(item.id) === String(selectedCreatureId)
    )

    if (!creature) {
      alert('Makhluk tidak ditemukan di perpustakaan.')
      return
    }

    if (
      campaignCreatures.some(
        id => String(id) === String(creature.id)
      )
    ) {
      alert('Makhluk ini sudah ditambahkan ke Campaign.')
      return
    }

    const { error } = await supabase
      .from('campaign_creatures')
      .insert({
        campaign_id: campaignId,
        creature_id: creature.id,
      })

    if (error) {
      alert('Gagal menambahkan makhluk ke Campaign: ' + error.message)
      return
    }

    setCampaignCreatures(prev => [...prev, creature.id])
    setSelectedCreatureId('')
  }

  const removeCreatureFromCampaign = async (creatureId) => {
    const creature = creatureLibrary.find(
      item => String(item.id) === String(creatureId)
    )

    const confirmed = window.confirm(
      `Lepaskan "${creature?.name || 'Makhluk'}" dari Campaign ini? Data asli tetap tersimpan di perpustakaan.`
    )

    if (!confirmed) return

    const { error } = await supabase
      .from('campaign_creatures')
      .delete()
      .eq('campaign_id', campaignId)
      .eq('creature_id', creatureId)

    if (error) {
      alert('Gagal melepaskan makhluk dari Campaign: ' + error.message)
      return
    }

    setCampaignCreatures(prev =>
      prev.filter(id => String(id) !== String(creatureId))
    )
  }


  // ==========================================
  // ENCOUNTER CAMPAIGN
  // ==========================================

  const [campaignEncounters, setCampaignEncounters] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_campaign_encounters_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [encounterSelections, setEncounterSelections] = useState({})

  // ==========================================
  // CATATAN DM CAMPAIGN
  // ==========================================

  const [dmNotes, setDmNotes] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_dm_notes_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [editingNoteId, setEditingNoteId] = useState(null)

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_campaign_encounters_${campaignId}`,
      JSON.stringify(campaignEncounters)
    )
  }, [campaignEncounters, campaignId])

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_dm_notes_${campaignId}`,
      JSON.stringify(dmNotes)
    )
  }, [dmNotes, campaignId])

  // Buat Encounter
  const createEncounter = () => {
    const name = prompt('Masukkan nama Encounter:')

    if (!name || !name.trim()) return

    const newEncounter = {
      id: Date.now(),
      name: name.trim(),
      creatures: [],
      currentTurnId: null,
      round: 1,
    }

    setCampaignEncounters(prev => [...prev, newEncounter])
  }

  // Hapus Encounter
  const deleteEncounter = (encounterId) => {
    const encounter = campaignEncounters.find(
      item => item.id === encounterId
    )

    if (!window.confirm(`Hapus Encounter "${encounter?.name}"?`)) return

    setCampaignEncounters(prev =>
      prev.filter(item => item.id !== encounterId)
    )
  }

  // Tambahkan peserta ke Encounter
  const addCreatureToEncounter = (encounterId) => {
    const creatureId = encounterSelections[encounterId]

    if (!creatureId) {
      alert('Pilih Monster atau NPC terlebih dahulu.')
      return
    }

    const creature = selectedCreatures.find(
      item => String(item.id) === String(creatureId)
    )

    if (!creature) {
      alert('Makhluk belum ditambahkan ke Campaign.')
      return
    }

    const participant = {
      ...creature,
      id: `${Date.now()}-${Math.random()}`,
      sourceCreatureId: creature.id,
      hp: 10,
      maxHp: 10,
      initiative: 0,
      statusEffects: [],
    }

    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: [...encounter.creatures, participant],
            }
          : encounter
      )
    )

    setEncounterSelections(prev => ({
      ...prev,
      [encounterId]: '',
    }))
  }

  // Perbarui peserta Encounter
  const updateEncounterParticipant = (
    encounterId,
    participantId,
    updater
  ) => {
    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: encounter.creatures.map(creature =>
                creature.id === participantId
                  ? updater(creature)
                  : creature
              ),
            }
          : encounter
      )
    )
  }

  // Nama tampilan peserta.
  // Kalau ada nama kembar, beri nomor berdasarkan urutan penambahan.
  const getParticipantName = (encounter, creature) => {
    const sameName = encounter.creatures.filter(
      item => item.name === creature.name
    )

    if (sameName.length <= 1) return creature.name

    const number = sameName.findIndex(
      item => item.id === creature.id
    ) + 1

    return `${creature.name} ${number}`
  }

  // Damage
  const damageParticipant = (encounterId, creature) => {
    const damage = Number(prompt('Masukkan jumlah damage:'))

    if (!Number.isFinite(damage) || damage <= 0) return

    updateEncounterParticipant(
      encounterId,
      creature.id,
      current => ({
        ...current,
        hp: Math.max(0, Number(current.hp) - damage),
      })
    )
  }

  // Healing
  const healParticipant = (encounterId, creature) => {
    const healing = Number(prompt('Masukkan jumlah healing:'))

    if (!Number.isFinite(healing) || healing <= 0) return

    updateEncounterParticipant(
      encounterId,
      creature.id,
      current => ({
        ...current,
        hp: Math.min(
          Number(current.maxHp),
          Number(current.hp) + healing
        ),
      })
    )
  }

  // Hapus peserta
  const removeEncounterParticipant = (encounterId, creature) => {
    if (!window.confirm(`Hapus ${getParticipantName(
      campaignEncounters.find(item => item.id === encounterId) || { creatures: [] },
      creature
    )} dari Encounter?`)) return

    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: encounter.creatures.filter(
                item => item.id !== creature.id
              ),
              currentTurnId:
                encounter.currentTurnId === creature.id
                  ? null
                  : encounter.currentTurnId,
            }
          : encounter
      )
    )
  }

  // Tambah status effect
  const addStatusEffect = (encounterId, creatureId, status) => {
    if (!status) return

    updateEncounterParticipant(
      encounterId,
      creatureId,
      current => ({
        ...current,
        statusEffects: [
          ...new Set([
            ...(current.statusEffects || []),
            status,
          ]),
        ],
      })
    )
  }

  // Hapus status effect
  const removeStatusEffect = (encounterId, creatureId, status) => {
    updateEncounterParticipant(
      encounterId,
      creatureId,
      current => ({
        ...current,
        statusEffects: (current.statusEffects || []).filter(
          item => item !== status
        ),
      })
    )
  }

  // Giliran berikutnya
  const nextEncounterTurn = (encounterId) => {
    setCampaignEncounters(prev =>
      prev.map(encounter => {
        if (encounter.id !== encounterId) return encounter

        const active = [...encounter.creatures]
          .filter(creature => Number(creature.hp) > 0)
          .sort(
            (a, b) =>
              (Number(b.initiative) || 0) -
              (Number(a.initiative) || 0)
          )

        if (active.length === 0) {
          return {
            ...encounter,
            currentTurnId: null,
          }
        }

        const currentIndex = active.findIndex(
          creature => creature.id === encounter.currentTurnId
        )

        const nextIndex = currentIndex + 1

        if (currentIndex === -1) {
          return {
            ...encounter,
            currentTurnId: active[0].id,
          }
        }

        if (nextIndex >= active.length) {
          return {
            ...encounter,
            currentTurnId: active[0].id,
            round: (encounter.round || 1) + 1,
          }
        }

        return {
          ...encounter,
          currentTurnId: active[nextIndex].id,
        }
      })
    )
  }

  // ==========================================
  // ==========================================
  // FUNGSI CATATAN DM
  // ==========================================

  const saveDmNote = (event) => {
    event.preventDefault()
    const title = noteTitle.trim()
    const content = noteContent.trim()

    if (!title) {
      alert('Masukkan judul catatan.')
      return
    }

    if (editingNoteId !== null) {
      setDmNotes(prev =>
        prev.map(note =>
          note.id === editingNoteId
            ? { ...note, title, content, updatedAt: new Date().toISOString() }
            : note
        )
      )
    } else {
      setDmNotes(prev => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          title,
          content,
          createdAt: new Date().toISOString(),
        },
      ])
    }

    setNoteTitle('')
    setNoteContent('')
    setEditingNoteId(null)
  }

  const editDmNote = (note) => {
    setNoteTitle(note.title)
    setNoteContent(note.content || '')
    setEditingNoteId(note.id)
  }

  const deleteDmNote = (noteId) => {
    if (!window.confirm('Hapus catatan ini?')) return
    setDmNotes(prev => prev.filter(note => note.id !== noteId))

    if (editingNoteId === noteId) {
      setNoteTitle('')
      setNoteContent('')
      setEditingNoteId(null)
    }
  }

  const cancelNoteEdit = () => {
    setNoteTitle('')
    setNoteContent('')
    setEditingNoteId(null)
  }

  // MENU CAMPAIGN
  // ==========================================

  const menu = [
    { id: 'overview', label: 'Ringkasan' },
    { id: 'players', label: 'Pemain' },
    { id: 'maps', label: 'Peta' },
    { id: 'npcs', label: 'NPC & Makhluk' },
    { id: 'encounters', label: 'Pertemuan' },
    { id: 'notes', label: 'Catatan DM' },
  ]

  const activePage = menu.find(item => item.id === activeTab)

  // ==========================================
  // TAMPILAN
  // ==========================================

  return (
    <div className="cw-shell">
      <header className="cw-topbar">
        <button type="button" className="cw-back-btn" onClick={onBack}>← Lobby</button>
        <div className="cw-topbar-title">
          <strong>{campaign?.name || 'Campaign'}</strong>
          <span>{campaign?.system || 'D&D 5e'} · {activePage?.label}</span>
        </div>
        <span className="cw-live-pill">● DM LIVE</span>
      </header>

      <nav className="cw-tabs" aria-label="Workspace Campaign">
        {menu.map(item => {
          const count =
            item.id === 'players' ? ` (${players.length})` :
            item.id === 'maps' ? ` (${selectedMaps.length})` :
            item.id === 'npcs' ? ` (${selectedCreatures.length})` : ''
          return (
            <button
              key={item.id}
              type="button"
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}{count}
            </button>
          )
        })}
      </nav>

      <main className="cw-main">
        {activeTab === 'overview' && (
          <div className="cw-stack">
            <div className="cw-card">
              <div className="cw-card-head">
                <span className="cw-badge">{campaign?.system || 'D&D 5e'}</span>
                {campaign?.createdAt && (
                  <span className="cw-muted">{new Date(campaign.createdAt).toLocaleDateString('id-ID')}</span>
                )}
              </div>
              <h2>{campaign?.name}</h2>
              <p className="cw-desc">{campaign?.description || 'Belum ada deskripsi campaign.'}</p>

              {campaign?.inviteCode && (
                <div className="cw-invite-box">
                  <div>
                    <span>KODE UNDANGAN</span>
                    <strong>{campaign.inviteCode}</strong>
                  </div>
                  <button
                    type="button"
                    className="cw-btn-ghost"
                    onClick={() => navigator.clipboard.writeText(campaign.inviteCode)}
                  >
                    Salin
                  </button>
                </div>
              )}

              <div className="cw-stat-row">
                <span className="cw-stat-chip"><small>Party</small>{players.length}</span>
                <span className="cw-stat-chip"><small>Peta</small>{selectedMaps.length}</span>
                <span className="cw-stat-chip"><small>NPC/Monster</small>{selectedCreatures.length}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'players' && (
          <div className="cw-stack">
            <form
              className="cw-picker-row"
              onSubmit={event => {
                event.preventDefault()
                addPlayer()
              }}
            >
              <input
                type="text"
                className="cw-input"
                placeholder="Tambah pemain manual / tamu..."
                value={newPlayer}
                onChange={event => setNewPlayer(event.target.value)}
              />
              <button type="submit" className="cw-btn-gold">+ Pemain</button>
            </form>

            {playersLoading ? (
              <div className="cw-empty"><p>Memuat anggota party...</p></div>
            ) : players.length === 0 ? (
              <div className="cw-empty">
                <h3>Party masih kosong</h3>
                <p>Bagikan kode undangan atau tambahkan pemain manual di atas.</p>
              </div>
            ) : (
              <div className="cw-grid">
                {players.map(player => {
                  const cc = player.campaignCharacter
                  let combatSummary = null

                  if (cc?.characters) {
                    const rawPayload = cc.characters.character_data || {}
                    const baseData = rawPayload.characterData || {}
                    const formFields = buildNormalizedFields(rawPayload.formFields || {})
                    const state = buildInitialCampaignState(cc)
                    const featuresAllText = [1, 2, 3, 4, 5, 6]
                      .map(n => String(formFields[`FeaturesTraits${n}`] || '').trim())
                      .filter(Boolean)
                      .join('\n')
                    const acInfo = computeArmorClass({
                      inventory: state.inventory,
                      abilityScores: baseData.abilityScores || {},
                      pdfArmorClass: baseData.combat?.armorClass,
                      featuresText: featuresAllText,
                      proficienciesLang: String(formFields.ProficienciesLang || ''),
                    })
                    combatSummary = {
                      hp: state.hp,
                      maxHp: state.maxHp,
                      tempHp: state.tempHp,
                      ac: acInfo.ac,
                      passivePerc: formFields.Passive1 || '-',
                      conditions: state.conditions,
                    }
                  }

                  return (
                    <article className="cw-card" key={player.id}>
                      <div className="cw-card-head">
                        <span className="cw-badge">{player.userId ? 'ONLINE' : 'TAMU'}</span>
                        <span className="cw-muted">{player.name}</span>
                      </div>

                      {player.userId ? (
                        <>
                          <h3>{player.character || 'Belum memilih karakter'}</h3>
                          {combatSummary && (
                            <div className="cw-stat-row">
                              <span className="cw-stat-chip">
                                <small>HP</small>{combatSummary.hp}/{combatSummary.maxHp}
                                {combatSummary.tempHp > 0 ? ` (+${combatSummary.tempHp})` : ''}
                              </span>
                              <span className="cw-stat-chip"><small>AC</small>{combatSummary.ac}</span>
                              <span className="cw-stat-chip"><small>PP</small>{combatSummary.passivePerc}</span>
                              {combatSummary.conditions.map(cond => (
                                <span className="cw-stat-chip" key={cond}>{cond}</span>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <input
                          type="text"
                          className="cw-input"
                          placeholder="Nama karakter..."
                          value={player.character || ''}
                          onChange={event => updatePlayerCharacter(player.id, event.target.value)}
                        />
                      )}

                      <div className="cw-card-actions">
                        <button
                          type="button"
                          className="cw-btn-gold"
                          onClick={() => {
                            setDmStateMessage('')
                            setSelectedPlayer(player)
                          }}
                        >
                          Sheet
                        </button>
                        <button
                          type="button"
                          className="player-remove"
                          onClick={() => removePlayer(player.id)}
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

          </div>
        )}

        {activeTab === 'npcs' && (
          <div className="cw-card">
            <div className="cw-card-head">
              <h3>NPC & Makhluk Campaign</h3>
              <span>{selectedCreatures.length} aktif</span>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
              <select
                value={selectedCreatureId}
                onChange={e => setSelectedCreatureId(e.target.value)}
                style={{ flex: 1, minWidth: "180px", padding: "8px 10px", borderRadius: "8px" }}
              >
                <option value="">-- Pilih NPC / Makhluk dari Library --</option>
                {availableCreatures.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="bmb-chip-btn is-active"
                onClick={addCreatureToCampaign}
              >
                + Tambah ke Campaign
              </button>
            </div>

            {selectedCreatures.length === 0 ? (
              <p className="cw-muted">Belum ada NPC atau Makhluk di campaign ini.</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {selectedCreatures.map(c => (
                    <div
                      key={c.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 12px",
                        borderRadius: "10px",
                        border: "1px solid rgba(255,255,255,0.12)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: "50%",
                            overflow: "hidden",
                            border: "2px solid #e05a47",
                            background: "#23191d",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#ffb4a9",
                            flexShrink: 0,
                          }}
                        >
                          {(c.token_url || c.tokenUrl) ? (
                            <img
                              src={c.token_url || c.tokenUrl}
                              alt={c.name}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            (c.name || "M").slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <strong>{c.name}</strong>
                          <div className="cw-muted" style={{ fontSize: "12px" }}>
                            {c.type}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <label
                          style={{
                            cursor: uploadingCreatureId === c.id ? "wait" : "pointer",
                            padding: "5px 9px",
                            borderRadius: 7,
                            background: "rgba(224, 90, 71, 0.16)",
                            border: "1px solid rgba(224, 90, 71, 0.45)",
                            color: "#ffb4a9",
                            fontSize: 12,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {uploadingCreatureId === c.id ? "⏳..." : "📷 Token"}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={uploadingCreatureId === c.id}
                            onChange={(e) => handleUploadCreatureToken(c, e)}
                          />
                        </label>
                        <button
                          type="button"
                          className="player-remove"
                          onClick={() => removeCreatureFromCampaign(c.id)}
                        >
                          Lepas
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
        {activeTab === 'maps' && (
          <div className="cw-stack">
            {mapLibrary.length > 0 ? (
              <div className="cw-picker-row">
                <select
                  className="cw-input"
                  value={selectedMapId}
                  onChange={event => setSelectedMapId(event.target.value)}
                >
                  <option value="">Pilih peta dari library...</option>
                  {mapLibrary.map(map => (
                    <option key={map.id} value={map.id}>{map.name}</option>
                  ))}
                </select>
                <button type="button" className="cw-btn-gold" onClick={addMapToCampaign}>
                  + Pasang
                </button>
              </div>
            ) : (
              <div className="cw-empty">
                <h3>Library peta kosong</h3>
                <p>Unggah peta di menu Peta pada DM Lobby terlebih dahulu.</p>
                <button type="button" className="cw-btn-gold" onClick={onBack}>Ke DM Lobby</button>
              </div>
            )}

            {selectedMaps.length === 0 ? (
              <div className="cw-empty">
                <h3>Belum ada peta terpasang</h3>
                <p>Pilih peta dari daftar di atas untuk langsung muncul di bawah.</p>
              </div>
            ) : (() => {
              const currentMap =
                selectedMaps.find(m => String(m.id) === String(focusedMapId)) ||
                selectedMaps[0];
              return (
                <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    {selectedMaps.map(map => {
                      const isCurrent = String(map.id) === String(currentMap?.id);
                      return (
                        <div
                          key={map.id}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 12px",
                            borderRadius: "10px",
                            border: isCurrent ? "1.5px solid var(--gold, #e5b54b)" : "1px solid rgba(255,255,255,0.16)",
                            background: isCurrent ? "rgba(229,181,75,0.16)" : "rgba(255,255,255,0.04)",
                            cursor: "pointer",
                          }}
                          onClick={() => {
                            setFocusedMapId(map.id);
                            setActiveBoardMapId(map.id);
                            setBoardHidden(false);
                          }}
                        >
                          <span style={{ fontWeight: isCurrent ? 700 : 500 }}>{map.name}</span>
                          {selectedMaps.length > 1 && (
                            <button
                              type="button"
                              className="player-remove"
                              style={{ padding: "2px 7px", fontSize: "12px" }}
                              onClick={e => {
                                e.stopPropagation();
                                if (String(activeBoardMapId) === String(map.id)) setActiveBoardMapId(null);
                                removeMapFromCampaign(map.id);
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {currentMap && boardHidden && (
                    <button
                      type="button"
                      className="bmb-chip-btn"
                      style={{ marginTop: "10px" }}
                      onClick={() => {
                        setBoardHidden(false);
                        if (vttState?.boardHidden) {
                          syncVttStateToSupabase({ ...vttState, boardHidden: false, updatedAt: Date.now() });
                        }
                      }}
                    >
                      Buka Peta ({currentMap.name})
                    </button>
                  )}
                  {currentMap && !boardHidden && !vttLoaded && (
                    <div className="cw-card" style={{ marginTop: "10px", padding: "14px", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                      Memuat peta & posisi token...
                    </div>
                  )}
                  {currentMap && !boardHidden && vttLoaded && (
                    <div className="cw-card" style={{ marginTop: "10px", padding: "10px" }}>
                      {vttSyncError && (
                        <div style={{ marginBottom: "8px", padding: "6px 10px", borderRadius: "8px", background: "rgba(239,68,68,0.16)", border: "1px solid rgba(239,68,68,0.5)", color: "#fca5a5", fontSize: "12px" }}>
                          {vttSyncError}
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><strong>{currentMap.name}</strong>{vttSyncStatus && <span style={{ fontSize: "11px", color: vttSyncError ? "#fca5a5" : "#6ee7b7" }}>● {vttSyncStatus}</span>}</div>
                        <button
                          type="button"
                          className="player-remove"
                          onClick={() => {
                            if (String(activeBoardMapId) === String(currentMap.id)) setActiveBoardMapId(null);
                            removeMapFromCampaign(currentMap.id);
                          }}
                        >
                          Lepas
                        </button>
                      </div>
                      {playerAlertToast && (
                        <div style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                          padding: '8px 12px', marginBottom: '8px', borderRadius: '8px', fontSize: '12px', fontWeight: 600,
                          background: playerAlertToast.tone === 'heal' ? 'rgba(16,185,129,0.18)' : playerAlertToast.tone === 'dmg' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.18)',
                          border: playerAlertToast.tone === 'heal' ? '1px solid rgba(16,185,129,0.65)' : playerAlertToast.tone === 'dmg' ? '1px solid rgba(239,68,68,0.65)' : '1px solid rgba(245,158,11,0.65)',
                          color: '#f8fafc'
                        }}>
                          <span>{playerAlertToast.icon} {playerAlertToast.text}</span>
                          <button type="button" onClick={() => setPlayerAlertToast(null)} style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: '14px' }}>✕</button>
                        </div>
                      )}
                      <div className="cw-blank-map-stage">
                        <BattleMapBoard
                            key={String(currentMap.id)}
                            campaignId={campaignId}
                            map={currentMap}
                            players={players}
                            creatures={selectedCreatures}
                            syncedState={vttState}
                            encounterHud={activeEncounterHud ? {
                              round: activeEncounterHud.round || 1,
                              turnName: activeEncounterHud.creatures.find((c) => c.id === activeEncounterHud.currentTurnId)?.name || '',
                            } : null}
                            onCombatAction={handleCombatActionFromMap}
                            onStateChange={handleBoardStateChange}
                            onSaveNow={handleSaveBoardNow}
                            onClose={() => {
                              setActiveBoardMapId(null);
                              setBoardHidden(true);
                              syncVttStateToSupabase({ ...(vttState || {}), boardHidden: true, updatedAt: Date.now() });
                            }}
                          />
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {activeTab === 'encounters' && (
          <CampaignEncounterTab
            campaignId={campaignId}
            selectedCreatures={selectedCreatures}
            players={players}
            onGoToNpcs={() => setActiveTab('npcs')}
            onEncounterChanged={(encOrNull) => applyEncounterToVttRef.current?.(encOrNull)}
          />
        )}

        {activeTab === 'notes' && (
          <CampaignNotesTab
            campaignId={campaignId}
            selectedCreatures={selectedCreatures}
            selectedMaps={typeof selectedMaps !== 'undefined' ? selectedMaps : []}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
          />
        )}
      </main>

      {selectedPlayer && (
        <CharacterSheet
          player={selectedPlayer}
          onSave={saveCharacterSheet}
          onUpdateCampaignState={handleUpdatePlayerCampaignState}
          saving={dmStateSaving}
          saveMessage={dmStateMessage}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  )
}
