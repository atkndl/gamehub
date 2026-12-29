import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { socket } from '../socket';
import { sound } from '../utils/sounds';

const GameContext = createContext();

export function GameProvider({ children }) {
  const [room, setRoom] = useState(null);
  const [player, setPlayer] = useState(null);
  const [error, setError] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [opponentProgress, setOpponentProgress] = useState({});
  const [roundSummaryData, setRoundSummaryData] = useState(null);
  const [gameOverData, setGameOverData] = useState(null);
  const [snakeState, setSnakeState] = useState(null);
  const [snakeGameOverData, setSnakeGameOverData] = useState(null);
  const [survivalState, setSurvivalState] = useState(null);
  const [survivalGameOverData, setSurvivalGameOverData] = useState(null);
  const [liarsBarState, setLiarsBarState] = useState(null);
  const [racingState, setRacingState] = useState(null);
  const [racingGameOverData, setRacingGameOverData] = useState(null);
  const [wipeoutState, setWipeoutState] = useState(null);
  const [officePartyState, setOfficePartyState] = useState(null);
  const wipeoutStateRef = useRef(null);
  const wipeoutStaticRef = useRef(null);
  const lastWipeoutHudSyncRef = useRef(0);
  const [toastMessage, setToastMessage] = useState(null);

  // High-frequency Survival state refs (bypasses 25Hz React full-tree re-renders for Canvas!)
  const survivalStateRef = useRef(null);
  const survivalStaticRef = useRef({
    sessionId: null,
    staticObstacles: [],
    staticCircular: [],
    bushes: [],
    ponds: [],
    crates: [],
    barrels: [],
    loot: [],
    mergedObstacles: [],
    mergedCircular: []
  });
  const lastSurvivalHudSyncRef = useRef(0);
  const lastStaticSyncReqRef = useRef(0);

  // Show auto-dismissing toast
  const showToast = useCallback((msg, duration = 3000) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, duration);
  }, []);

  const toggleSound = useCallback(() => {
    const newState = sound.toggleSound();
    setSoundEnabled(newState);
  }, []);

  // Socket event listeners
  useEffect(() => {
    function handleRoomUpdated(updatedRoom) {
      console.log('[Socket] room_updated:', updatedRoom);
      setRoom(updatedRoom);
      if (updatedRoom && socket.id) {
        const me = updatedRoom.players.find(p => p.id === socket.id);
        if (me) setPlayer(me);
      }
      if (updatedRoom && updatedRoom.gameState === 'lobby') {
        setRoundSummaryData(null);
        setGameOverData(null);
      }
    }

    function handleGameStarted(startedRoom) {
      console.log('[Socket] game_started:', startedRoom);
      setRoom(startedRoom);
      setRoundSummaryData(null);
      setGameOverData(null);
      if (startedRoom.wordleSession) {
        setOpponentProgress(startedRoom.wordleSession.playerProgress || {});
      }
      sound.playWordSolved();
      showToast('Oyun Başladı! Başarılar! 🚀');
    }

    function handleOpponentUpdated({ playerProgress, room: updatedRoom }) {
      if (playerProgress) {
        setOpponentProgress(playerProgress);
      }
      if (updatedRoom) {
        setRoom(updatedRoom);
      }
    }

    function handleRoundSummary({ summary, room: updatedRoom }) {
      console.log('[Socket] round_summary:', summary);
      setRoundSummaryData(summary);
      if (updatedRoom) setRoom(updatedRoom);
      sound.playWordSolved();
    }

    function handleNextRoundStarted({ room: updatedRoom, roundIndex }) {
      console.log('[Socket] next_round_started:', roundIndex);
      setRoundSummaryData(null);
      if (updatedRoom) {
        setRoom(updatedRoom);
        if (updatedRoom.wordleSession) {
          setOpponentProgress(updatedRoom.wordleSession.playerProgress || {});
        }
      }
      showToast(`Yeni Kelime Başladı! (Kelime ${roundIndex + 1}) 🎯`);
    }

    function handleGameOver(data) {
      console.log('[Socket] game_over:', data);
      setGameOverData(data);
      if (data.room) setRoom(data.room);
      sound.playGameWin();
      showToast('Oyun Bitti! Sıralama ve Sonuçlar Açıklandı 🏆', 4000);
    }

    function handleLobbyReturned(updatedRoom) {
      console.log('[Socket] lobby_returned:', updatedRoom);
      setGameOverData(null);
      setRoundSummaryData(null);
      setSnakeState(null);
      setSnakeGameOverData(null);
      setSurvivalState(null);
      survivalStateRef.current = null;
      survivalStaticRef.current.sessionId = null;
      setSurvivalGameOverData(null);
      setLiarsBarState(null);
      setRacingState(null);
      setRacingGameOverData(null);
      setWipeoutState(null);
      wipeoutStateRef.current = null;
      wipeoutStaticRef.current = null;
      setOpponentProgress({});
      setRoom(updatedRoom);
      showToast('Oda lobiye döndü 🏠');
    }

    function handleChatReceived(chatItem) {
      setChatMessages(prev => [...prev.slice(-30), chatItem]);
      if (chatItem.senderId !== socket.id) {
        sound.playKey();
      }
    }

    function handleSnakeState(state) {
      setSnakeState(state);
    }

    function handleSnakeEvents(events) {
      if (!Array.isArray(events)) return;
      events.forEach(evt => {
        if (evt.type === 'food_eaten') {
          sound.playEat();
        } else if (evt.reason) {
          sound.playSnakeDeath();
        }
      });
    }

    function handleSnakeGameOver(data) {
      console.log('[Socket] snake_game_over:', data);
      setSnakeGameOverData(data);
      if (data.room) setRoom(data.room);
      sound.playGameWin();
      showToast('Yılan Arenası Sona Erdi! 🏆', 4000);
    }

    function handleSurvivalStatic(staticData) {
      if (!staticData) return;
      const cache = survivalStaticRef.current;
      cache.sessionId = staticData.sessionId || null;
      cache.staticObstacles = staticData.staticObstacles || [];
      cache.staticCircular = staticData.staticCircular || [];
      cache.bushes = staticData.bushes || [];
      cache.ponds = staticData.ponds || [];
      cache.biomes = staticData.biomes || [];
      cache.roads = staticData.roads || [];
      cache.jumpPads = staticData.jumpPads || [];
      cache.landmarks = staticData.landmarks || [];
      cache.rivers = staticData.rivers || [];
      cache.bridges = staticData.bridges || [];
      if (staticData.features) cache.features = staticData.features;
      if (Array.isArray(staticData.crates)) cache.crates = staticData.crates;
      if (Array.isArray(staticData.barrels)) cache.barrels = staticData.barrels;
      if (Array.isArray(staticData.loot)) cache.loot = staticData.loot;
      cache.mergedObstacles = [...cache.staticObstacles, ...cache.crates];
      cache.mergedCircular = [...cache.staticCircular, ...cache.barrels];

      // Immediately refresh current ref & state if already active
      if (survivalStateRef.current) {
        const updated = {
          ...survivalStateRef.current,
          obstacles: cache.mergedObstacles,
          circularObstacles: cache.mergedCircular,
          bushes: cache.bushes,
          ponds: cache.ponds,
          biomes: cache.biomes,
          roads: cache.roads,
          jumpPads: cache.jumpPads,
          landmarks: cache.landmarks,
          rivers: cache.rivers,
          bridges: cache.bridges,
          features: cache.features || survivalStateRef.current.features,
          loot: cache.loot
        };
        survivalStateRef.current = updated;
        setSurvivalState(updated);
      }
    }

    function handleSurvivalState(st) {
      if (!st) return;
      const cache = survivalStaticRef.current;
      const now = Date.now();

      // If static map for this session hasn't arrived yet, request it immediately
      if (st.sessionId && cache.sessionId !== st.sessionId) {
        if (now - lastStaticSyncReqRef.current > 800) {
          lastStaticSyncReqRef.current = now;
          socket.emit('survival_request_sync');
        }
      }

      // Backward compatibility: if server sent full obstacles/bushes/ponds directly, use them
      if (Array.isArray(st.obstacles)) {
        cache.mergedObstacles = st.obstacles;
      } else if (Array.isArray(st.crates)) {
        cache.crates = st.crates;
        cache.mergedObstacles = [...cache.staticObstacles, ...cache.crates];
      }

      if (Array.isArray(st.circularObstacles)) {
        cache.mergedCircular = st.circularObstacles;
      } else if (Array.isArray(st.barrels)) {
        cache.barrels = st.barrels;
        cache.mergedCircular = [...cache.staticCircular, ...cache.barrels];
      }

      if (Array.isArray(st.bushes)) cache.bushes = st.bushes;
      if (Array.isArray(st.ponds)) cache.ponds = st.ponds;
      if (Array.isArray(st.loot)) cache.loot = st.loot;

      const merged = {
        ...st,
        obstacles: cache.mergedObstacles,
        circularObstacles: cache.mergedCircular,
        bushes: cache.bushes,
        ponds: cache.ponds,
        biomes: cache.biomes || [],
        roads: cache.roads || [],
        jumpPads: cache.jumpPads || [],
        landmarks: cache.landmarks || [],
        rivers: cache.rivers || [],
        bridges: cache.bridges || [],
        features: st.features || cache.features || null,
        loot: cache.loot,
        _receivedAt: now
      };

      const prevState = survivalStateRef.current;
      survivalStateRef.current = merged;

      // Throttle React HUD re-renders to ~10Hz (every 95ms), except urgent state changes!
      let urgent = !prevState || merged.isGameOver || Boolean(merged.victoryPhase) !== Boolean(prevState?.victoryPhase) || Array.isArray(st.loot) || prevState.phase !== merged.phase || prevState.themeId !== merged.themeId || prevState.rouletteTargetTheme !== merged.rouletteTargetTheme;
      if (!urgent && prevState && socket.id) {
        const prevMe = prevState.players?.find(p => p.id === socket.id);
        const curMe = merged.players?.find(p => p.id === socket.id);
        if (
          !prevMe || !curMe ||
          prevMe.isAlive !== curMe.isAlive ||
          prevMe.activeSlot !== curMe.activeSlot ||
          prevMe.scope !== curMe.scope ||
          prevMe.grenades !== curMe.grenades ||
          prevMe.smokeGrenades !== curMe.smokeGrenades ||
          prevMe.impulseGrenades !== curMe.impulseGrenades ||
          prevMe.scooterId !== curMe.scooterId ||
          Math.floor(prevMe.hp) !== Math.floor(curMe.hp) ||
          prevMe.weapons?.[prevMe.activeSlot]?.ammo !== curMe.weapons?.[curMe.activeSlot]?.ammo ||
          prevMe.weapons?.[prevMe.activeSlot]?.isReloading !== curMe.weapons?.[curMe.activeSlot]?.isReloading
        ) {
          urgent = true;
        }
      }

      if (urgent || (now - lastSurvivalHudSyncRef.current >= 135)) {
        lastSurvivalHudSyncRef.current = now;
        setSurvivalState(merged);
      }
    }

    function handleSurvivalEvents(events) {
      if (!Array.isArray(events)) return;
      try {
        window.dispatchEvent(new CustomEvent('survival3d_events', { detail: events }));
      } catch (e) {}
      events.forEach(evt => {
        if (evt.type === 'gunshot') {
          sound.playGunshot(evt.weaponId);
        } else if (evt.type === 'punch') {
          sound.playPunch();
        } else if (evt.type === 'hit') {
          sound.playHurt();
        } else if (evt.type === 'kill') {
          sound.playError();
        }
      });
    }

    function handleSurvivalGameOver(data) {
      console.log('[Socket] survival_game_over:', data);
      setSurvivalGameOverData(data);
      if (data.room) setRoom(data.room);
      sound.playGameWin();
      showToast('Survival Sona Erdi! 🏆', 4000);
    }

    function handleLiarsBarState(st) {
      setLiarsBarState(st);
    }

    function handleLiarsGameOver(data) {
      if (data.room) setRoom(data.room);
      showToast(`Liar's Bar Sona Erdi! Şampiyon: ${data.winner?.name} 👑`, 4000);
    }

    function handleRacingState(st) {
      setRacingState(st);
    }

    function handleRacingEvents(events) {
      if (!Array.isArray(events)) return;
      events.forEach(evt => {
        if (evt.type === 'green_lights') {
          sound.playWordSolved();
        } else if (evt.type === 'crash') {
          sound.playHurt();
        } else if (evt.type === 'lap_complete') {
          sound.playKey();
        }
      });
    }

    function handleRacingGameOver(data) {
      console.log('[Socket] racing_game_over:', data);
      setRacingGameOverData(data);
      if (data.room) setRoom(data.room);
      sound.playGameWin();
      showToast(`Yarış Sona Erdi! Şampiyon: ${data.winner || 'Biri'} 🏁🏆`, 5000);
    }

    function handleWipeoutStatic(courseData) {
      if (!courseData) return;
      wipeoutStaticRef.current = courseData;
    }

    function handleWipeoutState(st) {
      if (!st) return;
      const now = Date.now();
      if (!wipeoutStaticRef.current || wipeoutStaticRef.current.sessionId !== st.sessionId) {
        socket.emit('wipeout_request_sync');
      }
      const prev = wipeoutStateRef.current;
      wipeoutStateRef.current = st;

      const urgent =
        !prev ||
        prev.phase !== st.phase ||
        prev.themeId !== st.themeId ||
        prev.mapId !== st.mapId ||
        prev.botCount !== st.botCount ||
        prev.rouletteTargetTheme !== st.rouletteTargetTheme ||
        (prev.players?.find(p => p.id === socket.id)?.skill !== st.players?.find(p => p.id === socket.id)?.skill) ||
        (prev.players?.find(p => p.id === socket.id)?.checkpointIndex !== st.players?.find(p => p.id === socket.id)?.checkpointIndex);

      if (urgent || now - lastWipeoutHudSyncRef.current >= 120) {
        lastWipeoutHudSyncRef.current = now;
        setWipeoutState(st);
      }
    }

    function handleWipeoutEvents(events) {
      if (!Array.isArray(events)) return;
      try {
        window.dispatchEvent(new CustomEvent('wipeout3d_events', { detail: events }));
      } catch (e) {}
    }

    function handleOfficePartyState(st) {
      setOfficePartyState(st);
    }

    socket.on('room_updated', handleRoomUpdated);
    socket.on('game_started', handleGameStarted);
    socket.on('opponent_updated', handleOpponentUpdated);
    socket.on('round_summary', handleRoundSummary);
    socket.on('next_round_started', handleNextRoundStarted);
    socket.on('game_over', handleGameOver);
    socket.on('snake_state', handleSnakeState);
    socket.on('snake_events', handleSnakeEvents);
    socket.on('snake_game_over', handleSnakeGameOver);
    socket.on('survival_static', handleSurvivalStatic);
    socket.on('survival_state', handleSurvivalState);
    socket.on('survival_events', handleSurvivalEvents);
    socket.on('survival_game_over', handleSurvivalGameOver);
    socket.on('liars_bar_state', handleLiarsBarState);
    socket.on('liars_game_over', handleLiarsGameOver);
    socket.on('racing_state', handleRacingState);
    socket.on('racing_events', handleRacingEvents);
    socket.on('racing_game_over', handleRacingGameOver);
    socket.on('wipeout_static', handleWipeoutStatic);
    socket.on('wipeout_state', handleWipeoutState);
    socket.on('wipeout_events', handleWipeoutEvents);
    socket.on('office_party_state', handleOfficePartyState);
    socket.on('lobby_returned', handleLobbyReturned);
    socket.on('chat_received', handleChatReceived);

    return () => {
      socket.off('room_updated', handleRoomUpdated);
      socket.off('game_started', handleGameStarted);
      socket.off('opponent_updated', handleOpponentUpdated);
      socket.off('round_summary', handleRoundSummary);
      socket.off('next_round_started', handleNextRoundStarted);
      socket.off('game_over', handleGameOver);
      socket.off('snake_state', handleSnakeState);
      socket.off('snake_events', handleSnakeEvents);
      socket.off('snake_game_over', handleSnakeGameOver);
      socket.off('survival_static', handleSurvivalStatic);
      socket.off('survival_state', handleSurvivalState);
      socket.off('survival_events', handleSurvivalEvents);
      socket.off('survival_game_over', handleSurvivalGameOver);
      socket.off('liars_bar_state', handleLiarsBarState);
      socket.off('liars_game_over', handleLiarsGameOver);
      socket.off('racing_state', handleRacingState);
      socket.off('racing_events', handleRacingEvents);
      socket.off('racing_game_over', handleRacingGameOver);
      socket.off('wipeout_static', handleWipeoutStatic);
      socket.off('wipeout_state', handleWipeoutState);
      socket.off('wipeout_events', handleWipeoutEvents);
      socket.off('office_party_state', handleOfficePartyState);
      socket.off('lobby_returned', handleLobbyReturned);
      socket.off('chat_received', handleChatReceived);
    };
  }, [showToast]);

  // Actions
  const createRoom = useCallback((playerName, avatar) => {
    return new Promise((resolve, reject) => {
      socket.emit('create_room', { playerName, avatar }, (res) => {
        if (res.success) {
          setRoom(res.room);
          const me = res.room.players.find(p => p.id === socket.id);
          setPlayer(me);
          setError(null);
          resolve(res.room);
        } else {
          setError(res.error);
          reject(new Error(res.error));
        }
      });
    });
  }, []);

  const joinRoom = useCallback((roomCode, playerName, avatar) => {
    return new Promise((resolve, reject) => {
      socket.emit('join_room', { roomCode, playerName, avatar }, (res) => {
        if (res.success) {
          setRoom(res.room);
          const me = res.room.players.find(p => p.id === socket.id);
          setPlayer(me);
          setError(null);
          resolve(res.room);
        } else {
          setError(res.error);
          reject(new Error(res.error));
        }
      });
    });
  }, []);

  const leaveRoom = useCallback(() => {
    socket.emit('leave_room');
    setRoom(null);
    setPlayer(null);
    setChatMessages([]);
    setRoundSummaryData(null);
    setGameOverData(null);
    setOpponentProgress({});
    setLiarsBarState(null);
  }, []);

  const updateProfile = useCallback((updates) => {
    socket.emit('update_player', updates);
  }, []);

  const updateWordleConfig = useCallback((config) => {
    socket.emit('update_wordle_config', config);
  }, []);

  const startWordle = useCallback(() => {
    return new Promise((resolve, reject) => {
      socket.emit('start_wordle', (res) => {
        if (res && res.success) {
          resolve(true);
        } else {
          showToast(res ? res.error : 'Oyun başlatılamadı');
          reject(new Error(res?.error));
        }
      });
    });
  }, [showToast]);

  const troubleRefreshPool = useCallback((keptWords = []) => {
    return new Promise((resolve) => {
      socket.emit('trouble_refresh_pool', { keptWords }, (res) => {
        if (!res.success && res.error) {
          showToast(res.error);
        }
        resolve(res);
      });
    });
  }, [showToast]);

  const troubleConfirmSelection = useCallback((selectedWords) => {
    return new Promise((resolve) => {
      socket.emit('trouble_confirm_selection', { selectedWords }, (res) => {
        if (!res.success && res.error) {
          showToast(res.error);
        }
        resolve(res);
      });
    });
  }, [showToast]);

  const submitGuess = useCallback((guess) => {
    return new Promise((resolve) => {
      socket.emit('wordle_guess', { guess }, (res) => {
        resolve(res);
      });
    });
  }, []);

  const sendChat = useCallback((message, emoji) => {
    socket.emit('send_chat', { message, emoji });
  }, []);

  const rematch = useCallback(() => {
    socket.emit('rematch', (res) => {
      if (!res.success) showToast(res.error);
    });
  }, [showToast]);

  const returnToLobby = useCallback(() => {
    socket.emit('return_to_lobby', (res) => {
      if (!res.success) showToast(res.error);
    });
  }, [showToast]);

  const selectGame = useCallback((gameId) => {
    return new Promise((resolve) => {
      socket.emit('select_game', { gameId }, (res) => {
        if (res && res.room) setRoom(res.room);
        resolve(res);
      });
    });
  }, []);

  const selectSnakeClass = useCallback((snakeClass) => {
    return new Promise((resolve) => {
      socket.emit('select_snake_class', { snakeClass }, (res) => {
        if (res && res.player) setPlayer(res.player);
        resolve(res);
      });
    });
  }, []);

  const startSnake = useCallback(() => {
    return new Promise((resolve, reject) => {
      socket.emit('start_snake', (res) => {
        if (res.success) {
          resolve();
        } else {
          showToast(res.error || 'Yılan oyunu başlatılamadı!');
          reject(new Error(res.error));
        }
      });
    });
  }, [showToast]);

  const sendSnakeInput = useCallback((dir) => {
    socket.emit('snake_input', { dir });
  }, []);

  const snakeRematch = useCallback(() => {
    socket.emit('snake_rematch', (res) => {
      if (!res.success) showToast(res.error);
    });
  }, [showToast]);

  const updateSurvivalConfig = useCallback((config) => {
    socket.emit('update_survival_config', config);
  }, []);

  const startSurvival = useCallback((variant = null) => {
    return new Promise((resolve, reject) => {
      const payload = typeof variant === 'string' ? { variant } : {};
      socket.emit('start_survival', payload, (res) => {
        if (res.success) {
          resolve();
        } else {
          showToast(res.error || 'Survival oyunu başlatılamadı!');
          reject(new Error(res.error));
        }
      });
    });
  }, [showToast]);

  const sendSurvivalInput = useCallback((data) => {
    socket.emit('survival_input', data);
  }, []);

  const setSurvivalTheme = useCallback((themeId) => {
    socket.emit('survival_set_theme', { themeId });
  }, []);

  const triggerSurvivalThemeRoulette = useCallback((autoStart = false) => {
    socket.emit('survival_theme_roulette', { autoStart });
  }, []);

  const launchSurvivalMatch = useCallback(() => {
    socket.emit('survival_launch_match');
  }, []);

  const survivalRematch = useCallback(() => {
    socket.emit('survival_rematch', (res) => {
      if (!res.success) showToast(res.error);
    });
  }, [showToast]);

  // ==================== LIAR'S BAR ACTIONS ====================

  const startLiarsBar = useCallback(() => {
    return new Promise((resolve, reject) => {
      socket.emit('start_liars_bar', (res) => {
        if (res.success) {
          resolve();
        } else {
          showToast(res.error || "Liar's Bar başlatılamadı!");
          reject(new Error(res.error));
        }
      });
    });
  }, [showToast]);

  const playLiarsCards = useCallback((cardIds) => {
    return new Promise((resolve, reject) => {
      socket.emit('liars_play_cards', { cardIds }, (res) => {
        if (res.success) {
          resolve();
        } else {
          reject(new Error(res.error));
        }
      });
    });
  }, []);

  const challengeLiars = useCallback(() => {
    return new Promise((resolve, reject) => {
      socket.emit('liars_challenge', (res) => {
        if (res.success) {
          resolve();
        } else {
          reject(new Error(res.error));
        }
      });
    });
  }, []);

  const cutLiarsWire = useCallback((wireId) => {
    return new Promise((resolve, reject) => {
      socket.emit('liars_cut_wire', { wireId }, (res) => {
        if (res.success) {
          resolve(res);
        } else {
          reject(new Error(res.error));
        }
      });
    });
  }, []);

  const rematchLiars = useCallback(() => {
    socket.emit('liars_rematch', (res) => {
      if (!res.success) showToast(res.error);
    });
  }, [showToast]);

  // Racing Actions
  const selectCarColor = useCallback((carColor) => {
    socket.emit('select_car_color', { carColor }, (res) => {
      if (!res?.success) showToast('Araba seçilemedi');
    });
  }, [showToast]);

  const updateRacingConfig = useCallback((config) => {
    socket.emit('update_racing_config', config);
  }, []);

  const startRacing = useCallback((config = null) => {
    return new Promise((resolve, reject) => {
      socket.emit('start_racing', config, (res) => {
        if (res && res.success) {
          resolve(true);
        } else {
          showToast(res ? res.error : 'Yarış başlatılamadı');
          reject(new Error(res?.error));
        }
      });
    });
  }, [showToast]);

  const sendRacingInput = useCallback((inputData) => {
    socket.emit('racing_input', inputData);
  }, []);

  const racingRematch = useCallback(() => {
    socket.emit('racing_rematch', (res) => {
      if (!res?.success) showToast(res ? res.error : 'Tekrar yarış başlatılamadı');
    });
  }, [showToast]);

  // Wipeout 3D Actions
  const startWipeout = useCallback((config = null) => {
    return new Promise((resolve, reject) => {
      socket.emit('start_wipeout', config, (res) => {
        if (res && res.success) {
          resolve(true);
        } else {
          showToast(res ? res.error : 'Wipeout başlatılamadı');
          reject(new Error(res?.error));
        }
      });
    });
  }, [showToast]);

  const updateWipeoutSetup = useCallback((config) => {
    socket.emit('wipeout_update_setup', config);
  }, []);

  const triggerWipeoutRoulette = useCallback((autoStart = false) => {
    socket.emit('wipeout_roulette', { autoStart });
  }, []);

  const launchWipeoutRace = useCallback(() => {
    socket.emit('wipeout_launch_race', (res) => {
      if (res && !res.success) showToast(res.error || 'Yarış başlatılamadı');
    });
  }, [showToast]);

  const returnWipeoutToSetup = useCallback(() => {
    socket.emit('wipeout_return_setup');
  }, []);

  const sendWipeoutInput = useCallback((inputData) => {
    socket.emit('wipeout_input', inputData);
  }, []);

  // Ofis Yılbaşı Özel Actions
  const enterOfficeParty = useCallback((setId = null) => {
    return new Promise((resolve, reject) => {
      socket.emit('office_enter_hub', { setId }, (res) => {
        if (res && res.success) resolve(true);
        else {
          showToast(res?.error || 'Ofis Yılbaşı Özel başlatılamadı');
          reject(new Error(res?.error));
        }
      });
    });
  }, [showToast]);

  const selectOfficeSet = useCallback((setId) => {
    socket.emit('office_select_set', { setId }, (res) => {
      if (res && !res.success) showToast(res.error || 'Set seçilemedi');
    });
  }, [showToast]);

  const startOfficeMiniGame = useCallback((miniGame, options = {}) => {
    return new Promise((resolve, reject) => {
      socket.emit('office_start_minigame', { miniGame, options }, (res) => {
        if (res && res.success) resolve(true);
        else {
          showToast(res?.error || 'Oyun başlatılamadı');
          reject(new Error(res?.error));
        }
      });
    });
  }, [showToast]);

  const submitOfficeTrivia = useCallback((optionIndex) => {
    socket.emit('office_submit_answer', { optionIndex }, (res) => {
      if (res && !res.success) showToast(res.error || 'Cevap gönderilemedi');
    });
  }, [showToast]);

  const submitOfficeWordlairon = useCallback((guess) => {
    return new Promise((resolve) => {
      socket.emit('office_wordlairon_guess', { guess }, (res) => {
        resolve(res || { success: false, error: 'Bağlantı hatası' });
      });
    });
  }, []);

  const submitOfficeAwardVote = useCallback((candidateName) => {
    socket.emit('office_submit_vote', { candidateName }, (res) => {
      if (res && !res.success) showToast(res.error || 'Oy gönderilemedi');
    });
  }, [showToast]);

  const advanceOfficePhase = useCallback(() => {
    socket.emit('office_advance_phase', null, (res) => {
      if (res && !res.success) showToast(res.error || 'İlerletilemedi');
    });
  }, [showToast]);

  const backOfficeToHub = useCallback(() => {
    socket.emit('office_back_to_hub');
  }, []);

  const resetOfficeScores = useCallback(() => {
    socket.emit('office_reset_scores');
    showToast('Oda skorları sıfırlandı.');
  }, [showToast]);

  const requestOfficeSync = useCallback(() => {
    socket.emit('office_request_sync');
  }, []);

  return (
    <GameContext.Provider
      value={{
        socket,
        room,
        player,
        error,
        setError,
        chatMessages,
        soundEnabled,
        toggleSound,
        opponentProgress,
        roundSummaryData,
        gameOverData,
        snakeState,
        snakeGameOverData,
        survivalState,
        survivalStateRef,
        survivalGameOverData,
        liarsBarState,
        racingState,
        racingGameOverData,
        wipeoutState,
        wipeoutStateRef,
        wipeoutStaticRef,
        officePartyState,
        toastMessage,
        showToast,
        createRoom,
        joinRoom,
        leaveRoom,
        updateProfile,
        updateWordleConfig,
        startWordle,
        troubleRefreshPool,
        troubleConfirmSelection,
        submitGuess,
        sendChat,
        rematch,
        returnToLobby,
        selectGame,
        selectSnakeClass,
        startSnake,
        sendSnakeInput,
        snakeRematch,
        updateSurvivalConfig,
        startSurvival,
        sendSurvivalInput,
        setSurvivalTheme,
        triggerSurvivalThemeRoulette,
        launchSurvivalMatch,
        survivalRematch,
        startLiarsBar,
        playLiarsCards,
        challengeLiars,
        cutLiarsWire,
        rematchLiars,
        selectCarColor,
        updateRacingConfig,
        startRacing,
        sendRacingInput,
        racingRematch,
        startWipeout,
        updateWipeoutSetup,
        triggerWipeoutRoulette,
        launchWipeoutRace,
        returnWipeoutToSetup,
        sendWipeoutInput,
        enterOfficeParty,
        selectOfficeSet,
        startOfficeMiniGame,
        submitOfficeTrivia,
        submitOfficeWordlairon,
        submitOfficeAwardVote,
        advanceOfficePhase,
        backOfficeToHub,
        resetOfficeScores,
        requestOfficeSync
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
