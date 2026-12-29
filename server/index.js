import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoom,
  getRoomBySocket,
  updatePlayer,
  updateWordleConfig,
  startWordleGame,
  handleWordleGuess,
  advanceScoreModeRound,
  restartGame,
  returnToLobby,
  getWordStats,
  calculateLeaderboard,
  selectGame,
  selectSnakeClass,
  startSnakeGame,
  handleSnakeInput,
  restartSnakeGame,
  updateSurvivalConfig,
  startSurvivalGame,
  handleSurvivalInput,
  restartSurvivalGame,
  setSurvivalTheme,
  triggerSurvivalThemeRoulette,
  launchSurvivalMatch,
  handleTroubleRefreshPool,
  handleTroubleConfirmSelection,
  startLiarsBarGame,
  restartLiarsBarGame,
  handleLiarsBarPlay,
  handleLiarsBarChallenge,
  handleLiarsBarProceedToBomb,
  handleLiarsBarCutWire,
  handleLiarsBarProceedAfterBomb,
  selectCarColor,
  updateRacingConfig,
  startRacingGame,
  handleRacingInput,
  restartRacingGame,
  startWipeoutGame,
  updateWipeoutSetup,
  triggerWipeoutRoulette,
  launchWipeoutRace,
  returnWipeoutToSetup,
  handleWipeoutInput,
  enterOfficePartyHub,
  selectOfficePartySet,
  launchOfficeMiniGame,
  submitOfficeTriviaAnswer,
  submitOfficeWordlaironGuess,
  submitOfficeAwardVote,
  advanceOfficePartyPhase,
  backOfficePartyToHub,
  clearOfficePartyScores,
  getPublicOfficePartyStateForPlayer,
  getActiveRoomsList,
  touchRoomActivity
} from './roomManager.js';
import {
  listOfficeSets,
  getOfficeSet,
  upsertOfficeSet,
  deleteOfficeSet
} from './officePartyStore.js';
import { SNAKE_CLASSES } from './snakeLogic.js';
import { WEAPONS, SCOPES, ARMORS, HELMETS } from './survivalLogic.js';
import { RACING_CARS } from './racingLogic.js';
import {
  getWordDetails,
  getWordsDetailsMap,
  getTDKStats
} from './tdkService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json({ limit: '25mb' }));

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: Date.now() });
});

app.get('/api/rooms', (req, res) => {
  res.json({ success: true, rooms: getActiveRoomsList() });
});

app.get('/api/words/stats', (req, res) => {
  res.json(getWordStats());
});

app.get('/api/tdk/stats', (req, res) => {
  res.json({ success: true, ...getTDKStats() });
});

app.get('/api/tdk/:word', async (req, res) => {
  try {
    const details = await getWordDetails(req.params.word);
    res.json({ success: true, data: details });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== OFİS YILBAŞI ÖZEL — PERSISTENT GAME SET REST API ====================
const setNoCacheHeaders = (res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
};

app.get('/api/office-party/sets', (req, res) => {
  setNoCacheHeaders(res);
  const includeFull = req.query.full === '1' || req.query.full === 'true';
  res.json({ success: true, sets: listOfficeSets(includeFull) });
});

app.get('/api/office-party/sets/:id', (req, res) => {
  setNoCacheHeaders(res);
  const setObj = getOfficeSet(req.params.id);
  res.json({ success: true, set: setObj });
});

app.post('/api/office-party/sets', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const saved = await upsertOfficeSet(req.body || {});
    io.emit('office_sets_updated', listOfficeSets(true));
    res.json({ success: true, set: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/office-party/sets/:id', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const saved = await upsertOfficeSet({ ...(req.body || {}), id: req.params.id });
    io.emit('office_sets_updated', listOfficeSets(true));
    res.json({ success: true, set: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/office-party/sets/:id', async (req, res) => {
  setNoCacheHeaders(res);
  try {
    const ok = await deleteOfficeSet(req.params.id);
    io.emit('office_sets_updated', listOfficeSets(true));
    res.json({ success: ok });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Serve frontend in production
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));

// Round advance timeouts
const activeTimers = new Map();

/**
 * Helper to broadcast authoritative game over event with rich TDK definitions
 */
async function emitGameOver(room, leaderboard, mode) {
  room.gameState = 'game_over';
  let words = room.wordleSession?.words || [];
  if (room.wordleSession?.isTroubleMode && room.wordleSession?.playerWords) {
    const allWords = new Set();
    Object.values(room.wordleSession.playerWords).forEach(list => {
      (list || []).forEach(w => allWords.add(w));
    });
    words = Array.from(allWords);
  }

  const wordDetails = await getWordsDetailsMap(words);
  console.log(`[Game Over Broadcast] Room ${room.code}, Mode: ${mode}, Trouble: ${Boolean(room.wordleSession?.isTroubleMode)}, Words:`, words);

  // Construct playerWords map reliably for all players (standard or trouble)
  const playerWords = {};
  if (room.wordleSession?.playerWords) {
    Object.assign(playerWords, room.wordleSession.playerWords);
  } else {
    const standardWords = room.wordleSession?.words || words || [];
    room.players.forEach(p => {
      playerWords[p.id] = [...standardWords];
    });
  }

  io.to(room.code).emit('game_over', {
    room,
    leaderboard,
    playerProgress: room.wordleSession?.playerProgress || {},
    words,
    wordDetails,
    mode,
    isTroubleMode: Boolean(room.wordleSession?.isTroubleMode),
    troubleAssignments: room.wordleSession?.troubleAssignments || null,
    playerWords
  });
}

app.get('/api/snake/classes', (req, res) => {
  res.json({ success: true, classes: SNAKE_CLASSES });
});

// Snake Active Game Loops
const snakeGameLoops = new Map();

function stopSnakeLoop(roomCode) {
  if (snakeGameLoops.has(roomCode)) {
    clearInterval(snakeGameLoops.get(roomCode));
    snakeGameLoops.delete(roomCode);
    console.log(`[Snake Loop Stopped] Room ${roomCode}`);
  }
}

function startSnakeLoop(room) {
  stopSnakeLoop(room.code);
  console.log(`[Snake Loop Started] Room ${room.code} with ${room.players.length} players`);

  const loopId = setInterval(() => {
    if (!room.snakeSession || room.gameState !== 'playing') {
      stopSnakeLoop(room.code);
      return;
    }

    const tickResult = room.snakeSession.tick(Date.now());

    // Broadcast current arena state
    io.to(room.code).emit('snake_state', tickResult.state);

    // Broadcast in-game events (kills, food eaten, etc.)
    if (tickResult.events && tickResult.events.length > 0) {
      io.to(room.code).emit('snake_events', tickResult.events);
    }

    // Check if match ended
    if (tickResult.gameOver) {
      stopSnakeLoop(room.code);
      room.gameState = 'game_over';
      console.log(`[Snake Match Ended] Room ${room.code}`);
      io.to(room.code).emit('snake_game_over', {
        room,
        leaderboard: tickResult.leaderboard
      });
    }
  }, 45); // ~22 ticks per second

  snakeGameLoops.set(room.code, loopId);
}

// Survival Active Game Loops
const survivalGameLoops = new Map();

function stopSurvivalLoop(roomCode) {
  if (survivalGameLoops.has(roomCode)) {
    clearInterval(survivalGameLoops.get(roomCode));
    survivalGameLoops.delete(roomCode);
    console.log(`[Survival Loop Stopped] Room ${roomCode}`);
  }
}

function startSurvivalLoop(room) {
  stopSurvivalLoop(room.code);
  console.log(`[Survival Loop Started] Room ${room.code} with ${room.players.length} players, Mode: ${room.survivalConfig?.mode}`);

  // Send static world geometry ONCE at match start (cuts bandwidth by ~95%!)
  if (room.survivalSession) {
    io.to(room.code).emit('survival_static', room.survivalSession.getStaticMap());
  }

  const loopId = setInterval(() => {
    if (!room.survivalSession || room.gameState !== 'playing') {
      stopSurvivalLoop(room.code);
      return;
    }

    const tickResult = room.survivalSession.tick(Date.now());

    // Broadcast compact live survival delta state
    io.to(room.code).emit('survival_state', tickResult.state);

    // Broadcast in-game events (gunshot, punch, hit, kill)
    if (tickResult.events && tickResult.events.length > 0) {
      io.to(room.code).emit('survival_events', tickResult.events);
    }

    // Check if match ended
    if (tickResult.gameOver) {
      stopSurvivalLoop(room.code);
      room.gameState = 'game_over';
      console.log(`[Survival Match Ended] Room ${room.code}`);
      io.to(room.code).emit('survival_game_over', {
        room,
        leaderboard: tickResult.leaderboard,
        mode: room.survivalSession.mode
      });
    }
  }, 40); // 25 ticks per second (smooth, responsive, authoritative)

  survivalGameLoops.set(room.code, loopId);
}

app.get('/api/survival/items', (req, res) => {
  res.json({ success: true, weapons: WEAPONS, scopes: SCOPES, armors: ARMORS, helmets: HELMETS });
});

// ==================== 2D RACING GAME LOOP ====================
const racingGameLoops = new Map();

function stopRacingLoop(roomCode) {
  if (racingGameLoops.has(roomCode)) {
    clearInterval(racingGameLoops.get(roomCode));
    racingGameLoops.delete(roomCode);
    console.log(`[Racing Loop Stopped] Room ${roomCode}`);
  }
}

function startRacingLoop(room) {
  stopRacingLoop(room.code);
  console.log(`[Racing Loop Started] Room ${room.code} with ${room.players.length} racers`);

  const loopId = setInterval(() => {
    if (!room.racingSession || room.gameState !== 'playing') {
      stopRacingLoop(room.code);
      return;
    }

    const tickResult = room.racingSession.tick(Date.now());

    // Broadcast live race state
    io.to(room.code).emit('racing_state', tickResult.state);

    // Broadcast race events (crashes, laps, finishes)
    if (tickResult.events && tickResult.events.length > 0) {
      io.to(room.code).emit('racing_events', tickResult.events);
    }

    // Check if race ended
    if (room.racingSession.isGameOver) {
      stopRacingLoop(room.code);
      room.gameState = 'game_over';
      console.log(`[Racing Game Over] Room ${room.code}`);
      io.to(room.code).emit('racing_game_over', {
        room,
        winner: room.racingSession.winner?.name,
        standings: Object.values(room.racingSession.players).map(p => ({
          id: p.id,
          name: p.name,
          rank: p.rank,
          carColor: p.carColor,
          bestLapTime: p.bestLapTime,
          totalTime: p.totalRaceTime
        }))
      });
    }
  }, 32); // ~31 ticks per second for smooth drifting physics

  racingGameLoops.set(room.code, loopId);
}

app.get('/api/racing/cars', (req, res) => {
  res.json({ success: true, cars: RACING_CARS });
});

// ==================== WIPEOUT 3D GAME LOOP ====================
const wipeoutGameLoops = new Map();

function stopWipeoutLoop(roomCode) {
  if (wipeoutGameLoops.has(roomCode)) {
    clearInterval(wipeoutGameLoops.get(roomCode));
    wipeoutGameLoops.delete(roomCode);
    console.log(`[Wipeout Loop Stopped] Room ${roomCode}`);
  }
}

function startWipeoutLoop(room) {
  stopWipeoutLoop(room.code);
  console.log(`[Wipeout Loop Started] Room ${room.code} with ${room.players.length} players`);

  if (room.wipeoutSession) {
    io.to(room.code).emit('wipeout_static', room.wipeoutSession.getStaticCourse());
  }

  const loopId = setInterval(() => {
    if (!room.wipeoutSession || room.gameState !== 'playing') {
      stopWipeoutLoop(room.code);
      return;
    }

    const tickResult = room.wipeoutSession.tick(Date.now());
    io.to(room.code).emit('wipeout_state', tickResult.state);

    if (tickResult.events && tickResult.events.length > 0) {
      io.to(room.code).emit('wipeout_events', tickResult.events);
    }
  }, 33); // ~30Hz responsive platformer physics

  wipeoutGameLoops.set(room.code, loopId);
}

io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);

  // Get Active Rooms List
  socket.on('get_active_rooms', (callback) => {
    if (typeof callback === 'function') {
      callback({ success: true, rooms: getActiveRoomsList() });
    }
  });

  // Create room
  socket.on('create_room', ({ playerName, avatar }, callback) => {
    try {
      const room = createRoom(socket.id, playerName, avatar);
      socket.join(room.code);
      console.log(`[Room Created] Code: ${room.code} by ${playerName}`);
      if (typeof callback === 'function') callback({ success: true, room });
      io.to(room.code).emit('room_updated', room);
      if (room.officeParty) {
        room.players.forEach(p => {
          const payload = getPublicOfficePartyStateForPlayer(room, p.id);
          if (payload) io.to(p.id).emit('office_party_state', payload);
        });
      }
      io.emit('rooms_list_updated', getActiveRoomsList());
    } catch (err) {
      console.error('Error creating room:', err);
      if (typeof callback === 'function') callback({ success: false, error: 'Oda oluşturulamadı.' });
    }
  });

  // Join room
  socket.on('join_room', ({ roomCode, playerName, avatar }, callback) => {
    try {
      const result = joinRoom(socket.id, roomCode, playerName, avatar);
      if (result.error) {
        if (typeof callback === 'function') callback({ success: false, error: result.error });
        return;
      }
      const room = result.room;
      touchRoomActivity(room.code);
      socket.join(room.code);
      console.log(`[Room Joined] Code: ${room.code} by ${playerName}`);
      if (typeof callback === 'function') callback({ success: true, room });
      io.to(room.code).emit('room_updated', room);
      if (room.officeParty) {
        room.players.forEach(p => {
          const payload = getPublicOfficePartyStateForPlayer(room, p.id);
          if (payload) io.to(p.id).emit('office_party_state', payload);
        });
      }
      io.emit('rooms_list_updated', getActiveRoomsList());
    } catch (err) {
      console.error('Error joining room:', err);
      if (typeof callback === 'function') callback({ success: false, error: 'Odaya katılırken hata oluştu.' });
    }
  });

  // Update player profile/ready
  socket.on('update_player', (updates, callback) => {
    const result = updatePlayer(socket.id, updates);
    if (result && result.room) {
      io.to(result.room.code).emit('room_updated', result.room);
      if (typeof callback === 'function') callback({ success: true });
    }
  });

  // Update Wordle config
  socket.on('update_wordle_config', (config) => {
    const room = updateWordleConfig(socket.id, config);
    if (room) {
      io.to(room.code).emit('room_updated', room);
    }
  });

  // Start Wordle Game
  socket.on('start_wordle', (callback) => {
    const result = startWordleGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Wordle Started] Room ${room.code}, State: ${room.gameState}`);
    io.to(room.code).emit('game_started', room);
    if (typeof callback === 'function') callback({ success: true, room });
  });

  // Trouble Mode: Refresh Unselected Words Pool
  socket.on('trouble_refresh_pool', ({ keptWords }, callback) => {
    const result = handleTroubleRefreshPool(socket.id, keptWords);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (typeof callback === 'function') {
      callback({ success: true, pool: result.pool, keptWords: result.keptWords });
    }
    io.to(result.room.code).emit('room_updated', result.room);
  });

  // Trouble Mode: Confirm 5 Selected Words
  socket.on('trouble_confirm_selection', ({ selectedWords }, callback) => {
    const result = handleTroubleConfirmSelection(socket.id, selectedWords);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }

    if (typeof callback === 'function') {
      callback({
        success: true,
        allConfirmed: result.allConfirmed,
        confirmedCount: result.confirmedCount,
        totalPlayers: result.totalPlayers
      });
    }

    if (result.allConfirmed) {
      // All confirmed! Wordle match starts now
      console.log(`[Trouble Selection Complete] Room ${result.room.code} starting match!`);
      io.to(result.room.code).emit('game_started', result.room);
    } else {
      // Broadcast confirmation progress to all room players
      io.to(result.room.code).emit('room_updated', result.room);
    }
  });

  // Wordle Guess
  socket.on('wordle_guess', async ({ guess }, callback) => {
    try {
      const result = handleWordleGuess(socket.id, guess);
      if (result.error) {
        if (typeof callback === 'function') callback({ success: false, error: result.error, invalidWord: result.invalidWord });
        return;
      }

      const room = result.room;

      // Send guess result back to the player
      if (typeof callback === 'function') {
        callback({
          success: true,
          result: result.result,
          isCorrect: result.isCorrect,
          isFailed: result.isFailed,
          pointsEarned: result.pointsEarned,
          targetWord: result.targetWord,
          currentWordIndex: result.currentWordIndex,
          isGameFinished: result.isGameFinished,
          isWaitingOthers: result.isWaitingOthers
        });
      }

      // Broadcast opponent progress update to other players in room
      io.to(room.code).emit('opponent_updated', {
        playerProgress: room.wordleSession.playerProgress,
        room
      });

      // Handle Speed Mode Game Over
      if (room.wordleSession.mode === 'speed' && result.gameOver) {
        console.log(`[Speed Mode Game Over] Room ${room.code}`);
        const leaderboard = result.leaderboard || calculateLeaderboard(room);
        await emitGameOver(room, leaderboard, 'speed');
      }

      // Handle Score Mode Round Finished (all players completed current word)
      if (room.wordleSession.mode === 'score' && result.roundFinishedAll) {
        const session = room.wordleSession;
        const isTrouble = Boolean(session.isTroubleMode && session.playerWords);
        const currentTargetWord = session.words[session.roundIndex];
        const currentWordTdk = await getWordDetails(currentTargetWord);

        // Fetch details for player specific words if trouble mode
        const playerWordDetails = {};
        if (isTrouble) {
          for (const pid of Object.keys(session.playerWords)) {
            const w = session.playerWords[pid]?.[session.roundIndex];
            if (w) playerWordDetails[w] = await getWordDetails(w);
          }
        }

        // Rank players for this round
        const roundRankings = Object.values(session.playerProgress).map(p => ({
          playerId: p.playerId,
          name: p.name,
          avatar: p.avatar,
          isSolved: p.isCurrentWordSolved,
          guessesCount: p.guesses.length,
          roundPoints: p.roundPoints[session.roundIndex] || 0,
          totalScore: p.totalScore,
          playerTargetWord: isTrouble ? session.playerWords[p.playerId]?.[session.roundIndex] : currentTargetWord
        })).sort((a, b) => b.roundPoints - a.roundPoints);

        const summary = {
          roundIndex: session.roundIndex,
          wordCount: session.wordCount,
          targetWord: currentTargetWord,
          wordDetail: currentWordTdk,
          playerWordDetails,
          isTroubleMode: isTrouble,
          rankings: roundRankings,
          isFinalRound: session.roundIndex + 1 >= session.wordCount,
          nextRoundIn: 5 // seconds countdown
        };

        session.roundSummary = summary;
        room.gameState = 'round_summary';

        io.to(room.code).emit('round_summary', {
          summary,
          room
        });

        // Clear existing timer if any
        if (activeTimers.has(room.code)) {
          clearTimeout(activeTimers.get(room.code));
        }

        // Schedule next round after 5 seconds
        const timerId = setTimeout(async () => {
          activeTimers.delete(room.code);
          const advanceResult = advanceScoreModeRound(room.code);
          if (!advanceResult) return;

          if (advanceResult.gameOver) {
            const leaderboard = advanceResult.leaderboard || calculateLeaderboard(advanceResult.room);
            await emitGameOver(advanceResult.room, leaderboard, 'score');
          } else if (advanceResult.nextRound) {
            io.to(room.code).emit('next_round_started', {
              room: advanceResult.room,
              roundIndex: advanceResult.roundIndex
            });
          }
        }, 5500);

        activeTimers.set(room.code, timerId);
      }
    } catch (err) {
      console.error('Error handling wordle guess:', err);
      if (typeof callback === 'function') callback({ success: false, error: 'Tahmin işlenirken hata oluştu.' });
    }
  });

  // Chat / Emoji reaction
  socket.on('send_chat', ({ message, emoji }) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    const chatItem = {
      id: Math.random().toString(36).substring(2, 9),
      senderId: socket.id,
      senderName: player ? player.name : 'Oyuncu',
      avatar: player ? player.avatar : '💬',
      message: message ? message.slice(0, 100) : '',
      emoji: emoji || null,
      time: Date.now()
    };

    room.chat.push(chatItem);
    if (room.chat.length > 50) room.chat.shift();

    io.to(room.code).emit('chat_received', chatItem);
  });

  // Rematch (Wordle)
  socket.on('rematch', (callback) => {
    const result = restartGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    io.to(result.room.code).emit('game_started', result.room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Select Game (Wordle / Snake)
  socket.on('select_game', ({ gameId }, callback) => {
    const room = selectGame(socket.id, gameId);
    if (!room) {
      if (typeof callback === 'function') callback({ success: false });
      return;
    }
    console.log(`[Game Selected] Room ${room.code} switched to ${gameId}`);
    io.to(room.code).emit('room_updated', room);
    if (typeof callback === 'function') callback({ success: true, room });
  });

  // Select Snake Class
  socket.on('select_snake_class', ({ snakeClass }, callback) => {
    const res = selectSnakeClass(socket.id, snakeClass);
    if (!res) {
      if (typeof callback === 'function') callback({ success: false });
      return;
    }
    io.to(res.room.code).emit('room_updated', res.room);
    if (typeof callback === 'function') callback({ success: true, player: res.player });
  });

  // Start Snake Game
  socket.on('start_snake', (callback) => {
    const result = startSnakeGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Snake Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    startSnakeLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Snake Direction Input
  socket.on('snake_input', ({ dir }) => {
    handleSnakeInput(socket.id, dir);
  });

  // Snake Rematch
  socket.on('snake_rematch', (callback) => {
    const result = restartSnakeGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Snake Rematch Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    startSnakeLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Update Survival Config (Mode & Duration)
  socket.on('update_survival_config', (config) => {
    const room = updateSurvivalConfig(socket.id, config);
    if (room) {
      io.to(room.code).emit('room_updated', room);
    }
  });

  // Start Survival Game (supports both 2D 'survival' and 3D 'survival3d' sharing identical mechanics!)
  socket.on('start_survival', (arg, maybeCb) => {
    let variant = null;
    let callback = arg;
    if (typeof arg === 'object' && arg !== null) {
      variant = arg.variant || null;
      callback = maybeCb;
    }
    const result = startSurvivalGame(socket.id, variant);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Survival (${room.selectedGame}) Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    startSurvivalLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Survival Player Input (Movement, Aim Angle, Shooting, Reload, Heal)
  socket.on('survival_input', (inputData) => {
    handleSurvivalInput(socket.id, inputData);
  });

  // On-demand static map sync for Survival (if a client missed the initial static packet)
  socket.on('survival_request_sync', () => {
    const room = getRoomBySocket(socket.id);
    if (room && room.survivalSession) {
      socket.emit('survival_static', room.survivalSession.getStaticMap());
    }
  });

  // Survival 3D In-Game Theme Picker & Roulette
  socket.on('survival_set_theme', ({ themeId } = {}) => {
    const result = setSurvivalTheme(socket.id, themeId);
    if (result?.room?.survivalSession) {
      io.to(result.room.code).emit('survival_state', result.room.survivalSession.getTickState());
    }
  });

  socket.on('survival_theme_roulette', ({ autoStart } = {}) => {
    const result = triggerSurvivalThemeRoulette(socket.id, Boolean(autoStart));
    if (result?.room?.survivalSession) {
      io.to(result.room.code).emit('survival_state', result.room.survivalSession.getTickState());
    }
  });

  socket.on('survival_launch_match', () => {
    const result = launchSurvivalMatch(socket.id);
    if (result?.room?.survivalSession) {
      io.to(result.room.code).emit('survival_state', result.room.survivalSession.getTickState());
    }
  });

  // Survival Rematch
  socket.on('survival_rematch', (callback) => {
    const result = restartSurvivalGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Survival Rematch Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    startSurvivalLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // ==================== LIAR'S BAR (BLÖF) SOCKETS ====================

  function broadcastLiarsBarState(room) {
    if (!room || !room.liarsBarSession) return;
    room.players.forEach(p => {
      const state = room.liarsBarSession.getClientState(p.id);
      io.to(p.id).emit('liars_bar_state', state);
    });
  }

  // Start Liar's Bar Game
  socket.on('start_liars_bar', (callback) => {
    const result = startLiarsBarGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Liar's Bar Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    broadcastLiarsBarState(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Play Cards (1-3 cards face down)
  socket.on('liars_play_cards', ({ cardIds }, callback) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;
    const result = handleLiarsBarPlay(socket.id, cardIds);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }

    io.to(room.code).emit('liars_cards_played', result.playRecord);
    broadcastLiarsBarState(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // Challenge ("YALANCI!")
  socket.on('liars_challenge', (callback) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;
    const result = handleLiarsBarChallenge(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }

    // Broadcast reveal immediately with all dramatic info
    io.to(room.code).emit('liars_reveal', result.revealData);
    broadcastLiarsBarState(room);
    if (typeof callback === 'function') callback({ success: true });

    // After 3.5s dramatic card reveal, proceed to bomb defusal phase automatically
    setTimeout(() => {
      const roomRef = getRoom(room.code);
      if (roomRef && roomRef.liarsBarSession && roomRef.liarsBarSession.status === 'revealing') {
        roomRef.liarsBarSession.proceedToBomb();
        io.to(room.code).emit('liars_bomb_phase', { penalizedPlayerId: result.revealData.penalizedPlayerId });
        broadcastLiarsBarState(roomRef);
      }
    }, 3500);
  });

  // Cut Wire
  socket.on('liars_cut_wire', ({ wireId }, callback) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;
    const result = handleLiarsBarCutWire(socket.id, wireId);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }

    // Broadcast wire cut outcome to all players
    io.to(room.code).emit('liars_wire_cut', result.result);
    broadcastLiarsBarState(room);
    if (typeof callback === 'function') callback({ success: true, result: result.result });

    // Allow full dramatic explosion, camera shake, fireball and red flash to play out:
    // Safe wire: 2.5s delay
    // Explosive wire: 5.0s delay before transitioning to game over or next round
    const delayMs = result.result.isExplosion ? 5000 : 2500;

    setTimeout(() => {
      const roomRef = getRoom(room.code);
      if (!roomRef || !roomRef.liarsBarSession) return;

      if (result.result.gameOver) {
        roomRef.gameState = 'game_over';
        roomRef.liarsBarSession.status = 'game_over';
        io.to(roomRef.code).emit('liars_game_over', {
          winner: result.result.winner,
          room: roomRef
        });
        broadcastLiarsBarState(roomRef);
      } else if (roomRef.liarsBarSession.status === 'bomb_defusal') {
        const nextRes = roomRef.liarsBarSession.proceedAfterBomb();
        if (nextRes.gameOver) {
          roomRef.gameState = 'game_over';
          io.to(roomRef.code).emit('liars_game_over', {
            winner: nextRes.winner,
            room: roomRef
          });
          broadcastLiarsBarState(roomRef);
        } else {
          io.to(roomRef.code).emit('liars_new_round', {
            roundNumber: roomRef.liarsBarSession.roundNumber,
            tableTarget: roomRef.liarsBarSession.tableTarget
          });
          broadcastLiarsBarState(roomRef);
        }
      }
    }, delayMs);
  });

  // Rematch
  socket.on('liars_rematch', (callback) => {
    const result = restartLiarsBarGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Liar's Bar Rematch Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    broadcastLiarsBarState(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // ==================== 2D RACING SOCKETS ====================

  // Select Car Color / Model
  socket.on('select_car_color', ({ carColor }, callback) => {
    const res = selectCarColor(socket.id, carColor);
    if (!res) {
      if (typeof callback === 'function') callback({ success: false });
      return;
    }
    io.to(res.room.code).emit('room_updated', res.room);
    if (typeof callback === 'function') callback({ success: true, player: res.player });
  });

  // Update Racing Config (Laps or Time Mode)
  socket.on('update_racing_config', (config) => {
    const room = updateRacingConfig(socket.id, config);
    if (room && !room.error) {
      io.to(room.code).emit('room_updated', room);
    }
  });

  // Start Racing Game
  socket.on('start_racing', (config, callback) => {
    if (typeof config === 'function') {
      callback = config;
      config = null;
    }
    const result = startRacingGame(socket.id, config);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Racing Started] Room ${room.code} with ${room.players.length} players`);
    io.to(room.code).emit('game_started', room);
    startRacingLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // ==================== WIPEOUT 3D EVENTS ====================
  socket.on('start_wipeout', (config, callback) => {
    const result = startWipeoutGame(socket.id, config);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    io.to(room.code).emit('game_started', room);
    startWipeoutLoop(room);
    if (typeof callback === 'function') callback({ success: true, room });
  });

  socket.on('wipeout_request_sync', () => {
    const room = getRoomBySocket(socket.id);
    if (room?.wipeoutSession) {
      socket.emit('wipeout_static', room.wipeoutSession.getStaticCourse());
      socket.emit('wipeout_state', room.wipeoutSession.getTickState(Date.now()));
    }
  });

  socket.on('wipeout_update_setup', (config) => {
    const result = updateWipeoutSetup(socket.id, config);
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
  });

  socket.on('wipeout_roulette', ({ autoStart } = {}, callback) => {
    const result = triggerWipeoutRoulette(socket.id, Boolean(autoStart));
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_launch_race', (callback) => {
    const result = launchWipeoutRace(socket.id);
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_static', result.room.wipeoutSession.getStaticCourse());
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_return_setup', (callback) => {
    const result = returnWipeoutToSetup(socket.id);
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_input', (data) => {
    handleWipeoutInput(socket.id, data);
  });

  // Racing Player Inputs (Throttle, Brake, Steering, Handbrake, Nitro, Pit actions)
  socket.on('racing_input', (inputData) => {
    handleRacingInput(socket.id, inputData);
  });

  // Racing Rematch
  socket.on('racing_rematch', (callback) => {
    const result = restartRacingGame(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    console.log(`[Racing Rematch Started] Room ${room.code}`);
    io.to(room.code).emit('game_started', room);
    startRacingLoop(room);
    if (typeof callback === 'function') callback({ success: true });
  });

  // ==================== WIPEOUT 3D EVENTS ====================
  socket.on('start_wipeout', (config, callback) => {
    const result = startWipeoutGame(socket.id, config);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    const room = result.room;
    io.to(room.code).emit('game_started', room);
    startWipeoutLoop(room);
    if (typeof callback === 'function') callback({ success: true, room });
  });

  socket.on('wipeout_request_sync', () => {
    const room = getRoomBySocket(socket.id);
    if (room?.wipeoutSession) {
      socket.emit('wipeout_static', room.wipeoutSession.getStaticCourse());
      socket.emit('wipeout_state', room.wipeoutSession.getTickState(Date.now()));
    }
  });

  socket.on('wipeout_update_setup', (config) => {
    const result = updateWipeoutSetup(socket.id, config);
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
  });

  socket.on('wipeout_roulette', ({ autoStart } = {}, callback) => {
    const result = triggerWipeoutRoulette(socket.id, Boolean(autoStart));
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_launch_race', (callback) => {
    const result = launchWipeoutRace(socket.id);
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_static', result.room.wipeoutSession.getStaticCourse());
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_return_setup', (callback) => {
    const result = returnWipeoutToSetup(socket.id);
    if (result?.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    if (result?.room?.wipeoutSession) {
      io.to(result.room.code).emit('wipeout_state', result.room.wipeoutSession.getTickState(Date.now()));
    }
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('wipeout_input', (data) => {
    handleWipeoutInput(socket.id, data);
  });

  // Return to Lobby
  socket.on('return_to_lobby', (callback) => {
    const room = getRoomBySocket(socket.id);
    if (room) {
      stopSnakeLoop(room.code);
      stopSurvivalLoop(room.code);
      stopRacingLoop(room.code);
      stopWipeoutLoop(room.code);
    }
    const result = returnToLobby(socket.id);
    if (result.error) {
      if (typeof callback === 'function') callback({ success: false, error: result.error });
      return;
    }
    io.to(result.room.code).emit('lobby_returned', result.room);
    if (typeof callback === 'function') callback({ success: true });
  });

  const checkGameCompletion = async (room) => {
    if (room && room.gameState === 'playing' && room.wordleSession?.mode === 'speed') {
      const connectedIds = new Set(room.players.map(p => p.id));
      const activeProgresses = Object.values(room.wordleSession.playerProgress).filter(p => connectedIds.has(p.playerId));
      const allFinished = activeProgresses.length > 0 && activeProgresses.every(p => p.isGameFinished);
      if (allFinished) {
        const leaderboard = calculateLeaderboard(room);
        await emitGameOver(room, leaderboard, 'speed');
      }
    }
  };

  // ==================== VOICE CHAT (WEBRTC SIGNALING) ====================
  // Stored in-memory per roomCode: Map<socketId, { micEnabled, speakerEnabled }>
  const getVoiceMap = (roomCode) => {
    if (!globalThis.__roomVoiceStates) globalThis.__roomVoiceStates = new Map();
    if (!globalThis.__roomVoiceStates.has(roomCode)) {
      globalThis.__roomVoiceStates.set(roomCode, new Map());
    }
    return globalThis.__roomVoiceStates.get(roomCode);
  };

  const cleanupVoicePeer = (roomCode, peerId, isRoomEmpty = false) => {
    if (!globalThis.__roomVoiceStates) return;
    const vMap = globalThis.__roomVoiceStates.get(roomCode);
    if (vMap) {
      vMap.delete(peerId);
      if (isRoomEmpty || vMap.size === 0) {
        globalThis.__roomVoiceStates.delete(roomCode);
      }
    }
    io.to(roomCode).emit('voice_peer_left', { peerId });
  };

  socket.on('voice_join', (initialState = {}) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;
    const vMap = getVoiceMap(room.code);
    const peerState = {
      micEnabled: Boolean(initialState.micEnabled),
      speakerEnabled: initialState.speakerEnabled !== false
    };
    vMap.set(socket.id, peerState);

    // Return all other peers currently in the room (whether or not they joined voice yet)
    const otherPeers = room.players
      .map(p => p.id)
      .filter(id => id !== socket.id);

    const statesObj = {};
    for (const [pid, st] of vMap.entries()) {
      statesObj[pid] = st;
    }

    socket.emit('voice_peers_list', {
      roomCode: room.code,
      peers: otherPeers,
      voiceStates: statesObj
    });

    // Inform existing room members about this peer
    socket.to(room.code).emit('voice_peer_joined', {
      peerId: socket.id,
      state: peerState
    });
  });

  socket.on('voice_state_update', (state = {}) => {
    const room = getRoomBySocket(socket.id);
    if (!room) return;
    const vMap = getVoiceMap(room.code);
    const prev = vMap.get(socket.id) || { micEnabled: false, speakerEnabled: true };
    const next = {
      micEnabled: typeof state.micEnabled === 'boolean' ? state.micEnabled : prev.micEnabled,
      speakerEnabled: typeof state.speakerEnabled === 'boolean' ? state.speakerEnabled : prev.speakerEnabled
    };
    vMap.set(socket.id, next);
    io.to(room.code).emit('voice_peer_state', {
      peerId: socket.id,
      state: next
    });
  });

  socket.on('voice_offer', ({ targetId, sdp }) => {
    const room = getRoomBySocket(socket.id);
    if (!room || !targetId || !sdp) return;
    if (!room.players.some(p => p.id === targetId)) return;
    io.to(targetId).emit('voice_offer', { fromId: socket.id, sdp });
  });

  socket.on('voice_answer', ({ targetId, sdp }) => {
    const room = getRoomBySocket(socket.id);
    if (!room || !targetId || !sdp) return;
    if (!room.players.some(p => p.id === targetId)) return;
    io.to(targetId).emit('voice_answer', { fromId: socket.id, sdp });
  });

  socket.on('voice_ice_candidate', ({ targetId, candidate }) => {
    const room = getRoomBySocket(socket.id);
    if (!room || !targetId || !candidate) return;
    if (!room.players.some(p => p.id === targetId)) return;
    io.to(targetId).emit('voice_ice_candidate', { fromId: socket.id, candidate });
  });

  // ==================== OFİS YILBAŞI ÖZEL SOCKET EVENTS ====================
  const broadcastOfficeState = (room) => {
    if (!room || !room.officeParty) return;
    room.players.forEach(p => {
      const payload = getPublicOfficePartyStateForPlayer(room, p.id);
      if (payload) {
        io.to(p.id).emit('office_party_state', payload);
      }
    });
  };

  const clearOfficeRoundTimer = (roomCode) => {
    const key = `office_${roomCode}`;
    if (activeTimers.has(key)) {
      clearTimeout(activeTimers.get(key));
      activeTimers.delete(key);
    }
  };

  const scheduleOfficeQuestionTimer = (room) => {
    clearOfficeRoundTimer(room.code);
    const s = room?.officeParty?.session;
    if (!s || (s.type !== 'who_am_i' && s.type !== 'who_am_i_photo') || s.phase !== 'question') return;
    const key = `office_${room.code}`;
    const qIdxSnapshot = s.qIndex;
    const timer = setTimeout(() => {
      activeTimers.delete(key);
      const curRoom = getRoom(room.code);
      const curS = curRoom?.officeParty?.session;
      if (!curS || curS.phase !== 'question' || curS.qIndex !== qIdxSnapshot) return;
      curS.phase = 'reveal';
      broadcastOfficeState(curRoom);
    }, (s.durationMs || 20000) + 250);
    activeTimers.set(key, timer);
  };

  socket.on('office_enter_hub', ({ setId } = {}, callback) => {
    const res = enterOfficePartyHub(socket.id, setId);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    io.to(res.room.code).emit('room_updated', res.room);
    broadcastOfficeState(res.room);
    io.emit('rooms_list_updated', getActiveRoomsList());
    callback?.({ success: true });
  });

  socket.on('office_select_set', ({ setId } = {}, callback) => {
    const res = selectOfficePartySet(socket.id, setId);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    io.to(res.room.code).emit('room_updated', res.room);
    broadcastOfficeState(res.room);
    callback?.({ success: true });
  });

  socket.on('office_start_minigame', ({ miniGame, options } = {}, callback) => {
    const res = launchOfficeMiniGame(socket.id, miniGame, options || {});
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    io.to(res.room.code).emit('room_updated', res.room);
    broadcastOfficeState(res.room);
    scheduleOfficeQuestionTimer(res.room);
    callback?.({ success: true });
  });

  socket.on('office_submit_answer', ({ optionIndex } = {}, callback) => {
    const res = submitOfficeTriviaAnswer(socket.id, optionIndex);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    if (res.autoRevealed) clearOfficeRoundTimer(res.room.code);
    broadcastOfficeState(res.room);
    callback?.({ success: true });
  });

  socket.on('office_wordlairon_guess', ({ guess } = {}, callback) => {
    const res = submitOfficeWordlaironGuess(socket.id, guess);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    broadcastOfficeState(res.room);
    callback?.({
      success: true,
      solved: res.solved,
      failed: res.failed,
      earned: res.earned,
      revealedTarget: res.revealedTarget
    });
  });

  socket.on('office_submit_vote', ({ candidateName } = {}, callback) => {
    const res = submitOfficeAwardVote(socket.id, candidateName);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    broadcastOfficeState(res.room);
    callback?.({ success: true });
  });

  socket.on('office_advance_phase', (_, callback) => {
    const res = advanceOfficePartyPhase(socket.id);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    clearOfficeRoundTimer(res.room.code);
    broadcastOfficeState(res.room);
    scheduleOfficeQuestionTimer(res.room);
    callback?.({ success: true });
  });

  socket.on('office_back_to_hub', (_, callback) => {
    const res = backOfficePartyToHub(socket.id);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    clearOfficeRoundTimer(res.room.code);
    broadcastOfficeState(res.room);
    callback?.({ success: true });
  });

  socket.on('office_reset_scores', (_, callback) => {
    const res = clearOfficePartyScores(socket.id);
    if (res.error) return callback?.({ success: false, error: res.error });
    touchRoomActivity(res.room.code);
    broadcastOfficeState(res.room);
    callback?.({ success: true });
  });

  socket.on('office_request_sync', () => {
    const room = getRoomBySocket(socket.id);
    if (!room || !room.officeParty) return;
    const payload = getPublicOfficePartyStateForPlayer(room, socket.id);
    if (payload) socket.emit('office_party_state', payload);
  });

  // Leave Room
  socket.on('leave_room', () => {
    const result = leaveRoom(socket.id);
    if (result && result.room) {
      socket.leave(result.room.code);
      const isEmpty = result.room.players.length === 0;
      cleanupVoicePeer(result.room.code, socket.id, isEmpty);
      if (isEmpty) {
        stopSnakeLoop(result.room.code);
        stopSurvivalLoop(result.room.code);
        stopRacingLoop(result.room.code);
        stopWipeoutLoop(result.room.code);
      }
      checkGameCompletion(result.room);
      io.to(result.room.code).emit('room_updated', result.room);
    }
    // Broadcast active rooms update to lobby/home
    io.emit('rooms_list_updated', getActiveRoomsList());
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[Socket] Disconnected: ${socket.id}`);
    const result = leaveRoom(socket.id);
    if (result && result.room) {
      const isEmpty = result.room.players.length === 0;
      cleanupVoicePeer(result.room.code, socket.id, isEmpty);
      if (isEmpty) {
        stopSnakeLoop(result.room.code);
        stopSurvivalLoop(result.room.code);
        stopRacingLoop(result.room.code);
        stopWipeoutLoop(result.room.code);
      }
      checkGameCompletion(result.room);
      io.to(result.room.code).emit('room_updated', result.room);
    }
    // Broadcast active rooms update to lobby/home
    io.emit('rooms_list_updated', getActiveRoomsList());
  });
});

// For client side routing in production
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('GameHub API Server Running.');
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 GameHub server running on http://localhost:${PORT}`);
});
