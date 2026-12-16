import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./BattleMapBoard.css";

const DEFAULT_GRID_COLS = 24;
const FALLBACK_CELL_PX = 40;
const FEET_PER_CELL = 5;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const normalizeDeg = (deg) => {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
};

const GRID_COLOR_OPTIONS = [
  { id: "contrast", label: "Kontras" },
  { id: "dark", label: "Gelap" },
  { id: "light", label: "Putih" },
  { id: "amber", label: "Emas" },
  { id: "cyan", label: "Cyan" },
  { id: "red", label: "Merah" },
];

const MARKER_PRESETS = [
  { id: "loot", icon: "💎", label: "Loot" },
  { id: "clue", icon: "❓", label: "Cek / Clue" },
  { id: "trap", icon: "⚠️", label: "Jebakan" },
  { id: "pos", icon: "📍", label: "Posisi" },
  { id: "door", icon: "🚪", label: "Pintu" },
  { id: "danger", icon: "⚔️", label: "Bahaya" },
];

function getGridStroke(colorId, opacity) {
  const op = clamp(Number(opacity) || 0.7, 0.15, 1);
  if (colorId === "dark") return `rgba(15, 23, 42, ${op})`;
  if (colorId === "light") return `rgba(255, 255, 255, ${op})`;
  if (colorId === "amber") return `rgba(245, 158, 11, ${op})`;
  if (colorId === "cyan") return `rgba(34, 211, 238, ${op})`;
  if (colorId === "red") return `rgba(239, 68, 68, ${op})`;
  return `rgba(15, 23, 42, ${op})`;
}

function resolveMapUrl(map) {
  if (!map) return "";
  return map.image || map.image_url || map.url || map.publicUrl || map.map_url || "";
}

function buildInitialTokens(players = [], npcs = [], creatures = [], cellSize = FALLBACK_CELL_PX) {
  const list = [];
  players.forEach((p, idx) => {
    const name = p.character_name || p.charName || p.character || p.name || `Player ${idx + 1}`;
    const tokenUrl =
      p.tokenUrl || p.token_url || p.avatarUrl || p.current_state?.tokenUrl ||
      p.characters?.character_data?.tokenUrl || p.campaignCharacter?.current_state?.tokenUrl ||
      p.campaignCharacter?.characters?.character_data?.tokenUrl || "";
    list.push({
      id: `player-${p.id ?? p.character_id ?? idx}`,
      userId: p.userId || p.user_id || p.campaignCharacter?.characters?.user_id || null,
      name,
      kind: "player",
      tokenUrl,
      x: cellSize * (idx * 2 + 1.5),
      y: cellSize * 1.5,
      aoeMode: p.aoeMode || "none",
      aoeRangeFt: p.aoeRangeFt || 15,
      facingDeg: p.facingDeg ?? 0,
      coneAngleDeg: p.coneAngleDeg || 90,
      aoeX: null,
      aoeY: null,
      lightOn: false,
      lightRangeFt: 30,
    });
  });
  npcs.forEach((n, idx) => {
    const name = n.name || n.npc_name || `NPC ${idx + 1}`;
    const tokenUrl = n.token_url || n.tokenUrl || n.avatarUrl || "";
    list.push({
      id: `npc-${n.id ?? n.npc_id ?? idx}`,
      name,
      kind: "npc",
      tokenUrl,
      x: cellSize * (idx * 2 + 1.5),
      y: cellSize * 3.5,
      aoeMode: n.aoeMode || "none",
      aoeRangeFt: n.aoeRangeFt || 15,
      facingDeg: n.facingDeg ?? 0,
      coneAngleDeg: n.coneAngleDeg || 90,
      aoeX: null,
      aoeY: null,
      lightOn: false,
      lightRangeFt: 30,
    });
  });
  creatures.forEach((c, idx) => {
    const name = c.name || c.creature_name || `Creature ${idx + 1}`;
    const tokenUrl = c.token_url || c.tokenUrl || c.avatarUrl || "";
    list.push({
      id: `creature-${c.id ?? c.creature_id ?? idx}`,
      name,
      kind: "creature",
      tokenUrl,
      x: cellSize * (idx * 2 + 1.5),
      y: cellSize * 5.5,
      aoeMode: c.aoeMode || "none",
      aoeRangeFt: c.aoeRangeFt || 15,
      facingDeg: c.facingDeg ?? 180,
      coneAngleDeg: c.coneAngleDeg || 90,
      aoeX: null,
      aoeY: null,
      lightOn: false,
      lightRangeFt: 30,
    });
  });
  return list;
}

function pickInitialSnap(localBoardKey, syncedState, mapId, readOnly) {
  let localSnap = null;
  if (!readOnly) {
    try {
      const raw = localStorage.getItem(localBoardKey);
      if (raw) localSnap = JSON.parse(raw);
    } catch {}
  }
  const isValid = (s) =>
    s && typeof s === "object" && (!s.mapId || !mapId || String(s.mapId) === String(mapId)) &&
    (Array.isArray(s.tokens) || typeof s.gridCols === "number");
  const rOk = isValid(syncedState);
  const lOk = !readOnly && isValid(localSnap);
  if (rOk && lOk) return (localSnap.updatedAt || 0) >= (syncedState.updatedAt || 0) ? localSnap : syncedState;
  if (lOk) return localSnap;
  if (rOk) return syncedState;
  return null;
}

export default function BattleMapBoard({
  encounterHud = null,
  onCombatAction = null,
  campaignId,
  map,
  players = [],
  npcs = [],
  creatures = [],
  onClose,
  readOnly = false,
  allowPlayerMove = false,
  currentUserId = "",
  activeCharacterName = "",
  syncedState = null,
  onStateChange,
  onSaveNow,
  onPlayerTokenMove,
}) {
  const gridPatternId = useId().replace(/:/g, "_");
  const viewportRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  const mapUrl = resolveMapUrl(map);
  const mapTitle = map?.name || map?.title || "Battle Map";
  const initialGridCols = clamp(Number(map?.gridCols || map?.grid_cols || map?.cols || DEFAULT_GRID_COLS), 4, 60);
  const localBoardKey = `hearthhex_vtt_board_${campaignId || "c"}_${map?.id || "default"}`;

  const initSnapRef = useRef(undefined);
  if (initSnapRef.current === undefined) {
    initSnapRef.current = pickInitialSnap(localBoardKey, syncedState, map?.id, readOnly);
  }
  const initSnap = initSnapRef.current;

  const [customGridCols, setCustomGridCols] = useState(() =>
    typeof initSnap?.gridCols === "number" ? clamp(initSnap.gridCols, 4, 60) : initialGridCols
  );
  const [tokenScalePct, setTokenScalePct] = useState(() =>
    typeof initSnap?.tokenScalePct === "number" ? clamp(initSnap.tokenScalePct, 40, 300) : 100
  );
  const [gridColor, setGridColor] = useState(() =>
    typeof initSnap?.gridColor === "string" ? initSnap.gridColor : "contrast"
  );
  const [gridOpacity, setGridOpacity] = useState(() =>
    typeof initSnap?.gridOpacity === "number" ? clamp(initSnap.gridOpacity, 0.15, 1) : 0.7
  );
  const gridCols = clamp(Number(customGridCols) || DEFAULT_GRID_COLS, 4, 60);

  const [stageSize, setStageSize] = useState({ width: 1200, height: 800 });
  const cellPx = Math.max(4, stageSize.width / gridCols);
  const tokenSizePx = Math.max(16, Math.round(cellPx * (tokenScalePct / 100)));

  const [hiddenTokenIds, setHiddenTokenIds] = useState(() =>
    Array.isArray(initSnap?.hiddenTokenIds) ? initSnap.hiddenTokenIds : []
  );
  const [markers, setMarkers] = useState(() =>
    Array.isArray(initSnap?.markers) ? initSnap.markers : []
  );
  const [markerLabelInput, setMarkerLabelInput] = useState("");
  const [markerDefaultHidden, setMarkerDefaultHidden] = useState(true);
  const [markerDrag, setMarkerDrag] = useState(null);

  const [tokens, setTokens] = useState(() =>
    (Array.isArray(initSnap?.tokens) ? ((!readOnly && !encounterHud) ? initSnap.tokens.map((t) => { const { hp, maxHp, statusEffects, isCurrentTurn, ...rest } = t; return rest; }) : initSnap.tokens) : buildInitialTokens(players, npcs, creatures, FALLBACK_CELL_PX))
  );
  const [selectedId, setSelectedId] = useState(() => {
    if (initSnap?.selectedId) return initSnap.selectedId;
    const first = Array.isArray(initSnap?.tokens) ? initSnap.tokens[0] : buildInitialTokens(players, npcs, creatures, FALLBACK_CELL_PX)[0];
    return first ? first.id : null;
  });

  const [fitZoom, setFitZoom] = useState(1);
  const [zoomPercent, setZoomPercent] = useState(0);
  const [lockPan, setLockPan] = useState(true);
  const [aoeDrag, setAoeDrag] = useState(null);
  const [panDrag, setPanDrag] = useState(null);
  const [activeDockTab, setActiveDockTab] = useState(null);
  const [showGrid, setShowGrid] = useState(() => (typeof initSnap?.showGrid === "boolean" ? initSnap.showGrid : true));
  const [snapGrid, setSnapGrid] = useState(() => (typeof initSnap?.snapGrid === "boolean" ? initSnap.snapGrid : true));
  const [fogEnabled, setFogEnabled] = useState(() => (typeof initSnap?.fogEnabled === "boolean" ? initSnap.fogEnabled : false));
  const [lightEnabled, setLightEnabled] = useState(() => (typeof initSnap?.lightEnabled === "boolean" ? initSnap.lightEnabled : false));
  const [lightRangeFt, setLightRangeFt] = useState(() => (typeof initSnap?.lightRangeFt === "number" ? initSnap.lightRangeFt : 30));
  const [fogDarkness, setFogDarkness] = useState(() => (typeof initSnap?.fogDarkness === "number" ? initSnap.fogDarkness : 0.65));
  const [dragState, setDragState] = useState(null);
  const [saveFeedback, setSaveFeedback] = useState("");
  const zoom = fitZoom * (1 + zoomPercent / 100);
  const baseFitH = Math.max(1, Math.round(stageSize.height * fitZoom));
  const scaledW = Math.max(1, Math.round(stageSize.width * zoom));
  const scaledH = Math.max(1, Math.round(stageSize.height * zoom));

  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => { onStateChangeRef.current = onStateChange; }, [onStateChange]);
  const onSaveNowRef = useRef(onSaveNow);
  useEffect(() => { onSaveNowRef.current = onSaveNow; }, [onSaveNow]);
  const onPlayerTokenMoveRef = useRef(onPlayerTokenMove);
  useEffect(() => { onPlayerTokenMoveRef.current = onPlayerTokenMove; }, [onPlayerTokenMove]);

  const hasSavedTokenPosRef = useRef(
    Boolean(initSnap && Array.isArray(initSnap.tokens) && (initSnap.tokens.length > 0 || (initSnap.hiddenTokenIds || []).length > 0))
  );
  const savedTokensMapRef = useRef(
    (() => {
      const m = new Map();
      if (Array.isArray(initSnap?.tokens)) initSnap.tokens.forEach((t) => m.set(t.id, (!readOnly && !encounterHud) ? (() => { const { hp, maxHp, statusEffects, isCurrentTurn, ...rest } = t; return rest; })() : t));
      return m;
    })()
  );
  const skipSyncEmitRef = useRef(false);
  const lastPlayerMovedAtRef = useRef(0);
  const lastCombatSyncedAtRef = useRef(0);
  const prevTurnTokenIdRef = useRef(null);

  useEffect(() => {
    if (readOnly) return;
    const turnTok = tokens.find((t) => t.isCurrentTurn);
    const nextTurnTokId = turnTok?.id || null;
    if (nextTurnTokId && nextTurnTokId !== prevTurnTokenIdRef.current) {
      setSelectedId(nextTurnTokId);
    }
    prevTurnTokenIdRef.current = nextTurnTokId;
  }, [tokens, readOnly]);

  const buildSnapshot = useCallback(() => ({
    mapId: map?.id ?? null,
    mapName: mapTitle,
    mapImageUrl: mapUrl,
    gridCols,
    tokenScalePct,
    gridColor,
    gridOpacity,
    showGrid,
    snapGrid,
    fogEnabled,
    lightEnabled,
    lightRangeFt,
    fogDarkness,
    selectedId,
    hiddenTokenIds,
    markers,
    tokens,
    updatedAt: Date.now(),
  }), [
    map?.id, mapTitle, mapUrl, gridCols, tokenScalePct, gridColor, gridOpacity,
    showGrid, snapGrid, fogEnabled, lightEnabled, lightRangeFt, fogDarkness,
    selectedId, hiddenTokenIds, markers, tokens,
  ]);

  const applyBoardSnapshot = useCallback((snap) => {
    if (!snap || typeof snap !== "object") return;
    skipSyncEmitRef.current = true;
    const hiddenSet = new Set(Array.isArray(snap.hiddenTokenIds) ? snap.hiddenTokenIds : []);
    setHiddenTokenIds(Array.from(hiddenSet));
    if (Array.isArray(snap.markers)) setMarkers(snap.markers);
    if (Array.isArray(snap.tokens)) {
      if (snap.encounterHud === null) {
        snap = {
          ...snap,
          tokens: snap.tokens.map((t) => {
            const { hp, maxHp, statusEffects, isCurrentTurn, ...rest } = t;
            return rest;
          }),
        };
      }
      const m = new Map();
      snap.tokens.forEach((t) => m.set(t.id, t));
      savedTokensMapRef.current = m;
      setTokens(snap.tokens);
      hasSavedTokenPosRef.current = true;
    }
    if (typeof snap.gridCols === "number") setCustomGridCols(clamp(snap.gridCols, 4, 60));
    if (typeof snap.tokenScalePct === "number") setTokenScalePct(clamp(snap.tokenScalePct, 40, 300));
    if (typeof snap.gridColor === "string") setGridColor(snap.gridColor);
    if (typeof snap.gridOpacity === "number") setGridOpacity(clamp(snap.gridOpacity, 0.15, 1));
    if (typeof snap.showGrid === "boolean") setShowGrid(snap.showGrid);
    if (typeof snap.snapGrid === "boolean") setSnapGrid(snap.snapGrid);
    if (typeof snap.fogEnabled === "boolean") setFogEnabled(snap.fogEnabled);
    if (typeof snap.lightEnabled === "boolean") setLightEnabled(snap.lightEnabled);
    if (typeof snap.lightRangeFt === "number") setLightRangeFt(snap.lightRangeFt);
    if (typeof snap.fogDarkness === "number") setFogDarkness(snap.fogDarkness);
    if (snap.selectedId) setSelectedId(snap.selectedId);
    setTimeout(() => { skipSyncEmitRef.current = false; }, 40);
  }, []);

  useEffect(() => {
    if (!encounterHud) {
      const strip = (t) => {
        const { hp, maxHp, statusEffects, isCurrentTurn, ...rest } = t;
        return rest;
      };
      if (savedTokensMapRef.current.size > 0) {
        savedTokensMapRef.current.forEach((val, key) => {
          savedTokensMapRef.current.set(key, strip(val));
        });
      }
      setTokens((prev) => {
        let changed = false;
        const cleaned = prev.map((t) => {
          if (typeof t.hp === "number" || typeof t.maxHp === "number" || t.isCurrentTurn || (Array.isArray(t.statusEffects) && t.statusEffects.length > 0)) {
            changed = true;
            return strip(t);
          }
          return t;
        });
        if (changed && !readOnly) {
          try {
            const raw = localStorage.getItem(localBoardKey);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed && Array.isArray(parsed.tokens)) {
                parsed.tokens = parsed.tokens.map(strip);
                parsed.encounterHud = null;
                parsed.updatedAt = Date.now();
                localStorage.setItem(localBoardKey, JSON.stringify(parsed));
              }
            }
          } catch {}
        }
        return changed ? cleaned : prev;
      });
    }
  }, [encounterHud, readOnly, localBoardKey]);

  useEffect(() => {
    if (!syncedState || typeof syncedState !== "object") return;
    if (syncedState.mapId && map?.id && String(syncedState.mapId) !== String(map.id)) return;
    if (readOnly) {
        applyBoardSnapshot(syncedState);
        return;
      }
      if (!hasSavedTokenPosRef.current && Array.isArray(syncedState.tokens) && syncedState.tokens.length > 0) {
        applyBoardSnapshot(syncedState);
        return;
      }
    if (syncedState._combatSyncedAt && syncedState._combatSyncedAt > lastCombatSyncedAtRef.current && Array.isArray(syncedState.tokens)) {
      lastCombatSyncedAtRef.current = syncedState._combatSyncedAt;
      const combatMap = new Map(syncedState.tokens.map((t) => [t.id, t]));
      skipSyncEmitRef.current = true;
      setTokens((prev) => {
        const next = prev.map((t) => {
          const c = combatMap.get(t.id);
          if (!c || typeof c.hp !== "number") {
            const { hp, maxHp, statusEffects, isCurrentTurn, ...rest } = t;
            return rest;
          }
          return {
            ...t,
            hp: c.hp,
            maxHp: c.maxHp,
            statusEffects: Array.isArray(c.statusEffects) ? c.statusEffects : [],
            isCurrentTurn: Boolean(c.isCurrentTurn),
          };
        });
        const m = new Map();
        next.forEach((t) => m.set(t.id, t));
        savedTokensMapRef.current = m;
        return next;
      });
      setTimeout(() => { skipSyncEmitRef.current = false; }, 40);
    }
    if (syncedState._playerMovedAt && syncedState._playerMovedAt > lastPlayerMovedAtRef.current && Array.isArray(syncedState.tokens)) {
      lastPlayerMovedAtRef.current = syncedState._playerMovedAt;
      const incomingMap = new Map(syncedState.tokens.map((t) => [t.id, t]));
      skipSyncEmitRef.current = true;
      setTokens((prev) => {
        const next = prev.map((t) => {
          const inc = incomingMap.get(t.id);
          if (!inc || t.kind !== "player") return t;
          return {
            ...t,
            x: typeof inc.x === "number" ? inc.x : t.x,
            y: typeof inc.y === "number" ? inc.y : t.y,
            facingDeg: typeof inc.facingDeg === "number" ? inc.facingDeg : t.facingDeg,
            aoeX: inc.aoeX ?? t.aoeX,
            aoeY: inc.aoeY ?? t.aoeY,
          };
        });
        const m = new Map();
        next.forEach((t) => m.set(t.id, t));
        savedTokensMapRef.current = m;
        hasSavedTokenPosRef.current = true;
        return next;
      });
      setTimeout(() => { skipSyncEmitRef.current = false; }, 40);
    }
  }, [syncedState, map?.id, readOnly, applyBoardSnapshot]);

  useEffect(() => {
    if (readOnly) return;
    if (skipSyncEmitRef.current) return;
    const snapshot = buildSnapshot();
    if (hasSavedTokenPosRef.current || !mapUrl || tokens.length > 0 || hiddenTokenIds.length > 0 || markers.length > 0) {
      try { localStorage.setItem(localBoardKey, JSON.stringify(snapshot)); } catch {}
    }
    if (typeof onStateChangeRef.current !== "function") return;
    const timer = setTimeout(() => {
      onStateChangeRef.current?.(snapshot);
    }, 80);
    return () => clearTimeout(timer);
  }, [readOnly, localBoardKey, mapUrl, tokens, hiddenTokenIds, markers, buildSnapshot]);

  const handleManualSave = async () => {
    if (readOnly) return;
    const snapshot = buildSnapshot();
    hasSavedTokenPosRef.current = true;
    try { localStorage.setItem(localBoardKey, JSON.stringify(snapshot)); } catch {}
    setSaveFeedback("Menyimpan...");
    try {
      if (typeof onSaveNowRef.current === "function") await onSaveNowRef.current(snapshot);
      else if (typeof onStateChangeRef.current === "function") await onStateChangeRef.current(snapshot);
      setSaveFeedback("Tersimpan!");
    } catch {
      setSaveFeedback("Gagal!");
    }
    setTimeout(() => setSaveFeedback(""), 2200);
  };

  useEffect(() => {
    if (readOnly) return;
    if (players.length === 0 && npcs.length === 0 && creatures.length === 0) return;
    const incoming = buildInitialTokens(players, npcs, creatures, cellPx);
    setTokens((prev) => {
      const prevMap = new Map(prev.map((t) => [t.id, t]));
      const savedMap = savedTokensMapRef.current;
      const hiddenSet = new Set(hiddenTokenIds);
      const tempPrev = prev.filter((t) => t.kind === "temp" && !hiddenSet.has(t.id));
      const tempSaved = Array.from(savedMap.values()).filter((t) => t.kind === "temp" && !prevMap.has(t.id) && !hiddenSet.has(t.id));
      const merged = incoming
        .filter((item) => !hiddenSet.has(item.id))
        .map((item) => {
          const existing = prevMap.get(item.id) || savedMap.get(item.id);
          return existing ? { ...existing, name: item.name, tokenUrl: item.tokenUrl, userId: item.userId || existing.userId || null } : item;
        });
      return [...merged, ...tempPrev, ...tempSaved];
    });
  }, [players, npcs, creatures, cellPx, readOnly, hiddenTokenIds]);

  useEffect(() => {
    if (mapUrl) return;
    const vpW = viewportRef.current?.clientWidth || 360;
    const blankW = Math.max(280, Math.min(vpW, 960));
    const blankH = Math.round(blankW * 0.65);
    setStageSize({ width: blankW, height: blankH });
    setFitZoom(clamp(vpW / blankW, 0.05, 5));
    setZoomPercent(0);
  }, [map?.id, mapUrl]);

  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const recalcFit = () => {
      const vpW = vp.clientWidth;
      if (vpW > 0 && stageSize.width > 0) setFitZoom(clamp(vpW / stageSize.width, 0.05, 5));
    };
    recalcFit();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(recalcFit);
      observer.observe(vp);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", recalcFit);
    return () => window.removeEventListener("resize", recalcFit);
  }, [stageSize.width]);

  const clampScrollBounds = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (zoomPercent === 0) {
      if (vp.scrollLeft !== 0) vp.scrollLeft = 0;
      if (vp.scrollTop !== 0) vp.scrollTop = 0;
      return;
    }
    const maxLeft = Math.max(0, scaledW - vp.clientWidth);
    const maxTop = Math.max(0, scaledH - vp.clientHeight);
    const clampedLeft = clamp(vp.scrollLeft, 0, maxLeft);
    const clampedTop = clamp(vp.scrollTop, 0, maxTop);
    if (Math.abs(vp.scrollLeft - clampedLeft) > 0.5) vp.scrollLeft = clampedLeft;
    if (Math.abs(vp.scrollTop - clampedTop) > 0.5) vp.scrollTop = clampedTop;
  }, [scaledW, scaledH, zoomPercent]);

  useLayoutEffect(() => { clampScrollBounds(); }, [clampScrollBounds, baseFitH]);

  const snapFiveFt = useCallback(
    (px) => {
      if (!snapGrid) return Math.round(px);
      const cellIdx = Math.floor(px / cellPx);
      return Math.round((cellIdx + 0.5) * cellPx);
    },
    [snapGrid, cellPx]
  );

  const isOwnPlayerToken = useCallback((t) => {
    if (!t || t.kind !== "player") return false;
    if (currentUserId && t.userId) return String(t.userId) === String(currentUserId);
    if (activeCharacterName && t.name) return t.name.trim().toLowerCase() === activeCharacterName.trim().toLowerCase();
    return true;
  }, [currentUserId, activeCharacterName]);

  const canDragToken = useCallback((t) => {
    if (!t) return false;
    if (!readOnly) return t.kind !== "player";
    return allowPlayerMove && isOwnPlayerToken(t);
  }, [readOnly, allowPlayerMove, isOwnPlayerToken]);

  const ownPlayerToken = readOnly ? (tokens.find((t) => isOwnPlayerToken(t)) || null) : null;
  const selectedToken = tokens.find((t) => t.id === selectedId) || tokens[0] || null;
  const controlToken = readOnly ? ownPlayerToken : selectedToken;

  const updateControlToken = useCallback(
    (patch, emitToPlayerSync = true) => {
      if (!controlToken) return;
      const targetId = controlToken.id;
      setTokens((prev) => prev.map((t) => (t.id === targetId ? { ...t, ...patch } : t)));
      if (readOnly && allowPlayerMove && emitToPlayerSync) {
        onPlayerTokenMoveRef.current?.({
          tokenId: targetId,
          patch,
          mapId: map?.id ?? null,
          updatedAt: Date.now(),
        });
      }
    },
    [controlToken, readOnly, allowPlayerMove, map?.id]
  );
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = stageSize.width;
    canvas.height = stageSize.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const lightSources = [];
    if (lightEnabled) {
      const origin = selectedToken || { x: cellPx * 3, y: cellPx * 3 };
      lightSources.push({ x: origin.x, y: origin.y, rangeFt: lightRangeFt });
    }
    tokens.forEach((t) => {
      if (t.lightOn && (t.lightRangeFt || 0) > 0) {
        lightSources.push({ x: t.x, y: t.y, rangeFt: t.lightRangeFt || 30 });
      }
    });

    if (fogEnabled || lightSources.length > 0) {
      if (fogEnabled) {
        ctx.fillStyle = `rgba(10, 10, 12, ${clamp(fogDarkness, 0, 0.95)})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        lightSources.forEach((src) => {
          const rPx = (src.rangeFt / FEET_PER_CELL) * cellPx;
          if (rPx <= 0) return;
          ctx.save();
          ctx.globalCompositeOperation = "destination-out";
          ctx.beginPath();
          ctx.arc(src.x, src.y, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
      lightSources.forEach((src) => {
        const rPx = (src.rangeFt / FEET_PER_CELL) * cellPx;
        if (rPx <= 0) return;
        ctx.save();
        const grad = ctx.createRadialGradient(src.x, src.y, Math.max(2, rPx * 0.1), src.x, src.y, rPx);
        grad.addColorStop(0, "rgba(251, 191, 36, 0.30)");
        grad.addColorStop(0.65, "rgba(245, 158, 11, 0.14)");
        grad.addColorStop(1, "rgba(217, 119, 6, 0.04)");
        ctx.beginPath();
        ctx.arc(src.x, src.y, rPx, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "rgba(217, 119, 6, 0.85)";
        ctx.lineWidth = Math.max(1.5, 2 / Math.max(0.08, zoom));
        ctx.stroke();
        ctx.restore();
      });
    }

    tokens.forEach((token) => {
      const mode = token.aoeMode || "none";
      if (mode === "none") return;
      const rangeFt = clamp(token.aoeRangeFt || 15, 5, 120);
      const lenPx = (rangeFt / FEET_PER_CELL) * cellPx;
      const dirRad = ((token.facingDeg ?? 0) * Math.PI) / 180;
      const isPlayer = token.kind === "player";
      ctx.save();
      ctx.strokeStyle = isPlayer ? "rgba(217, 119, 6, 0.95)" : "rgba(220, 38, 38, 0.95)";
      ctx.fillStyle = isPlayer ? "rgba(245, 158, 11, 0.26)" : "rgba(239, 68, 68, 0.26)";
      ctx.lineWidth = Math.max(1.5, (token.id === controlToken?.id ? 2.5 : 1.75) / Math.max(0.08, zoom));

      if (mode === "area") {
        const cx = typeof token.aoeX === "number" ? token.aoeX : token.x;
        const cy = typeof token.aoeY === "number" ? token.aoeY : token.y;
        ctx.beginPath();
        ctx.arc(cx, cy, lenPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([6, 4]);
        ctx.stroke();
      } else if (mode === "cone") {
        const halfCone = (((token.coneAngleDeg || 90) / 2) * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(token.x, token.y);
        ctx.arc(token.x, token.y, lenPx, dirRad - halfCone, dirRad + halfCone);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (mode === "line") {
        const halfWidthPx = cellPx / 2;
        const perpRad = dirRad + Math.PI / 2;
        const dx = Math.cos(dirRad) * lenPx;
        const dy = Math.sin(dirRad) * lenPx;
        const px = Math.cos(perpRad) * halfWidthPx;
        const py = Math.sin(perpRad) * halfWidthPx;
        ctx.beginPath();
        ctx.moveTo(token.x - px, token.y - py);
        ctx.lineTo(token.x + px, token.y + py);
        ctx.lineTo(token.x + dx + px, token.y + dy + py);
        ctx.lineTo(token.x + dx - px, token.y + dy - py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });
  }, [stageSize, cellPx, zoom, fogEnabled, lightEnabled, fogDarkness, selectedToken, controlToken, lightRangeFt, tokens]);

  const lastMovedPatchRef = useRef(null);

  const updateTokenAoeFromPointer = useCallback(
    (clientX, clientY, dragInfo) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const px = clamp((clientX - rect.left) / zoom, 0, stageSize.width);
      const py = clamp((clientY - rect.top) / zoom, 0, stageSize.height);
      setTokens((prev) =>
        prev.map((token) => {
          if (token.id !== dragInfo.tokenId) return token;
          if (dragInfo.part === "center") {
            const nx = Math.round(px);
            const ny = Math.round(py);
            lastMovedPatchRef.current = { tokenId: token.id, patch: { aoeX: nx, aoeY: ny } };
            return { ...token, aoeX: nx, aoeY: ny };
          }
          const ox = dragInfo.part === "edge" && typeof token.aoeX === "number" ? token.aoeX : token.x;
          const oy = dragInfo.part === "edge" && typeof token.aoeY === "number" ? token.aoeY : token.y;
          const dx = px - ox;
          const dy = py - oy;
          const deg = Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI));
          const distPx = Math.hypot(dx, dy);
          const snappedFt = clamp(Math.round(((distPx / cellPx) * FEET_PER_CELL) / 5) * 5, 5, 120);
          if (dragInfo.part === "edge") {
            lastMovedPatchRef.current = { tokenId: token.id, patch: { aoeRangeFt: snappedFt } };
            return { ...token, aoeRangeFt: snappedFt };
          }
          lastMovedPatchRef.current = { tokenId: token.id, patch: { facingDeg: deg, aoeRangeFt: snappedFt } };
          return { ...token, facingDeg: deg, aoeRangeFt: snappedFt };
        })
      );
    },
    [zoom, cellPx, stageSize.width, stageSize.height]
  );

  useEffect(() => {
    if (!dragState && !aoeDrag && !panDrag && !markerDrag) return undefined;
    const handlePointerMove = (e) => {
      if (panDrag) {
        const vp = viewportRef.current;
        if (!vp) return;
        const dx = e.clientX - panDrag.startX;
        const dy = e.clientY - panDrag.startY;
        const maxLeft = Math.max(0, scaledW - vp.clientWidth);
        const maxTop = Math.max(0, scaledH - vp.clientHeight);
        vp.scrollLeft = clamp(panDrag.startScrollLeft - dx, 0, maxLeft);
        vp.scrollTop = clamp(panDrag.startScrollTop - dy, 0, maxTop);
        return;
      }
      if (markerDrag) {
        const rect = stageRef.current?.getBoundingClientRect();
        if (!rect) return;
        const nx = clamp(Math.round((e.clientX - rect.left) / zoom - markerDrag.offsetX), 12, stageSize.width - 12);
        const ny = clamp(Math.round((e.clientY - rect.top) / zoom - markerDrag.offsetY), 20, stageSize.height - 12);
        setMarkers((prev) => prev.map((mk) => (mk.id === markerDrag.id ? { ...mk, x: nx, y: ny } : mk)));
        return;
      }
      if (dragState) {
        const rect = stageRef.current?.getBoundingClientRect();
        if (!rect) return;
        const rawX = (e.clientX - rect.left) / zoom - dragState.offsetX;
        const rawY = (e.clientY - rect.top) / zoom - dragState.offsetY;
        const pad = Math.max(8, tokenSizePx * 0.4);
        const nextX = clamp(snapFiveFt(rawX), pad, stageSize.width - pad);
        const nextY = clamp(snapFiveFt(rawY), pad, stageSize.height - pad);
        lastMovedPatchRef.current = { tokenId: dragState.id, patch: { x: nextX, y: nextY } };
        setTokens((prev) => prev.map((t) => (t.id === dragState.id ? { ...t, x: nextX, y: nextY } : t)));
        return;
      }
      if (aoeDrag) updateTokenAoeFromPointer(e.clientX, e.clientY, aoeDrag);
    };
    const handlePointerUp = () => {
      if (dragState || aoeDrag) {
        const moved = lastMovedPatchRef.current;
        if (readOnly && allowPlayerMove && moved) {
          onPlayerTokenMoveRef.current?.({
            tokenId: moved.tokenId,
            ...moved.patch,
            patch: moved.patch,
            mapId: map?.id ?? null,
            updatedAt: Date.now(),
          });
        }
        lastMovedPatchRef.current = null;
        if (dragState) setDragState(null);
        if (aoeDrag) setAoeDrag(null);
      }
      if (markerDrag) setMarkerDrag(null);
      if (panDrag) setPanDrag(null);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [
    dragState, aoeDrag, panDrag, markerDrag, scaledW, scaledH, zoom,
    stageSize.width, stageSize.height, tokenSizePx, snapFiveFt,
    updateTokenAoeFromPointer, readOnly, allowPlayerMove, map?.id,
  ]);
  const handleTokenPointerDown = (e, token) => {
    if (!canDragToken(token)) {
      if (!readOnly) setSelectedId(token.id);
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (!readOnly) setSelectedId(token.id);
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDragState({
      id: token.id,
      offsetX: (e.clientX - rect.left) / zoom - token.x,
      offsetY: (e.clientY - rect.top) / zoom - token.y,
    });
  };

  const canControlAoe = useCallback((token) => {
    if (!token) return false;
    if (!readOnly) return true;
    return allowPlayerMove && isOwnPlayerToken(token);
  }, [readOnly, allowPlayerMove, isOwnPlayerToken]);

  const handleAoeHandlePointerDown = (e, token, part = "tip") => {
    if (!canControlAoe(token)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (!readOnly) setSelectedId(token.id);
    const info = { tokenId: token.id, part };
    setAoeDrag(info);
    updateTokenAoeFromPointer(e.clientX, e.clientY, info);
  };

  const handleMarkerPointerDown = (e, mk) => {
    if (readOnly) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMarkerDrag({
      id: mk.id,
      offsetX: (e.clientX - rect.left) / zoom - mk.x,
      offsetY: (e.clientY - rect.top) / zoom - mk.y,
    });
  };

  const isInteractionLocked = Boolean(dragState || aoeDrag || markerDrag);
  const effectiveLockPan = lockPan || zoomPercent === 0 || isInteractionLocked;

  const handleStagePointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (dragState || aoeDrag || markerDrag) return;
    if (!effectiveLockPan) {
      const vp = viewportRef.current;
      if (!vp) return;
      e.preventDefault();
      setPanDrag({
        startX: e.clientX, startY: e.clientY,
        startScrollLeft: vp.scrollLeft, startScrollTop: vp.scrollTop,
      });
      return;
    }
    if (controlToken && (controlToken.aoeMode || "none") !== "none" && canControlAoe(controlToken)) {
      const mode = controlToken.aoeMode;
      const info = { tokenId: controlToken.id, part: mode === "area" ? "center" : "tip" };
      setAoeDrag(info);
      updateTokenAoeFromPointer(e.clientX, e.clientY, info);
    }
  };

  const handleDeleteSelectedToken = () => {
    if (!selectedToken) return;
    const delId = selectedToken.id;
    hasSavedTokenPosRef.current = true;
    savedTokensMapRef.current.delete(delId);
    setHiddenTokenIds((prev) => (prev.includes(delId) ? prev : [...prev, delId]));
    setTokens((prev) => {
      const next = prev.filter((t) => t.id !== delId);
      setSelectedId(next[0]?.id ?? null);
      return next;
    });
  };

  const handleRestoreHiddenTokens = () => setHiddenTokenIds([]);

  const handleAddMarker = (preset) => {
    const vp = viewportRef.current;
    const cx = vp ? (vp.scrollLeft + vp.clientWidth / 2) / zoom : stageSize.width / 2;
    const cy = vp ? (vp.scrollTop + vp.clientHeight / 2) / zoom : stageSize.height / 2;
    const label = markerLabelInput.trim() || preset.label;
    const newMk = {
      id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      icon: preset.icon,
      label,
      x: clamp(Math.round(cx), 16, stageSize.width - 16),
      y: clamp(Math.round(cy), 24, stageSize.height - 16),
      visibleToPlayers: !markerDefaultHidden,
    };
    setMarkers((prev) => [...prev, newMk]);
    setMarkerLabelInput("");
  };

  const toggleMarkerVisibility = (id) => {
    setMarkers((prev) => prev.map((m) => (m.id === id ? { ...m, visibleToPlayers: !m.visibleToPlayers } : m)));
  };

  const deleteMarker = (id) => {
    setMarkers((prev) => prev.filter((m) => m.id !== id));
  };

  const visibleMarkers = readOnly ? markers.filter((m) => m.visibleToPlayers) : markers;

  const ctrlAoeMode = controlToken?.aoeMode || "none";
  const ctrlAoeRangeFt = controlToken?.aoeRangeFt || 15;
  const ctrlFacingDeg = controlToken?.facingDeg ?? 0;
  const ctrlConeAngleDeg = controlToken?.coneAngleDeg || 90;
  const ctrlLightOn = Boolean(controlToken?.lightOn);
  const ctrlLightRangeFt = controlToken?.lightRangeFt || 30;

  const playerTokens = tokens.filter((t) => t.kind === "player");
  const npcTokens = tokens.filter((t) => t.kind === "npc");
  const creatureTokens = tokens.filter((t) => t.kind === "creature");
  const tempTokens = tokens.filter((t) => t.kind === "temp");

  const gridStrokeW = Math.max(1, 1.35 / Math.max(0.05, zoom));
  const tokenBorderW = clamp(2 / Math.max(0.08, zoom), 1.5, 14);
  const labelScale = clamp(1 / Math.max(0.09, zoom), 1, 9);
  const toggleDockTab = (tabId) => setActiveDockTab((prev) => (prev === tabId ? null : tabId));

  return (
    <div className="bmb-shell">
      <div className="bmb-toolbar">
        <h3 className="bmb-toolbar-title">{mapTitle}</h3>
        <div className="bmb-controls">
          <div className="bmb-zoom-group">
            <button type="button" className="bmb-chip-btn" disabled={zoomPercent <= 0} onClick={() => setZoomPercent((zp) => clamp(zp - 25, 0, 300))}>-</button>
            <button type="button" className="bmb-chip-btn" onClick={() => setZoomPercent(0)} title="Reset Fit">{zoomPercent === 0 ? "Fit" : `${zoomPercent}%`}</button>
            <button type="button" className="bmb-chip-btn" disabled={zoomPercent >= 300} onClick={() => setZoomPercent((zp) => clamp(zp + 25, 0, 300))}>+</button>
          </div>
          <button type="button" className={`bmb-chip-btn ${!effectiveLockPan ? "is-active" : ""}`} onClick={() => setLockPan((v) => !v)}>
            {lockPan ? "Token" : "Geser"}
          </button>
          {!readOnly && (
            <button type="button" className="bmb-chip-btn is-active" onClick={handleManualSave} style={{ borderColor: "rgba(16,185,129,0.7)", background: "rgba(16,185,129,0.2)", color: "#6ee7b7" }}>
              {saveFeedback || "💾 Simpan"}
            </button>
          )}
          {onClose && <button type="button" className="bmb-chip-btn" onClick={onClose}>Tutup</button>}
        </div>
      </div>
      {(() => {
        const activeTurnToken = tokens.find((t) => t.isCurrentTurn);
        const hudInfo = readOnly ? (syncedState?.encounterHud ?? encounterHud ?? null) : encounterHud;
        const turnLabel = activeTurnToken?.name || hudInfo?.turnName || "";
        const roundNum = hudInfo?.round || 1;
        if (!hudInfo && !turnLabel && !(selectedToken && typeof selectedToken.hp === "number")) return null;
        return (
          <div className="bmb-combat-hud">
            <div className="bmb-combat-hud-left">
              <span className="bmb-hud-round">R{roundNum}</span>
              <span className="bmb-hud-turn">
                Giliran: <strong>{turnLabel || "Belum mulai"}</strong>
              </span>
            </div>
            {!readOnly && onCombatAction && (
              <div className="bmb-combat-hud-actions">
                {selectedToken && selectedToken.kind !== "player" && typeof selectedToken.hp === "number" && (
                  <div className="bmb-hud-hp-group">
                    <span className="bmb-hud-hp-name">{selectedToken.name} ({selectedToken.hp}/{selectedToken.maxHp})</span>
                    <button type="button" className="bmb-hud-btn is-dmg" onClick={() => onCombatAction({ type: "adjust_hp", token: selectedToken, delta: -5 })}>-5</button>
                    <button type="button" className="bmb-hud-btn is-dmg" onClick={() => onCombatAction({ type: "adjust_hp", token: selectedToken, delta: -1 })}>-1</button>
                    <button type="button" className="bmb-hud-btn is-heal" onClick={() => onCombatAction({ type: "adjust_hp", token: selectedToken, delta: 1 })}>+1</button>
                    <button type="button" className="bmb-hud-btn is-heal" onClick={() => onCombatAction({ type: "adjust_hp", token: selectedToken, delta: 5 })}>+5</button>
                  </div>
                )}
                <button type="button" className="bmb-hud-btn is-next" onClick={() => onCombatAction({ type: "next_turn" })}>
                  Giliran →
                </button>
              </div>
            )}
          </div>
        );
      })()}

      <div
        ref={viewportRef}
        className="bmb-viewport"
        onScroll={clampScrollBounds}
        style={{
          height: `${Math.min(scaledH, Math.max(baseFitH, 220))}px`,
          maxHeight: "65vh",
          minHeight: "180px",
          overflow: !effectiveLockPan ? "auto" : "hidden",
          touchAction: effectiveLockPan ? "none" : "pan-x pan-y",
          cursor: !effectiveLockPan ? (panDrag ? "grabbing" : "grab") : "default",
        }}
      >
        <div style={{ width: `${scaledW}px`, height: `${scaledH}px`, position: "relative", overflow: "hidden" }}>
          <div
            ref={stageRef}
            className="bmb-stage"
            style={{ width: `${stageSize.width}px`, height: `${stageSize.height}px`, transform: `scale(${zoom})`, transformOrigin: "top left" }}
            onPointerDown={handleStagePointerDown}
          >
            {mapUrl && (
              <img
                src={mapUrl} alt={mapTitle} className="bmb-map-img" draggable={false}
                onLoad={(e) => {
                  const natW = e.currentTarget.naturalWidth || 1200;
                  const natH = e.currentTarget.naturalHeight || 800;
                  const nextCellPx = Math.max(4, natW / gridCols);
                  setStageSize({ width: natW, height: natH });
                  if (!readOnly && !hasSavedTokenPosRef.current) {
                    hasSavedTokenPosRef.current = true;
                    setTokens((prev) => {
                      const pIdx = { player: 0, npc: 0, creature: 0, temp: 0 };
                      return prev.map((t) => {
                        const idx = pIdx[t.kind] || 0;
                        pIdx[t.kind] = idx + 1;
                        const row = t.kind === "player" ? 2 : t.kind === "npc" ? 4 : 6;
                        return { ...t, x: clamp((idx * 2 + 1.5) * nextCellPx, nextCellPx * 0.5, natW - nextCellPx * 0.5), y: clamp(row * nextCellPx, nextCellPx * 0.5, natH - nextCellPx * 0.5) };
                      });
                    });
                  }
                  requestAnimationFrame(() => {
                    const vpW = viewportRef.current?.clientWidth || window.innerWidth - 48;
                    setFitZoom(clamp(vpW / natW, 0.05, 5));
                    setZoomPercent(0);
                    if (viewportRef.current) { viewportRef.current.scrollLeft = 0; viewportRef.current.scrollTop = 0; }
                  });
                }}
              />
            )}

            {showGrid && (
              <svg className="bmb-grid-overlay" viewBox={`0 0 ${stageSize.width} ${stageSize.height}`} preserveAspectRatio="none">
                <defs>
                  <pattern id={gridPatternId} width={cellPx} height={cellPx} patternUnits="userSpaceOnUse">
                    {gridColor === "contrast" ? (
                      <>
                        <path d={`M ${cellPx} 0 L 0 0 0 ${cellPx}`} fill="none" stroke={`rgba(15, 23, 42, ${gridOpacity})`} strokeWidth={gridStrokeW * 2} />
                        <path d={`M ${cellPx} 0 L 0 0 0 ${cellPx}`} fill="none" stroke={`rgba(248, 250, 252, ${Math.min(1, gridOpacity * 0.9)})`} strokeWidth={gridStrokeW * 0.85} />
                      </>
                    ) : (
                      <path d={`M ${cellPx} 0 L 0 0 0 ${cellPx}`} fill="none" stroke={getGridStroke(gridColor, gridOpacity)} strokeWidth={gridStrokeW} />
                    )}
                  </pattern>
                </defs>
                <rect x="0" y="0" width={stageSize.width} height={stageSize.height} fill={`url(#${gridPatternId})`} />
              </svg>
            )}

            <canvas ref={canvasRef} className="bmb-lighting-canvas" />

            <svg className="bmb-aoe-svg" viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}>
              {tokens.map((token) => {
                const mode = token.aoeMode || "none";
                if (mode === "none") return null;
                const rangeFt = clamp(token.aoeRangeFt || 15, 5, 120);
                const lenPx = (rangeFt / FEET_PER_CELL) * cellPx;
                const isPlayer = token.kind === "player";
                const strokeColor = isPlayer ? "#d97706" : "#dc2626";
                const fillColor = isPlayer ? "#fbbf24" : "#f87171";
                const movableAoe = canControlAoe(token);

                if (mode === "area") {
                  const cx = typeof token.aoeX === "number" ? token.aoeX : token.x;
                  const cy = typeof token.aoeY === "number" ? token.aoeY : token.y;
                  return (
                    <g key={`aoe-area-${token.id}`}>
                      <line x1={cx} y1={cy} x2={cx + lenPx} y2={cy} stroke={strokeColor} strokeOpacity={0.75} strokeWidth={Math.max(1.5, 1.75 / Math.max(0.08, zoom))} strokeDasharray="5 4" />
                      {movableAoe && (
                        <>
                          <g transform={`translate(${cx}, ${cy})`} className="bmb-aoe-handle" onPointerDown={(e) => handleAoeHandlePointerDown(e, token, "center")}>
                            <circle r={24 / Math.max(0.2, zoom)} fill="transparent" />
                            <circle r={10 / Math.max(0.25, zoom)} fill={fillColor} stroke="#0f141b" strokeWidth={2 / Math.max(0.25, zoom)} />
                          </g>
                          <g transform={`translate(${cx + lenPx}, ${cy})`} className="bmb-aoe-handle" onPointerDown={(e) => handleAoeHandlePointerDown(e, token, "edge")}>
                            <circle r={22 / Math.max(0.2, zoom)} fill="transparent" />
                            <circle r={8 / Math.max(0.25, zoom)} fill="#38bdf8" stroke="#0f141b" strokeWidth={2 / Math.max(0.25, zoom)} />
                          </g>
                        </>
                      )}
                    </g>
                  );
                }

                const rad = ((token.facingDeg ?? 0) * Math.PI) / 180;
                const tipX = token.x + Math.cos(rad) * lenPx;
                const tipY = token.y + Math.sin(rad) * lenPx;
                return (
                  <g key={`aoe-handle-${token.id}`}>
                    <line x1={token.x} y1={token.y} x2={tipX} y2={tipY} stroke={strokeColor} strokeOpacity={0.75} strokeWidth={Math.max(1.5, 1.75 / Math.max(0.08, zoom))} strokeDasharray="5 4" />
                    {movableAoe && (
                      <g transform={`translate(${tipX}, ${tipY})`} className="bmb-aoe-handle" onPointerDown={(e) => handleAoeHandlePointerDown(e, token, "tip")}>
                        <circle r={22 / Math.max(0.2, zoom)} fill="transparent" />
                        <circle r={9 / Math.max(0.25, zoom)} fill={fillColor} stroke="#0f141b" strokeWidth={2 / Math.max(0.25, zoom)} />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {visibleMarkers.map((mk) => (
              <div
                key={mk.id}
                onPointerDown={(e) => handleMarkerPointerDown(e, mk)}
                className={`bmb-marker ${!mk.visibleToPlayers ? "is-hidden-dm" : ""}`}
                style={{
                  left: `${mk.x}px`, top: `${mk.y}px`,
                  transform: `translate(-50%, -100%) scale(${labelScale})`,
                  cursor: readOnly ? "default" : "grab",
                }}
              >
                <span className="bmb-marker-pin">{mk.icon}</span>
                {mk.label && <span className="bmb-marker-label">{!mk.visibleToPlayers ? "🙈 " : ""}{mk.label}</span>}
              </div>
            ))}

            {tokens.map((t) => {
              const isSelected = !readOnly && selectedToken?.id === t.id;
              const movable = canDragToken(t);
              return (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => handleTokenPointerDown(e, t)}
                  className={`bmb-token ${t.kind === "npc" || t.kind === "creature" ? "is-npc" : t.kind === "temp" ? "is-temp" : "is-player"} ${isSelected ? "is-selected" : ""} ${t.isCurrentTurn ? "is-turn" : ""} ${typeof t.hp === "number" && t.hp <= 0 ? "is-dead" : ""}`}
                  style={{
                    left: `${t.x}px`, top: `${t.y}px`,
                    width: `${tokenSizePx}px`, height: `${tokenSizePx}px`,
                    borderWidth: `${tokenBorderW}px`,
                    cursor: movable ? "grab" : "default",
                  }}
                >
                  {typeof t.hp === "number" && typeof t.maxHp === "number" && t.maxHp > 0 && (() => {
                    const pct = clamp(Math.round((t.hp / t.maxHp) * 100), 0, 100);
                    if (readOnly) {
                      const tier = pct <= 0
                        ? { label: "Defeated", cls: "is-defeated" }
                        : pct <= 25
                        ? { label: "Sekarat", cls: "is-critical" }
                        : pct <= 50
                        ? { label: "Terluka", cls: "is-wounded" }
                        : { label: "Sehat", cls: "is-healthy" };
                      return (
                        <div className={`bmb-token-vital ${tier.cls}`} style={{ transform: `translateX(-50%) scale(${labelScale})` }}>
                          {tier.label}
                        </div>
                      );
                    }
                    const barColor = pct <= 0 ? "#64748b" : pct <= 25 ? "#ef4444" : pct <= 50 ? "#f59e0b" : "#10b981";
                    return (
                      <div className="bmb-token-hp" style={{ transform: `translateX(-50%) scale(${labelScale})` }} title={`HP ${t.hp}/${t.maxHp}`}>
                        <div className="bmb-token-hp-fill" style={{ width: `${pct}%`, background: barColor }} />
                      </div>
                    );
                  })()}
                  <span className="bmb-token-inner">
                    {t.tokenUrl ? <img src={t.tokenUrl} alt={t.name} className="bmb-token-img" /> : (t.name || "?").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="bmb-token-footer" style={{ transform: `translateX(-50%) scale(${labelScale})` }}>
                    <span className="bmb-token-label">
                      {t.isCurrentTurn ? "▶ " : ""}{typeof t.hp === "number" && t.hp <= 0 ? "☠ " : ""}{t.name}
                    </span>
                    {Array.isArray(t.statusEffects) && t.statusEffects.length > 0 && (
                      <div className="bmb-token-conds">
                        {t.statusEffects.slice(0, 2).map((st) => (
                          <span key={st} className="bmb-token-cond-pill">{st}</span>
                        ))}
                        {t.statusEffects.length > 2 && (
                          <span className="bmb-token-cond-pill">+{t.statusEffects.length - 2}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="bmb-dock">
        {!readOnly ? (
          <div className="bmb-dock-tabs">
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "token" ? "is-active" : ""}`} onClick={() => toggleDockTab("token")}>Token</button>
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "grid" ? "is-active" : ""}`} onClick={() => toggleDockTab("grid")}>Grid</button>
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "markers" ? "is-active" : ""}`} onClick={() => toggleDockTab("markers")}>📍 Tanda ({markers.length})</button>
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "light" ? "is-active" : ""}`} onClick={() => toggleDockTab("light")}>Cahaya & Fog</button>
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "aoe" ? "is-active" : ""}`} onClick={() => toggleDockTab("aoe")}>AoE</button>
          </div>
        ) : (
          <div className="bmb-dock-tabs">
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "aoe" ? "is-active" : ""}`} onClick={() => toggleDockTab("aoe")}>🔥 AoE Spell</button>
            <button type="button" className={`bmb-chip-btn ${activeDockTab === "light" ? "is-active" : ""}`} onClick={() => toggleDockTab("light")}>💡 Cahaya 360°</button>
            {controlToken && <span style={{ fontSize: "11px", color: "#94a3b8", marginLeft: "auto" }}>Bidak: <strong style={{ color: "#fcd34d" }}>{controlToken.name}</strong></span>}
          </div>
        )}

        {!readOnly && activeDockTab === "token" && (
          <div className="bmb-dock-panel">
            <div className="bmb-dock-row">
              <button type="button" className="bmb-chip-btn" disabled={!selectedToken} onClick={handleDeleteSelectedToken} style={{ borderColor: "rgba(239,68,68,0.6)", color: "#fca5a5" }}>🗑 Hapus Token</button>
              {hiddenTokenIds.length > 0 && <button type="button" className="bmb-chip-btn" onClick={handleRestoreHiddenTokens}>↺ Pulihkan ({hiddenTokenIds.length})</button>}
              <button type="button" className={snapGrid ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => setSnapGrid((s) => !s)}>Snap 5ft: {snapGrid ? "ON" : "OFF"}</button>
            </div>
            <label className="bmb-slider-item">
              <span>Ukuran Token: {tokenScalePct}% kotak</span>
              <input type="range" min={40} max={300} step={5} value={tokenScalePct} onChange={(e) => setTokenScalePct(Number(e.target.value))} />
            </label>
          </div>
        )}

        {!readOnly && activeDockTab === "grid" && (
          <div className="bmb-dock-panel">
            <div className="bmb-dock-row">
              <button type="button" className={showGrid ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => setShowGrid((g) => !g)}>Grid: {showGrid ? "ON" : "OFF"}</button>
              <button type="button" className={snapGrid ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => setSnapGrid((s) => !s)}>Snap 5ft: {snapGrid ? "ON" : "OFF"}</button>
            </div>
            <div className="bmb-color-swatches">
              {GRID_COLOR_OPTIONS.map((opt) => (
                <button key={opt.id} type="button" className={`bmb-swatch-btn ${gridColor === opt.id ? "is-active" : ""}`} onClick={() => setGridColor(opt.id)}>{opt.label}</button>
              ))}
            </div>
            <div className="bmb-sliders">
              <label className="bmb-slider-item">
                <span>Kolom Grid: {gridCols} (1 kotak = {FEET_PER_CELL} ft)</span>
                <input type="range" min={4} max={60} step={1} value={gridCols} onChange={(e) => setCustomGridCols(Number(e.target.value))} />
              </label>
              <label className="bmb-slider-item">
                <span>Opasitas Grid: {Math.round(gridOpacity * 100)}%</span>
                <input type="range" min={15} max={100} step={5} value={Math.round(gridOpacity * 100)} onChange={(e) => setGridOpacity(Number(e.target.value) / 100)} />
              </label>
            </div>
          </div>
        )}

        {!readOnly && activeDockTab === "markers" && (
          <div className="bmb-dock-panel">
            <div className="bmb-dock-row">
              <input
                type="text"
                value={markerLabelInput}
                onChange={(e) => setMarkerLabelInput(e.target.value)}
                placeholder="Label tanda (cth: Peti, Jebakan)..."
                style={{ flex: "1 1 140px", height: "30px", padding: "0 8px", borderRadius: "7px", border: "1px solid #334155", background: "#0f141c", color: "#f8fafc", fontSize: "11px" }}
              />
              <button type="button" className={`bmb-chip-btn ${markerDefaultHidden ? "is-active" : ""}`} onClick={() => setMarkerDefaultHidden((v) => !v)}>
                {markerDefaultHidden ? "🙈 Rahasia DM" : "👁 Tampil Player"}
              </button>
            </div>
            <div className="bmb-dock-row">
              {MARKER_PRESETS.map((p) => (
                <button key={p.id} type="button" className="bmb-chip-btn" onClick={() => handleAddMarker(p)}>
                  {p.icon} {p.label}
                </button>
              ))}
            </div>
            {markers.length > 0 && (
              <div className="bmb-marker-list">
                {markers.map((mk) => (
                  <div key={mk.id} className="bmb-marker-item">
                    <span>{mk.icon} <strong>{mk.label}</strong></span>
                    <div className="bmb-dock-row">
                      <button type="button" className={`bmb-chip-btn ${mk.visibleToPlayers ? "is-active" : ""}`} onClick={() => toggleMarkerVisibility(mk.id)}>
                        {mk.visibleToPlayers ? "👁 Tampil" : "🙈 Sembunyi"}
                      </button>
                      <button type="button" className="bmb-chip-btn" onClick={() => deleteMarker(mk.id)} style={{ color: "#fca5a5" }}>🗑</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeDockTab === "light" && (
          <div className="bmb-dock-panel">
            {!readOnly ? (
              <>
                <div className="bmb-dock-row">
                  <button type="button" className={lightEnabled ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => setLightEnabled((prev) => !prev)}>Cahaya 360°: {lightEnabled ? "ON" : "OFF"}</button>
                  <button type="button" className={fogEnabled ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => setFogEnabled((prev) => !prev)}>Fog: {fogEnabled ? "ON" : "OFF"}</button>
                </div>
                <div className="bmb-sliders">
                  <label className="bmb-slider-item">
                    <span>Radius Cahaya DM: {lightRangeFt} ft</span>
                    <input type="range" min={5} max={120} step={5} value={lightRangeFt} onChange={(e) => setLightRangeFt(Number(e.target.value))} />
                  </label>
                  <label className="bmb-slider-item">
                    <span>Kegelapan Fog: {Math.round(fogDarkness * 100)}%</span>
                    <input type="range" min={0} max={95} value={Math.round(fogDarkness * 100)} onChange={(e) => setFogDarkness(Number(e.target.value) / 100)} />
                  </label>
                </div>
              </>
            ) : (
              controlToken ? (
                <>
                  <div className="bmb-dock-row">
                    <button type="button" className={ctrlLightOn ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => updateControlToken({ lightOn: !ctrlLightOn, lightRangeFt: ctrlLightRangeFt })}>
                      💡 Cahaya Saya: {ctrlLightOn ? "ON" : "OFF"}
                    </button>
                  </div>
                  <label className="bmb-slider-item">
                    <span>Radius Cahaya: {ctrlLightRangeFt} ft</span>
                    <input type="range" min={10} max={120} step={5} value={ctrlLightRangeFt} onChange={(e) => updateControlToken({ lightRangeFt: Number(e.target.value), lightOn: true })} />
                  </label>
                </>
              ) : (
                <span style={{ fontSize: "11px", color: "#94a3b8" }}>Token karakter Anda belum muncul di peta ini.</span>
              )
            )}
          </div>
        )}

        {activeDockTab === "aoe" && (
          <div className="bmb-dock-panel">
            {controlToken ? (
              <>
                <div className="bmb-dock-row">
                  <button type="button" className={ctrlAoeMode === "none" ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => updateControlToken({ aoeMode: "none" })}>Off</button>
                  <button type="button" className={ctrlAoeMode === "cone" ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => updateControlToken({ aoeMode: "cone" })}>Cone</button>
                  <button type="button" className={ctrlAoeMode === "line" ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => updateControlToken({ aoeMode: "line" })}>Line</button>
                  <button type="button" className={ctrlAoeMode === "area" ? "bmb-chip-btn is-active" : "bmb-chip-btn"} onClick={() => updateControlToken({ aoeMode: "area", aoeX: controlToken.aoeX ?? controlToken.x, aoeY: controlToken.aoeY ?? controlToken.y })}>Area (Drag)</button>
                </div>
                {ctrlAoeMode !== "none" && (
                  <div className="bmb-sliders">
                    <label className="bmb-slider-item">
                      <span>{ctrlAoeMode === "area" ? "Radius" : "Jarak"} {ctrlAoeMode.toUpperCase()}: {ctrlAoeRangeFt} ft</span>
                      <input type="range" min={5} max={120} step={5} value={ctrlAoeRangeFt} onChange={(e) => updateControlToken({ aoeRangeFt: Number(e.target.value) })} />
                    </label>
                    {ctrlAoeMode !== "area" && (
                      <label className="bmb-slider-item">
                        <span>Arah Hadap: {ctrlFacingDeg}°</span>
                        <input type="range" min={0} max={360} value={ctrlFacingDeg} onChange={(e) => updateControlToken({ facingDeg: Number(e.target.value) })} />
                      </label>
                    )}
                    {ctrlAoeMode === "cone" && (
                      <label className="bmb-slider-item">
                        <span>Sudut Cone: {ctrlConeAngleDeg}°</span>
                        <input type="range" min={15} max={180} step={5} value={ctrlConeAngleDeg} onChange={(e) => updateControlToken({ coneAngleDeg: Number(e.target.value) })} />
                      </label>
                    )}
                  </div>
                )}
                {ctrlAoeMode === "area" && (
                  <span style={{ fontSize: "10px", color: "#94a3b8" }}>Geser titik tengah lingkaran di peta untuk arahkan area spell, atau titik biru di tepi untuk ubah feet.</span>
                )}
              </>
            ) : (
              <span style={{ fontSize: "11px", color: "#94a3b8" }}>Token karakter Anda belum muncul di peta ini.</span>
            )}
          </div>
        )}

        {!readOnly && (
          <div className="bmb-token-bar">
            <label className="bmb-token-select-wrap">
              <span className="bmb-token-select-label">Token</span>
              <select className="bmb-token-select" value={selectedToken?.id || ""} onChange={(e) => setSelectedId(e.target.value)}>
                {playerTokens.length > 0 && <optgroup label="Pemain">{playerTokens.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
                {npcTokens.length > 0 && <optgroup label="NPC">{npcTokens.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
                {creatureTokens.length > 0 && <optgroup label="Makhluk">{creatureTokens.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
                {tempTokens.length > 0 && <optgroup label="Token Tambahan">{tempTokens.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
              </select>
            </label>
            {selectedToken && (() => {
              const otherToken = tokens.find((t) => t.id !== selectedToken.id);
              if (!otherToken) return null;
              const distFt = Math.max(Math.abs(Math.round((selectedToken.x - otherToken.x) / cellPx)), Math.abs(Math.round((selectedToken.y - otherToken.y) / cellPx))) * FEET_PER_CELL;
              return <span className="bmb-dist-readout">→ {otherToken.name}: <strong>{distFt} ft</strong></span>;
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
