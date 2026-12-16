
// @ts-nocheck
import { useEffect, useRef, useState } from 'react'
import { PlayerHandoutsTab, PlayerLiveEncounter } from '../components/PlayerCampaignHub'
import BattleMapBoard from '../components/BattleMapBoard'
import { supabase } from '../lib/supabase'
import './PlayerLayout.css'
import MyCharacters from '../components/MyCharacters'
import DndCharacterSheet from '../components/DndCharacterSheet'
import { buildInitialCampaignState } from '../lib/characterSheetUtils'

export default function PlayerLayout({ onBack }) {
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('hearthhex_pl_lobby_tab') || 'campaigns')
  useEffect(() => {
    try { localStorage.setItem('hearthhex_pl_lobby_tab', activeTab) } catch {}
  }, [activeTab])
  const [inviteCode, setInviteCode] = useState('')
  const [playerName, setPlayerName] = useState(() => {
  try {
    const profile = JSON.parse(
      localStorage.getItem('hearthhex_player_profile') || 'null'
    )
    return profile?.name || ''
  } catch {
    return ''
  }
})
  const [joinMessage, setJoinMessage] = useState('')
  const [selectedCampaign, setSelectedCampaignState] = useState(null)
  const setSelectedCampaign = (camp) => {
    setSelectedCampaignState(camp)
    try {
      if (camp?.id) localStorage.setItem('hearthhex_pl_campaign_id', String(camp.id))
      else localStorage.removeItem('hearthhex_pl_campaign_id')
    } catch {}
  }
const [playerProfile, setPlayerProfile] = useState(() => {
  try {
    const saved = JSON.parse(
      localStorage.getItem('hearthhex_player_profile') || 'null'
    )

    if (saved?.id) return saved

    const newProfile = {
      id: `player_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: '',
    }

    localStorage.setItem(
      'hearthhex_player_profile',
      JSON.stringify(newProfile)
    )

    return newProfile
  } catch {
    return {
      id: `player_${Date.now()}`,
      name: '',
    }
  }
})
  // Ambil Campaign yang masih aktif saja
const [joinedCampaigns, setJoinedCampaigns] = useState([])
const [campaignPlayers, setCampaignPlayers] = useState([])
const [playersLoading, setPlayersLoading] = useState(false)
const [currentUserId, setCurrentUserId] = useState('')
const [myCharacters, setMyCharacters] = useState([])
const [pendingJoinCampaign, setPendingJoinCampaign] = useState(null)
const [selectedCharacterId, setSelectedCharacterId] = useState('')
const [characterAssignLoading, setCharacterAssignLoading] = useState(false)
const [characterAssignMessage, setCharacterAssignMessage] = useState('')
const [campaignWorkspace, setCampaignWorkspace] = useState('sheet')
useEffect(() => {
  if (!selectedCampaign?.id) return
  try { localStorage.setItem(`hearthhex_pl_ws_${selectedCampaign.id}`, campaignWorkspace) } catch {}
}, [selectedCampaign?.id, campaignWorkspace])
const [liveVttState, setLiveVttState] = useState(null)
const [vttFetchError, setVttFetchError] = useState('')
const refreshVttRef = useRef(() => {})
const liveChannelRef = useRef(null)
const liveChannelJoinedRef = useRef(false)
const tokenMoveTimestampsRef = useRef({})

const mergeRemoteVtt = (prev, incoming) => {
  if (!incoming || typeof incoming !== 'object') return prev;
  if (prev?.updatedAt && incoming?.updatedAt && prev.updatedAt > incoming.updatedAt) {
    // Tetap hormati perubahan mapId jika lebih baru
    if (String(prev.mapId || '') === String(incoming.mapId || '')) return prev;
  }
  const tsMap = tokenMoveTimestampsRef.current;
  const incTime = incoming.updatedAt || 0;
  if (prev && String(prev.mapId || '') === String(incoming.mapId || '') && Array.isArray(incoming.tokens) && Array.isArray(prev.tokens)) {
    const prevById = new Map(prev.tokens.map((t) => [t.id, t]));
    const mergedTokens = incoming.tokens.map((t) => {
      const localMoveTs = tsMap[t.id] || 0;
      const prevT = prevById.get(t.id);
      if (prevT && localMoveTs > incTime) {
        return {
          ...t,
          x: prevT.x, y: prevT.y,
          aoeMode: prevT.aoeMode, aoeRangeFt: prevT.aoeRangeFt,
          facingDeg: prevT.facingDeg, coneAngleDeg: prevT.coneAngleDeg,
          aoeX: prevT.aoeX, aoeY: prevT.aoeY,
          lightOn: prevT.lightOn, lightRangeFt: prevT.lightRangeFt,
        };
      }
      return t;
    });
    return { ...incoming, tokens: mergedTokens };
  }
  return incoming;
};

const handlePlayerTokenMove = (move) => {
  if (!move?.tokenId) return;
  const ts = move.updatedAt || Date.now();
  tokenMoveTimestampsRef.current[move.tokenId] = ts;
  setLiveVttState((prev) => {
    if (!prev || !Array.isArray(prev.tokens)) return prev;
    return {
      ...prev,
      tokens: prev.tokens.map((t) =>
        t.id === move.tokenId && t.kind === 'player' ? { ...t, ...(move.patch || { x: move.x, y: move.y }) } : t
      ),
    };
  });
  if (liveChannelRef.current && liveChannelJoinedRef.current) {
    liveChannelRef.current.send({
      type: 'broadcast',
      event: 'player_token_move',
      payload: { ...move, updatedAt: ts },
    });
  }
};

useEffect(() => {
  const cid = selectedCampaign?.id;
  if (!cid) {
    setLiveVttState(null);
    setVttFetchError('');
    refreshVttRef.current = () => {};
    tokenMoveTimestampsRef.current = {};
    return;
  }
  let active = true;
  let dbChannel = null;
  let liveChannel = null;

  const fetchVttState = async () => {
    const { data, error } = await supabase
      .from('campaigns')
      .select('vtt_state')
      .eq('id', cid)
      .maybeSingle();
    if (!active) return;
    if (error) {
      console.error('Fetch vtt_state Player gagal:', error);
      setVttFetchError(error.message);
      return;
    }
    setVttFetchError('');
    if (data?.vtt_state) {
      setLiveVttState((prev) => mergeRemoteVtt(prev, data.vtt_state));
    }
  };

  refreshVttRef.current = fetchVttState;
  fetchVttState();

  (async () => {
    const stale = supabase.getChannels().filter((c) => c.topic === `realtime:vtt_live_${cid}`);
    await Promise.all(stale.map((c) => supabase.removeChannel(c)));
    if (!active) return;

    dbChannel = supabase
      .channel(`vtt_db_${cid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'campaigns', filter: `id=eq.${cid}` },
        (payload) => {
          if (active && payload?.new?.vtt_state) {
            setLiveVttState((prev) => mergeRemoteVtt(prev, payload.new.vtt_state));
          }
        }
      )
      .subscribe();

    liveChannel = supabase
      .channel(`vtt_live_${cid}`, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'vtt_sync' }, ({ payload }) => {
        if (active && payload) setLiveVttState((prev) => mergeRemoteVtt(prev, payload));
      })
      .on('broadcast', { event: 'player_token_move' }, ({ payload }) => {
        if (!active || !payload?.tokenId) return;
        tokenMoveTimestampsRef.current[payload.tokenId] = payload.updatedAt || Date.now();
        setLiveVttState((prev) => {
          if (!prev || !Array.isArray(prev.tokens)) return prev;
          if (payload.mapId && prev.mapId && String(payload.mapId) !== String(prev.mapId)) return prev;
          return {
            ...prev,
            tokens: prev.tokens.map((t) =>
              t.id === payload.tokenId && t.kind === 'player' ? { ...t, ...(payload.patch || { x: payload.x, y: payload.y }) } : t
            ),
          };
        });
      })
      .subscribe((status) => {
        if (active) liveChannelJoinedRef.current = status === 'SUBSCRIBED';
      });
    liveChannelRef.current = liveChannel;
  })();

  return () => {
    active = false;
    liveChannelJoinedRef.current = false;
    liveChannelRef.current = null;
    refreshVttRef.current = () => {};
    if (dbChannel) supabase.removeChannel(dbChannel);
    if (liveChannel) supabase.removeChannel(liveChannel);
  };
}, [selectedCampaign?.id]);

useEffect(() => {
  if (!selectedCampaign?.id || campaignWorkspace !== 'table') return;
  refreshVttRef.current();
  const pollId = setInterval(() => {
    refreshVttRef.current();
  }, 1200);
  return () => clearInterval(pollId);
}, [selectedCampaign?.id, campaignWorkspace]);

const [myCampaignCharacter, setMyCampaignCharacter] = useState(null)

useEffect(() => {
  const ccId = myCampaignCharacter?.id;
  if (!ccId) return;
  let active = true;
  const ch = supabase
    .channel(`pl_cc_live_${ccId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'campaign_characters', filter: `id=eq.${ccId}` },
      (payload) => {
        if (!active || !payload?.new?.current_state) return;
        setMyCampaignCharacter((prev) => {
          if (!prev || prev.id !== ccId) return prev;
          if (JSON.stringify(prev.current_state) === JSON.stringify(payload.new.current_state)) return prev;
          return { ...prev, current_state: payload.new.current_state, updated_at: payload.new.updated_at || prev.updated_at };
        });
      }
    )
    .subscribe();
  return () => {
    active = false;
    supabase.removeChannel(ch);
  };
}, [myCampaignCharacter?.id]);
const [isChangingCharacter, setIsChangingCharacter] = useState(false)
const [stateSaving, setStateSaving] = useState(false)
const [stateSaveMessage, setStateSaveMessage] = useState('')
const myCampaignCharacterRef = useRef(null)

useEffect(() => {
  myCampaignCharacterRef.current = myCampaignCharacter
}, [myCampaignCharacter])

async function handleUpdateCampaignState(patch) {
  const active = myCampaignCharacterRef.current
  if (!active?.id) return

  const { _forceSync, _activityNote, _activityTone, ...cleanPatch } = patch || {}
  const baseState = buildInitialCampaignState(active)
  const nextState = { ...baseState, ...cleanPatch }
  const updatedRow = { ...active, current_state: nextState }

  const campId = selectedCampaign?.id;
  if (campId && (Object.prototype.hasOwnProperty.call(cleanPatch, 'hp') || Object.prototype.hasOwnProperty.call(cleanPatch, 'conditions') || Object.prototype.hasOwnProperty.call(cleanPatch, 'spellSlots') || _forceSync || _activityNote)) {
    const chData = active?.characters?.character_data?.characterData || {};
    const charName = chData?.identity?.name?.trim() || active?.characters?.name || 'Player';
    const prevHp = Number(baseState.hp ?? chData?.combat?.hp ?? 0);
    const nextHp = Number(nextState.hp ?? prevHp);
    const maxHp = Number(nextState.maxHp ?? chData?.combat?.maxHp ?? Math.max(nextHp, 1));
    const delta = nextHp - prevHp;
    const topic = `player_alerts_${campId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const syncCh = supabase.channel(`player_alerts_${campId}`, {
      config: { broadcast: { self: true, ack: false } },
    });
    syncCh.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await syncCh.send({
          type: 'broadcast',
          event: 'player_hp_sync',
          payload: {
            campaignCharacterId: active.id,
            characterId: active.character_id || active?.characters?.id || null,
            userId: active?.characters?.user_id || null,
            charName,
            hp: nextHp,
            maxHp,
            delta,
            conditions: Array.isArray(nextState.conditions) ? nextState.conditions : [],
            activityNote: _activityNote || null,
            activityTone: _activityTone || null,
            updatedAt: Date.now(),
          },
        });
        setTimeout(() => supabase.removeChannel(syncCh), 1200);
      }
    });
  }

  myCampaignCharacterRef.current = updatedRow
  setMyCampaignCharacter(updatedRow)
  setStateSaving(true)
  setStateSaveMessage('')

  const { error } = await supabase
    .from('campaign_characters')
    .update({
      current_state: nextState,
      updated_at: new Date().toISOString(),
    })
    .eq('id', active.id)

  setStateSaving(false)

  if (error) {
    setStateSaveMessage('Gagal menyimpan: ' + error.message)
    return
  }

  setStateSaveMessage('Tersimpan di campaign ini.')
}
  const menu = [
    { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
    { id: 'campaigns', label: 'Campaign Saya', icon: '⚔' },
    { id: 'character', label: 'Karakter', icon: '♟' },
  ]

  const activePage = menu.find(item => item.id === activeTab)

  async function loadJoinedCampaigns() {
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser()

    if (userError || !user) {
      console.error('Gagal mendapatkan akun Player:', userError)
      return
    }

    const { data: memberships, error: memberError } = await supabase
      .from('campaign_members')
      .select('campaign_id')
      .eq('user_id', user.id)
      .eq('role', 'player')

    if (memberError) {
      console.error('Gagal memuat Campaign Player:', memberError)
      return
    }

    const campaignIds = (memberships || []).map(
      member => member.campaign_id
    )

    if (campaignIds.length === 0) {
      setJoinedCampaigns([])
      return
    }

    const { data: campaigns, error: campaignError } = await supabase
      .from('campaigns')
      .select('*')
      .in('id', campaignIds)

    if (campaignError) {
      console.error('Gagal memuat data Campaign:', campaignError)
      return
    }

    const mappedList = (campaigns || []).map(campaign => ({
      id: campaign.id,
      name: campaign.name,
      description: campaign.description || '',
      system: campaign.system,
      createdAt: campaign.created_at,
      inviteCode: campaign.invite_code
    }))
    setJoinedCampaigns(mappedList)
    const savedCid = localStorage.getItem('hearthhex_pl_campaign_id')
    if (savedCid) {
      const found = mappedList.find(c => String(c.id) === String(savedCid))
      if (found) {
        const savedWs = localStorage.getItem(`hearthhex_pl_ws_${found.id}`) || 'sheet'
        setCampaignWorkspace(savedWs)
        setSelectedCampaignState(found)
      }
    }
  }

  function getCharacterDisplayName(character) {
    return (
      character?.character_data?.characterData?.identity?.name?.trim() ||
      character?.name ||
      'Karakter'
    )
  }

  async function loadMyCharacters() {
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser()

    if (userError || !user) return []

    setCurrentUserId(user.id)

    const { data, error } = await supabase
      .from('characters')
      .select('id, name, character_data')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Gagal memuat daftar karakter:', error)
      return []
    }

    const list = data || []
    setMyCharacters(list)
    return list
  }

  async function loadCampaignPlayers(campaignId) {
    if (!campaignId) {
      setCampaignPlayers([])
      setMyCampaignCharacter(null)
      return
    }

    setPlayersLoading(true)

    const {
      data: { user }
    } = await supabase.auth.getUser()

    if (user?.id) {
      setCurrentUserId(user.id)
    }

    const { data, error } = await supabase
      .from('campaign_members')
      .select('id, user_id, role, player_name')
      .eq('campaign_id', campaignId)
      .eq('role', 'player')
      .order('joined_at', { ascending: true })

    if (error) {
      console.error('Gagal memuat anggota Party:', error)
      setCampaignPlayers([])
      setMyCampaignCharacter(null)
      setPlayersLoading(false)
      return
    }

    const { data: campaignCharacters, error: ccError } = await supabase
      .from('campaign_characters')
      .select('id, campaign_id, character_id, current_state, characters(id, name, user_id, character_data)')
      .eq('campaign_id', campaignId)

    const characterByUserId = {}
    let ownCampaignCharacter = null
    if (!ccError && campaignCharacters) {
      campaignCharacters.forEach(row => {
        const ch = row.characters
        if (ch?.user_id) {
          characterByUserId[ch.user_id] = getCharacterDisplayName(ch)
          if (user?.id && ch.user_id === user.id) {
            ownCampaignCharacter = row
          }
        }
      })
    }

    setMyCampaignCharacter(ownCampaignCharacter)
    setCampaignPlayers(
      (data || []).map(member => ({
        id: member.id,
        userId: member.user_id,
        name: member.player_name || 'Player',
        character: characterByUserId[member.user_id] || ''
      }))
    )

    setPlayersLoading(false)
  }

  useEffect(() => {
    loadJoinedCampaigns()
    loadMyCharacters()
  }, [])

  useEffect(() => {
    if (activeTab === 'campaigns' || selectedCampaign?.id) {
      loadMyCharacters()
    }
  }, [activeTab, selectedCampaign?.id])

  useEffect(() => {
    setCharacterAssignMessage('')
    setIsChangingCharacter(false)
    loadCampaignPlayers(selectedCampaign?.id)
  }, [selectedCampaign?.id])

  async function assignCharacterToCampaign(campaign, characterId) {
    if (!campaign?.id) return

    if (!characterId) {
      setCharacterAssignMessage('Pilih salah satu karakter terlebih dahulu.')
      return
    }

    setCharacterAssignLoading(true)
    setCharacterAssignMessage('')

    let error = null
    if (selectedCampaign?.id === campaign.id && myCampaignCharacter?.id) {
      if (myCampaignCharacter.character_id === characterId) {
        setCharacterAssignLoading(false)
        setIsChangingCharacter(false)
        return
      }
      const res = await supabase
        .from('campaign_characters')
        .update({ character_id: characterId, current_state: {}, updated_at: new Date().toISOString() })
        .eq('id', myCampaignCharacter.id)
      error = res.error
    } else {
      const res = await supabase
        .from('campaign_characters')
        .insert({ campaign_id: campaign.id, character_id: characterId })
      error = res.error
    }

    setCharacterAssignLoading(false)

    if (error) {
      if (error.code === '23505') {
        setCharacterAssignMessage('Karakter ini sudah terdaftar di campaign tersebut.')
      } else {
        setCharacterAssignMessage(error.message)
      }
      return
    }

    const chosen = myCharacters.find(item => item.id === characterId)
    const chosenName = getCharacterDisplayName(chosen)

    if (pendingJoinCampaign?.id === campaign.id) {
      setPendingJoinCampaign(null)
      setSelectedCharacterId('')
      setJoinMessage(`Berhasil bergabung ke ${campaign.name} dengan karakter ${chosenName}!`)
    }

    if (selectedCampaign?.id === campaign.id) {
      await loadCampaignPlayers(campaign.id)
      setIsChangingCharacter(false)
      setCharacterAssignMessage(`Karakter ${chosenName} berhasil dipilih untuk campaign ini.`)
    }
  }


async function handleJoinCampaign(event) {
  event.preventDefault()

  const name = playerName.trim()
  const code = inviteCode.trim().toUpperCase()

  if (!name) {
    setJoinMessage('Masukkan nama pemain terlebih dahulu.')
    return
  }

  if (!code) {
    setJoinMessage('Masukkan kode undangan terlebih dahulu.')
    return
  }

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser()

  if (userError || !user) {
    setJoinMessage('Sesi login tidak ditemukan.')
    return
  }

  const { data, error } = await supabase.rpc(
    'join_campaign_by_code',
    {
      p_invite_code: code,
      p_player_name: name
    }
  )

  if (error) {
    console.error('Gagal bergabung:', error)
    setJoinMessage(error.message)
    return
  }

  const result = Array.isArray(data) ? data[0] : data

  if (!result?.campaign_id) {
    setJoinMessage('Campaign tidak ditemukan.')
    return
  }

  const { data: campaign, error: campaignError } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', result.campaign_id)
    .single()

  if (campaignError || !campaign) {
    console.error('Gagal memuat Campaign:', campaignError)
    setJoinMessage('Berhasil bergabung, tetapi Campaign gagal dimuat.')
    return
  }

  const updatedProfile = {
    ...playerProfile,
    name
  }

  setPlayerProfile(updatedProfile)

  localStorage.setItem(
    'hearthhex_player_profile',
    JSON.stringify(updatedProfile)
  )

  await loadJoinedCampaigns()
  const chars = await loadMyCharacters()

  const { data: existingCC } = await supabase
    .from('campaign_characters')
    .select('id, characters(id, name, user_id, character_data)')
    .eq('campaign_id', campaign.id)

  const myExisting = (existingCC || []).find(
    row => row.characters?.user_id === user.id
  )

  setInviteCode('')
  setCharacterAssignMessage('')

  if (myExisting) {
    setPendingJoinCampaign(null)
    setJoinMessage(
      `Berhasil bergabung ke ${campaign.name}! Karakter aktif: ${getCharacterDisplayName(myExisting.characters)}.`
    )
  } else {
    setPendingJoinCampaign(campaign)
    setSelectedCharacterId(chars[0]?.id || '')
    setJoinMessage(`Kode undangan valid! Sekarang pilih karakter untuk ${campaign.name}.`)
  }
}

  // HALAMAN DETAIL CAMPAIGN (IN-GAME WORKSPACE — FULLSCREEN TANPA SIDEBAR)
  
  const [uploadingToken, setUploadingToken] = useState(false);
  const [previewTokenUrl, setPreviewTokenUrl] = useState('');
  const [tokenError, setTokenError] = useState('');

    const handleUploadPlayerToken = async (e) => {
    const file = e.target.files?.[0];
    const realCharId = myCampaignCharacter?.character_id;
    if (!file) return;
    if (!realCharId || !selectedCampaign?.id) { alert("Pilih karakter aktif dulu."); e.target.value = ""; return; }
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran token maksimal 5 MB.');
      return;
    }
    try {
      setTokenError('');
      const objectUrl = URL.createObjectURL(file);
      setPreviewTokenUrl(objectUrl);
      setUploadingToken(true);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const { data: authRes } = await supabase.auth.getUser();
      const uid = authRes?.user?.id || currentUserId;
      if (!uid) throw new Error("Sesi user tidak ditemukan.");
      const path = `${uid}/tokens/player/${Date.now()}_${safeName}`;
      const bytes = await file.arrayBuffer();
      const uploadBlob = new Blob([bytes], { type: file.type || 'image/png' });
      const { error: upErr } = await supabase.storage.from('maps').upload(path, uploadBlob, { upsert: false });
      if (upErr) throw new Error('Storage: ' + upErr.message);
      const { data: pub } = supabase.storage.from('maps').getPublicUrl(path);
      const tokenUrl = pub?.publicUrl || '';

      const baseCharData = myCampaignCharacter?.characters?.character_data || {};
      const nextCharData = { ...baseCharData, tokenUrl };
      const { error: charErr } = await supabase
        .from('characters')
        .update({ character_data: nextCharData })
        .eq('id', realCharId);
      if (charErr) throw new Error('Characters: ' + charErr.message);

      const nextState = { ...(myCampaignCharacter?.current_state || {}), tokenUrl };
      const { error: ccErr } = await supabase
        .from('campaign_characters')
        .update({ current_state: nextState })
        .eq('id', myCampaignCharacter.id);
      if (ccErr) throw new Error('CampaignChars: ' + ccErr.message);

      setMyCampaignCharacter((prev) =>
        prev
          ? {
              ...prev,
              current_state: nextState,
              characters: prev.characters
                ? { ...prev.characters, character_data: nextCharData }
                : prev.characters,
            }
          : prev
      );
      setPreviewTokenUrl(tokenUrl);
      alert('✅ Token karakter berhasil diperbarui!');
    } catch (err) {
      console.error('Upload token player gagal:', err);
      setPreviewTokenUrl('');
      setTokenError(err.message || String(err));
      alert('Gagal mengunggah token: ' + (err.message || err));
    } finally {
      setUploadingToken(false);
      e.target.value = '';
    }
  };

  if (selectedCampaign) {
    const activeCharName = myCampaignCharacter
      ? getCharacterDisplayName(myCampaignCharacter.characters)
      : "Belum dipilih";
    const activeStats = myCampaignCharacter
      ? buildInitialCampaignState(myCampaignCharacter)
      : null;

    return (
      <div className="pl-shell is-ingame">
        <header className="pl-topbar">
          <button
            type="button"
            className="pl-back-btn"
            onClick={() => {
              setIsChangingCharacter(false);
              setSelectedCampaign(null);
            }}
          >
            ← Lobby
          </button>

          <div className="pl-topbar-title">
            <strong>{selectedCampaign.name}</strong>
            <span>{selectedCampaign.system || "D&D 5e"}</span>
          </div>

          <div className="pl-status-pill">
            {stateSaving ? "Menyimpan..." : activeStats ? `HP ${activeStats.hp}/${activeStats.maxHp}` : "IN-GAME"}
          </div>
        </header>

        <nav className="pl-subnav" aria-label="Workspace Campaign">
          <button
            type="button"
            className={campaignWorkspace === "sheet" ? "active" : ""}
            onClick={() => setCampaignWorkspace("sheet")}
          >
            ♟ Sheet
          </button>
          <button
            type="button"
            className={campaignWorkspace === "table" ? "active" : ""}
            onClick={() => setCampaignWorkspace("table")}
          >
            ⚔ Table
          </button>
          <button
            type="button"
            className={campaignWorkspace === "handouts" ? "active" : ""}
            onClick={() => setCampaignWorkspace("handouts")}
          >
            📜 Handouts
          </button>
          <button
            type="button"
            className={campaignWorkspace === "info" ? "active" : ""}
            onClick={() => setCampaignWorkspace("info")}
          >
            👥 Party ({campaignPlayers.length})
          </button>
        </nav>

        <main className="pl-main">
          {campaignWorkspace === "sheet" && (
            <>
              {playersLoading ? (
                <div className="pl-card pl-muted">Memuat karakter campaign...</div>
              ) : myCampaignCharacter && !isChangingCharacter ? (
                <>
                  <div className="pl-char-bar">

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: '2px solid #d4af37',
                  background: '#1e2430',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  color: '#f5d76e',
                  flexShrink: 0,
                }}
              >
                {(previewTokenUrl || myCampaignCharacter?.current_state?.tokenUrl || myCampaignCharacter?.characters?.character_data?.tokenUrl) ? (
                  <img
                    src={(previewTokenUrl || myCampaignCharacter?.current_state?.tokenUrl || myCampaignCharacter?.characters?.character_data?.tokenUrl)}
                    alt={activeCharName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  (activeCharName || '?').slice(0, 2).toUpperCase()
                )}
              </div>
              <label
                style={{
                  cursor: uploadingToken ? 'wait' : 'pointer',
                  padding: '5px 9px',
                  borderRadius: 8,
                  background: 'rgba(212, 175, 55, 0.16)',
                  border: '1px solid rgba(212, 175, 55, 0.45)',
                  color: '#f5d76e',
                  fontSize: 12,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {uploadingToken ? '⏳...' : '📷 Token'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={uploadingToken}
                  onChange={handleUploadPlayerToken}
                />
              </label>
            </div>

                    <div className="pl-char-bar-info">
                      <small>KARAKTER AKTIF</small>
                      <strong>{activeCharName}</strong>
                    </div>
                    {myCharacters.length > 0 && (
                      <button
                        type="button"
                        className="pl-chip-btn"
                        onClick={() => {
                          setSelectedCharacterId(myCampaignCharacter.character_id || myCharacters[0]?.id || "");
                          setCharacterAssignMessage("");
                          setIsChangingCharacter(true);
                        }}
                      >
                        ⇄ Ganti
                      </button>
                    )}
                  </div>

                  {(() => {
                    const st = buildInitialCampaignState(myCampaignCharacter);
                    const chCombat = myCampaignCharacter?.characters?.character_data?.characterData?.combat || {};
                    const curHp = Number(st.hp ?? chCombat.hp ?? 0);
                    const maxHp = Number(st.maxHp ?? chCombat.maxHp ?? 1);
                    const adjustMyHp = (d) => {
                      const next = Math.max(0, Math.min(maxHp, curHp + d));
                      handleUpdateCampaignState({ hp: next });
                    };
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px 10px', marginBottom: '10px', borderRadius: '10px', background: '#111824', border: '1px solid #263244' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#e2e8f0' }}>
                          <span>❤️ HP Meja:</span>
                          <strong style={{ color: curHp <= 0 ? '#f87171' : '#6ee7b7' }}>{curHp}/{maxHp}</strong>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' }}>
                          <button type="button" className="bmb-hud-btn is-dmg" onClick={() => adjustMyHp(-5)}>-5</button>
                          <button type="button" className="bmb-hud-btn is-dmg" onClick={() => adjustMyHp(-1)}>-1</button>
                          <button type="button" className="bmb-hud-btn is-heal" onClick={() => adjustMyHp(1)}>+1</button>
                          <button type="button" className="bmb-hud-btn is-heal" onClick={() => adjustMyHp(5)}>+5</button>
                          <button
                            type="button"
                            className="bmb-hud-btn is-next"
                            onClick={() => handleUpdateCampaignState({ hp: curHp, _forceSync: Date.now() })}
                            title="Kirim status HP terbaru ke DM sekarang"
                          >
                            📡 Sync ke DM
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  <DndCharacterSheet
                    character={myCampaignCharacter.characters}
                    campaignState={myCampaignCharacter.current_state}
                    onUpdateCampaignState={handleUpdateCampaignState}
                    saving={stateSaving}
                    saveMessage={stateSaveMessage}
                  />
                </>
              ) : (
                <div className="pl-card">
                  <div className="pl-card-head">
                    <div>
                      <small>SETUP KARAKTER</small>
                      <h3>{isChangingCharacter ? "Ganti Karakter Aktif" : "Pilih Karakter untuk Meja Ini"}</h3>
                    </div>
                    {isChangingCharacter && (
                      <button
                        type="button"
                        className="pl-chip-btn"
                        onClick={() => setIsChangingCharacter(false)}
                      >
                        Batal
                      </button>
                    )}
                  </div>

                  {myCharacters.length === 0 ? (
                    <div className="pl-inline-empty">
                      <p>Library karakter masih kosong. Import PDF terlebih dahulu.</p>
                      <button
                        type="button"
                        className="pl-btn-gold"
                        onClick={() => {
                          setSelectedCampaign(null);
                          setActiveTab("character");
                        }}
                      >
                        Import Karakter →
                      </button>
                    </div>
                  ) : (
                    <div className="pl-form-row">
                      <select
                        className="pl-input"
                        value={selectedCharacterId || myCharacters[0]?.id || ""}
                        onChange={event => setSelectedCharacterId(event.target.value)}
                      >
                        {myCharacters.map(character => (
                          <option key={character.id} value={character.id}>
                            {getCharacterDisplayName(character)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="pl-btn-gold"
                        disabled={characterAssignLoading}
                        onClick={() =>
                          assignCharacterToCampaign(
                            selectedCampaign,
                            selectedCharacterId || myCharacters[0]?.id || ""
                          )
                        }
                      >
                        {characterAssignLoading ? "Menyimpan..." : "Pakai Karakter"}
                      </button>
                    </div>
                  )}
                  {characterAssignMessage && <p className="pl-notice">{characterAssignMessage}</p>}
                </div>
              )}
            </>
          )}

          {campaignWorkspace === "table" && (
            <div className="pl-stack">
              {myCampaignCharacter && activeStats && (
                <div className="pl-char-bar">
                  <div style={{ width: 38, height: 38, borderRadius: '50%', overflow: 'hidden', border: '2px solid #d4af37', background: '#1e2430', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#f5d76e', flexShrink: 0 }}>{(previewTokenUrl || myCampaignCharacter?.current_state?.tokenUrl || myCampaignCharacter?.characters?.character_data?.tokenUrl) ? (<img src={(previewTokenUrl || myCampaignCharacter?.current_state?.tokenUrl || myCampaignCharacter?.characters?.character_data?.tokenUrl)} alt={activeCharName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />) : (activeCharName || '?').slice(0, 2).toUpperCase()}</div>
                  <div className="pl-char-bar-info">
                    <small>SIAP DI MEJA</small>
                    <strong>
                      {activeCharName} · HP {activeStats.hp}/{activeStats.maxHp} · AC {activeStats.ac}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="pl-chip-btn"
                    onClick={() => setCampaignWorkspace("sheet")}
                  >
                    Sheet →
                  </button>
                </div>
              )}
              {liveVttState && !liveVttState.boardHidden && (liveVttState.mapImageUrl || liveVttState.mapId) ? (
              <div className="pl-card" style={{ padding: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <strong style={{ fontSize: '0.92rem' }}>🗺 {liveVttState.mapName || 'Battle Map'}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><button type="button" className="pl-chip-btn" onClick={() => refreshVttRef.current()} style={{ padding: '2px 7px', fontSize: '0.75rem' }}>↻</button><span className="pl-badge" style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#6ee7b7', border: '1px solid rgba(16, 185, 129, 0.4)' }}>● LIVE</span></div>
                </div>
                <BattleMapBoard
                  key={String(liveVttState.mapId || 'live')}
                  campaignId={selectedCampaign.id}
                  map={{
                    id: liveVttState.mapId,
                    name: liveVttState.mapName || 'Battle Map',
                    image_url: liveVttState.mapImageUrl || '',
                    gridCols: liveVttState.gridCols || 30,
                  }}
                  readOnly={true}
                  allowPlayerMove={true}
                  currentUserId={currentUserId}
                  activeCharacterName={activeCharName}
                  syncedState={liveVttState}
                  onPlayerTokenMove={handlePlayerTokenMove}
                />
              </div>
            ) : (
              <div className="pl-card" style={{ padding: '12px', textAlign: 'center', color: '#94a3b8', fontSize: '0.86rem' }}>
                🗺 DM belum membuka papan Battle Map di sesi ini.
                <div style={{ marginTop: '6px', color: vttFetchError ? '#fca5a5' : '#64748b', fontSize: '0.74rem' }}>
                  {vttFetchError
                    ? 'Error akses: ' + vttFetchError
                    : liveVttState
                      ? (liveVttState.boardHidden ? 'Status: Papan ditutup DM' : 'Status: Data masuk tanpa mapId/URL')
                      : 'Status: vtt_state masih kosong / belum tersimpan di DB'}
                </div>
              </div>
            )}
            <PlayerLiveEncounter campaignId={selectedCampaign.id} />
            </div>
          )}

          {campaignWorkspace === "handouts" && (
            <PlayerHandoutsTab campaignId={selectedCampaign.id} />
          )}

          {campaignWorkspace === "info" && (
            <div className="pl-stack">
              <div className="pl-card">
                <div className="pl-card-head">
                  <div>
                    <small>{selectedCampaign.system || "D&D 5e"}</small>
                    <h3>{selectedCampaign.name}</h3>
                  </div>
                  {selectedCampaign.createdAt && (
                    <span className="pl-badge">
                      {new Date(selectedCampaign.createdAt).toLocaleDateString("id-ID")}
                    </span>
                  )}
                </div>
                <p className="pl-desc">
                  {selectedCampaign.description || "Tidak ada deskripsi campaign."}
                </p>
              </div>

              <div className="pl-section-head">
                <h4>Party Roster ({campaignPlayers.length})</h4>
              </div>

              {playersLoading ? (
                <div className="pl-card pl-muted">Memuat anggota party...</div>
              ) : campaignPlayers.length === 0 ? (
                <div className="pl-card pl-muted">Belum ada pemain di campaign ini.</div>
              ) : (
                <div className="pl-roster-grid">
                  {campaignPlayers.map(player => (
                    <article className="pl-roster-item" key={player.id}>
                      <div>
                        <strong>{player.name}</strong>
                        <span>{player.character || "Belum pilih karakter"}</span>
                      </div>
                      <span className={`pl-dot ${player.character ? "is-ready" : ""}`}>
                        {player.character ? "Siap" : "Pending"}
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // PLAYER LOBBY (TANPA SIDEBAR, PADAT & LANGSUNG AKSI)
  return (
    <div className="pl-shell is-lobby">
      <header className="pl-topbar">
        <button type="button" className="pl-back-btn" onClick={onBack}>
          ← Home
        </button>

        <div className="pl-topbar-title">
          <strong>PLAYER LOBBY</strong>
          <span>{playerProfile.name || "Adventurer"}</span>
        </div>

        <div className="pl-status-pill">● ONLINE</div>
      </header>

      <nav className="pl-lobby-tabs" aria-label="Menu Lobby Player">
        <button
          type="button"
          className={activeTab !== "character" ? "active" : ""}
          onClick={() => setActiveTab("campaigns")}
        >
          ⚔ Campaign ({joinedCampaigns.length})
        </button>
        <button
          type="button"
          className={activeTab === "character" ? "active" : ""}
          onClick={() => setActiveTab("character")}
        >
          ♟ Karakter ({myCharacters.length})
        </button>
      </nav>

      <main className="pl-main">
        {activeTab !== "character" ? (
          <div className="pl-stack">
            <form onSubmit={handleJoinCampaign} className="pl-card">
              <div className="pl-card-head">
                <div>
                  <small>INVITE CODE</small>
                  <h3>Gabung Campaign</h3>
                </div>
              </div>

              <div className="pl-join-grid">
                <input
                  className="pl-input"
                  value={playerName}
                  onChange={event => setPlayerName(event.target.value)}
                  placeholder="Nama pemain..."
                />
                <input
                  className="pl-input pl-code-input"
                  value={inviteCode}
                  onChange={event => setInviteCode(event.target.value)}
                  placeholder="Kode (cth: A7K9PX)"
                />
                <button type="submit" className="pl-btn-gold">
                  Gabung →
                </button>
              </div>

              {joinMessage && <p className="pl-notice">{joinMessage}</p>}
            </form>

            {pendingJoinCampaign && (
              <div className="pl-card is-highlight">
                <div className="pl-card-head">
                  <div>
                    <small>LANGKAH TERAKHIR</small>
                    <h3>Pilih Karakter · {pendingJoinCampaign.name}</h3>
                  </div>
                </div>

                {myCharacters.length === 0 ? (
                  <div className="pl-inline-empty">
                    <p>Belum ada karakter di Library. Import PDF dulu.</p>
                    <button
                      type="button"
                      className="pl-btn-gold"
                      onClick={() => setActiveTab("character")}
                    >
                      Buka Karakter →
                    </button>
                  </div>
                ) : (
                  <div className="pl-form-row">
                    <select
                      className="pl-input"
                      value={selectedCharacterId}
                      onChange={event => setSelectedCharacterId(event.target.value)}
                    >
                      {myCharacters.map(character => (
                        <option key={character.id} value={character.id}>
                          {getCharacterDisplayName(character)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="pl-btn-gold"
                      disabled={characterAssignLoading}
                      onClick={() =>
                        assignCharacterToCampaign(pendingJoinCampaign, selectedCharacterId)
                      }
                    >
                      {characterAssignLoading ? "Menyimpan..." : "Pakai Karakter →"}
                    </button>
                  </div>
                )}

                {characterAssignMessage && <p className="pl-notice">{characterAssignMessage}</p>}
              </div>
            )}

            <div className="pl-section-head">
              <h4>Campaign Aktif ({joinedCampaigns.length})</h4>
            </div>

            {joinedCampaigns.length === 0 ? (
              <div className="pl-card pl-muted">
                Belum tergabung di campaign mana pun. Masukkan kode undangan dari DM di atas.
              </div>
            ) : (
              <div className="pl-campaign-grid">
                {joinedCampaigns.map(campaign => (
                  <article key={campaign.id} className="pl-campaign-tile">
                    <div className="pl-campaign-meta">
                      <span className="pl-badge">{campaign.system || "D&D 5e"}</span>
                    </div>
                    <h3>{campaign.name}</h3>
                    <p>{campaign.description || "Tidak ada deskripsi."}</p>
                    <button
                      type="button"
                      className="pl-btn-enter"
                      onClick={() => {
                        setCampaignWorkspace("sheet");
                        setSelectedCampaign(campaign);
                      }}
                    >
                      <span>Masuk Meja</span>
                      <span>→</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <MyCharacters />
        )}
      </main>
    </div>
  );
}
