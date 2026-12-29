import { toTurkishUpper, toTurkishLower } from './wordleLogic.js';

export const OFFICE_MINIGAMES = {
  who_am_i: { id: 'who_am_i', name: 'Ben Kimim?', icon: '💬' },
  who_am_i_photo: { id: 'who_am_i_photo', name: 'Ben Kimim — Resimli', icon: '🎭' },
  wordlairon: { id: 'wordlairon', name: 'Wordlairon', icon: '🟩' },
  office_awards: { id: 'office_awards', name: 'Ofisin Enleri', icon: '🏆' }
};

export function evaluateDynamicWordleGuess(target, guess) {
  const tLower = toTurkishLower(target);
  const gLower = toTurkishLower(guess);
  const len = tLower.length;
  const result = new Array(len).fill('absent');
  const counts = {};

  for (let i = 0; i < len; i++) {
    const ch = tLower[i];
    counts[ch] = (counts[ch] || 0) + 1;
  }

  for (let i = 0; i < len; i++) {
    if (gLower[i] === tLower[i]) {
      result[i] = 'correct';
      counts[gLower[i]]--;
    }
  }

  for (let i = 0; i < len; i++) {
    if (result[i] !== 'correct') {
      const ch = gLower[i];
      if (counts[ch] && counts[ch] > 0) {
        result[i] = 'present';
        counts[ch]--;
      }
    }
  }

  return result;
}

export function createOfficePartyState(players = [], selectedSetId = 'starter-yilbasi-2026') {
  const roomScores = {};
  players.forEach(p => {
    roomScores[p.id] = {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      total: 0,
      who_am_i: 0,
      who_am_i_photo: 0,
      wordlairon: 0
    };
  });

  return {
    selectedSetId,
    selectedSetName: '',
    wordlaironCount: 3, // 1 | 3 | 5 | 10
    activeMiniGame: null, // null = Party Hub
    roomScores,
    playedHistory: [],
    session: null
  };
}

export function syncOfficePartyPlayers(opState, players = []) {
  if (!opState) return;
  players.forEach(p => {
    if (!opState.roomScores[p.id]) {
      opState.roomScores[p.id] = {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        total: 0,
        who_am_i: 0,
        who_am_i_photo: 0,
        wordlairon: 0
      };
    } else {
      opState.roomScores[p.id].name = p.name;
      opState.roomScores[p.id].avatar = p.avatar;
    }
  });
}

function addRoomScore(opState, player, gameKey, delta) {
  if (!opState || !player || !delta) return;
  if (!opState.roomScores[player.id]) {
    opState.roomScores[player.id] = {
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      total: 0,
      who_am_i: 0,
      who_am_i_photo: 0,
      wordlairon: 0
    };
  }
  opState.roomScores[player.id].total += delta;
  if (typeof opState.roomScores[player.id][gameKey] === 'number') {
    opState.roomScores[player.id][gameKey] += delta;
  }
}

function getSortedRoomLeaderboard(opState, players = []) {
  syncOfficePartyPlayers(opState, players);
  const connectedIds = new Set(players.map(p => p.id));
  return Object.values(opState.roomScores)
    .map(entry => ({
      ...entry,
      isPresent: connectedIds.has(entry.id)
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'tr'));
}

export function startOfficeMiniGame(opState, players, miniGame, options = {}, setObj) {
  syncOfficePartyPlayers(opState, players);
  if (!setObj) return { error: 'Oyun seti bulunamadı.' };

  opState.selectedSetId = setObj.id;
  opState.selectedSetName = setObj.name;

  if (miniGame === 'who_am_i' || miniGame === 'who_am_i_photo') {
    const isPhoto = miniGame === 'who_am_i_photo';
    const rawList = isPhoto ? (setObj.whoAmIPhoto || []) : (setObj.whoAmI || []);
    if (!rawList.length) {
      return {
        error: isPhoto
          ? 'Bu sette hiç "Ben Kimim - Resimli" sorusu yok! Panelden fotoğraf ekle.'
          : 'Bu sette hiç "Ben Kimim" sorusu yok! Panelden soru ekle.'
      };
    }

    const sessionScores = {};
    players.forEach(p => { sessionScores[p.id] = 0; });

    opState.activeMiniGame = miniGame;
    opState.session = {
      type: miniGame,
      questions: rawList.map(q => ({ ...q })),
      qIndex: 0,
      phase: 'question', // question | reveal | summary
      startedAt: Date.now(),
      durationMs: 20000,
      answers: {}, // playerId -> { optionIndex, timeMs, isCorrect, points }
      sessionScores,
      scoredSummary: false
    };
    return { success: true };
  }

  if (miniGame === 'wordlairon') {
    const pool = (setObj.wordlaironWords || []).filter(w => w.length >= 3 && w.length <= 12);
    if (!pool.length) {
      return { error: 'Bu sette Wordlairon kelimesi yok! Panelden ofis kelimeleri ekle.' };
    }
    const allowedCounts = [1, 3, 5, 10];
    const reqCount = allowedCounts.includes(Number(options.wordCount)) ? Number(options.wordCount) : (opState.wordlaironCount || 3);
    opState.wordlaironCount = reqCount;

    // Shuffle pool ONCE so every player gets the EXACT SAME set of words in this match!
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const words = shuffled.slice(0, Math.min(reqCount, shuffled.length));

    const playerBoards = {};
    players.forEach(p => {
      playerBoards[p.id] = {
        wordIndex: 0,
        guessesByWord: words.map(() => []), // each guess: { word, statuses }
        solvedWords: words.map(() => false),
        failedWords: words.map(() => false),
        finishedAll: false,
        solvedCount: 0,
        points: 0,
        finishedAt: null
      };
    });

    opState.activeMiniGame = 'wordlairon';
    opState.session = {
      type: 'wordlairon',
      phase: 'playing', // playing | summary
      words, // same exact word array for everyone!
      wordCount: words.length,
      startedAt: Date.now(),
      firstSolvedByWord: words.map(() => null),
      playerBoards,
      scoredSummary: false
    };
    return { success: true };
  }

  if (miniGame === 'office_awards') {
    const topics = setObj.officeAwards?.topics || [];
    if (!topics.length) {
      return { error: 'Bu sette "Ofisin Enleri" başlığı yok! Panelden konu başlıkları ekle.' };
    }
    const candidates = (setObj.officeAwards?.candidates?.length
      ? setObj.officeAwards.candidates
      : setObj.roster?.length
      ? setObj.roster
      : players.map(p => p.name));

    if (!candidates.length) {
      return { error: 'Oylama için en az 1 aday ismi gerekiyor.' };
    }

    opState.activeMiniGame = 'office_awards';
    opState.session = {
      type: 'office_awards',
      topics: topics.map(t => ({ ...t })),
      candidates: [...candidates],
      topicIndex: 0,
      phase: 'voting', // voting | reveal | summary
      votes: {}, // playerId -> candidateName
      results: [], // { topicId, title, emoji, breakdown: [{ name, votes, percent }], winners: [], totalVotes }
      recordedHistory: false
    };
    return { success: true };
  }

  return { error: 'Bilinmeyen mini oyun.' };
}

export function handleTriviaAnswer(opState, players, playerId, optionIndex) {
  const s = opState?.session;
  if (!s || (s.type !== 'who_am_i' && s.type !== 'who_am_i_photo') || s.phase !== 'question') {
    return { error: 'Şu an cevap verilemez.' };
  }
  if (s.answers[playerId]) {
    return { error: 'Bu soruyu zaten cevapladın.' };
  }

  const q = s.questions[s.qIndex];
  const optIdx = Number(optionIndex);
  if (!q || !Number.isInteger(optIdx) || optIdx < 0 || optIdx >= q.options.length || !q.options[optIdx]) {
    return { error: 'Geçersiz şık.' };
  }

  const elapsed = Math.max(0, Date.now() - s.startedAt);
  const isCorrect = optIdx === q.correctIndex;
  const speedBonus = isCorrect ? Math.round(Math.max(0, 1 - elapsed / s.durationMs) * 80) : 0;
  const points = isCorrect ? (100 + speedBonus) : 0;

  s.answers[playerId] = {
    optionIndex: optIdx,
    timeMs: elapsed,
    isCorrect,
    points
  };

  if (points > 0) {
    s.sessionScores[playerId] = (s.sessionScores[playerId] || 0) + points;
    const player = players.find(p => p.id === playerId);
    addRoomScore(opState, player, s.type, points);
  }

  // Auto-reveal if every connected player has answered!
  const allAnswered = players.every(p => Boolean(s.answers[p.id]));
  if (allAnswered) {
    s.phase = 'reveal';
  }

  return { success: true, autoRevealed: allAnswered };
}

export function handleWordlaironGuess(opState, players, playerId, rawGuess) {
  const s = opState?.session;
  if (!s || s.type !== 'wordlairon' || s.phase !== 'playing') {
    return { error: 'Wordlairon şu an aktif değil.' };
  }

  let board = s.playerBoards[playerId];
  if (!board) {
    board = {
      wordIndex: 0,
      guessesByWord: s.words.map(() => []),
      solvedWords: s.words.map(() => false),
      failedWords: s.words.map(() => false),
      finishedAll: false,
      solvedCount: 0,
      points: 0,
      finishedAt: null
    };
    s.playerBoards[playerId] = board;
  }

  if (board.finishedAll) {
    return { error: 'Tüm kelimeleri tamamladın!' };
  }

  const wIdx = board.wordIndex;
  const target = s.words[wIdx];
  const guess = toTurkishUpper(String(rawGuess || '').trim()).replace(/[^A-ZÇĞİÖŞÜ]/g, '');

  if (guess.length !== target.length) {
    return { error: `Kelime tam ${target.length} harfli olmalı!` };
  }

  const curGuesses = board.guessesByWord[wIdx];
  if (curGuesses.length >= 6) {
    return { error: 'Bu kelime için deneme hakkın doldu.' };
  }

  const statuses = evaluateDynamicWordleGuess(target, guess);
  curGuesses.push({ word: guess, statuses });

  const solved = statuses.every(st => st === 'correct');
  const failed = !solved && curGuesses.length >= 6;
  let earned = 0;

  if (solved) {
    board.solvedWords[wIdx] = true;
    board.solvedCount += 1;
    const attemptBonus = Math.max(50, 170 - (curGuesses.length - 1) * 22);
    let firstBonus = 0;
    if (!s.firstSolvedByWord[wIdx]) {
      s.firstSolvedByWord[wIdx] = playerId;
      firstBonus = 30;
    }
    earned = attemptBonus + firstBonus;
    board.points += earned;
    const player = players.find(p => p.id === playerId);
    addRoomScore(opState, player, 'wordlairon', earned);
  } else if (failed) {
    board.failedWords[wIdx] = true;
  }

  let advancedWord = false;
  if (solved || failed) {
    if (wIdx + 1 < s.words.length) {
      board.wordIndex = wIdx + 1;
      advancedWord = true;
    } else {
      board.finishedAll = true;
      board.finishedAt = Date.now();
    }
  }

  // Check if all players finished all words
  const allFinished = players.length > 0 && players.every(p => s.playerBoards[p.id]?.finishedAll);
  if (allFinished) {
    finalizeWordlairon(opState, players);
  }

  return {
    success: true,
    solved,
    failed,
    earned,
    revealedTarget: (solved || failed) ? target : null,
    advancedWord,
    allFinished
  };
}

export function finalizeWordlairon(opState, players) {
  const s = opState?.session;
  if (!s || s.type !== 'wordlairon') return;
  s.phase = 'summary';
  if (!s.scoredSummary) {
    s.scoredSummary = true;
    const ranking = players
      .map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        points: s.playerBoards[p.id]?.points || 0,
        solvedCount: s.playerBoards[p.id]?.solvedCount || 0
      }))
      .sort((a, b) => b.points - a.points || b.solvedCount - a.solvedCount);

    const winner = ranking[0];
    opState.playedHistory.unshift({
      id: `hist-${Date.now()}`,
      miniGame: 'wordlairon',
      title: `Wordlairon (${s.wordCount} Kelime)`,
      icon: '🟩',
      winnerName: winner?.name || '—',
      winnerAvatar: winner?.avatar || '🏆',
      winnerScore: winner?.points || 0,
      playedAt: Date.now()
    });
  }
}

export function handleAwardVote(opState, players, playerId, candidateName) {
  const s = opState?.session;
  if (!s || s.type !== 'office_awards' || s.phase !== 'voting') {
    return { error: 'Şu an oylama aktif değil.' };
  }
  if (!s.candidates.includes(candidateName)) {
    return { error: 'Geçersiz aday.' };
  }

  s.votes[playerId] = candidateName;

  const allVoted = players.length > 0 && players.every(p => Boolean(s.votes[p.id]));
  if (allVoted) {
    revealCurrentAwardRound(opState);
  }

  return { success: true, autoRevealed: allVoted };
}

export function revealCurrentAwardRound(opState) {
  const s = opState?.session;
  if (!s || s.type !== 'office_awards' || s.phase !== 'voting') return;

  const topic = s.topics[s.topicIndex];
  const counts = {};
  s.candidates.forEach(c => { counts[c] = 0; });
  const voteList = Object.values(s.votes);
  voteList.forEach(name => {
    counts[name] = (counts[name] || 0) + 1;
  });

  const totalVotes = voteList.length;
  const breakdown = Object.entries(counts)
    .map(([name, count]) => ({
      name,
      votes: count,
      percent: totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
    }))
    .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name, 'tr'));

  const maxVotes = breakdown[0]?.votes || 0;
  const winners = maxVotes > 0 ? breakdown.filter(b => b.votes === maxVotes).map(b => b.name) : [];

  const roundResult = {
    topicId: topic.id,
    title: topic.title,
    emoji: topic.emoji || '🏆',
    totalVotes,
    winners,
    winnerPercent: breakdown[0]?.percent || 0,
    breakdown
  };

  s.results[s.topicIndex] = roundResult;
  s.phase = 'reveal';
}

export function advanceOfficePhase(opState, players) {
  const s = opState?.session;
  if (!s) return { error: 'Aktif oyun yok.' };

  if (s.type === 'who_am_i' || s.type === 'who_am_i_photo') {
    if (s.phase === 'question') {
      s.phase = 'reveal';
      return { success: true };
    }
    if (s.phase === 'reveal') {
      if (s.qIndex + 1 < s.questions.length) {
        s.qIndex += 1;
        s.phase = 'question';
        s.answers = {};
        s.startedAt = Date.now();
        return { success: true };
      } else {
        s.phase = 'summary';
        if (!s.scoredSummary) {
          s.scoredSummary = true;
          const ranking = players
            .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, points: s.sessionScores[p.id] || 0 }))
            .sort((a, b) => b.points - a.points);
          const winner = ranking[0];
          opState.playedHistory.unshift({
            id: `hist-${Date.now()}`,
            miniGame: s.type,
            title: s.type === 'who_am_i_photo' ? 'Ben Kimim — Resimli' : 'Ben Kimim?',
            icon: s.type === 'who_am_i_photo' ? '🎭' : '💬',
            winnerName: winner?.name || '—',
            winnerAvatar: winner?.avatar || '🏆',
            winnerScore: winner?.points || 0,
            playedAt: Date.now()
          });
        }
        return { success: true };
      }
    }
  }

  if (s.type === 'wordlairon') {
    if (s.phase === 'playing') {
      finalizeWordlairon(opState, players);
      return { success: true };
    }
  }

  if (s.type === 'office_awards') {
    if (s.phase === 'voting') {
      revealCurrentAwardRound(opState);
      return { success: true };
    }
    if (s.phase === 'reveal') {
      if (s.topicIndex + 1 < s.topics.length) {
        s.topicIndex += 1;
        s.phase = 'voting';
        s.votes = {};
        return { success: true };
      } else {
        s.phase = 'summary';
        if (!s.recordedHistory) {
          s.recordedHistory = true;
          opState.playedHistory.unshift({
            id: `hist-${Date.now()}`,
            miniGame: 'office_awards',
            title: `Ofisin Enleri (${s.results.length} Ödül)`,
            icon: '🏆',
            winnerName: `${s.results.length} Kategori Seçildi`,
            winnerAvatar: '🎉',
            awardsSummary: s.results.map(r => ({
              emoji: r.emoji,
              title: r.title,
              winner: r.winners.join(' & ') || 'Oy Yok',
              percent: r.winnerPercent
            })),
            playedAt: Date.now()
          });
        }
        return { success: true };
      }
    }
  }

  return { success: true };
}

export function returnOfficeToHub(opState) {
  if (!opState) return;
  opState.activeMiniGame = null;
  opState.session = null;
}

export function resetOfficeRoomScores(opState, players) {
  if (!opState) return;
  opState.roomScores = {};
  opState.playedHistory = [];
  syncOfficePartyPlayers(opState, players);
}

/**
 * Builds a cheat-safe, lightweight payload tailored for a specific player socket!
 */
export function buildPublicOfficeState(opState, players, viewerId) {
  if (!opState) return null;
  const leaderboard = getSortedRoomLeaderboard(opState, players);
  const s = opState.session;

  let publicSession = null;

  if (s && (s.type === 'who_am_i' || s.type === 'who_am_i_photo')) {
    const q = s.questions[s.qIndex];
    const isReveal = s.phase === 'reveal';
    const isPhoto = s.type === 'who_am_i_photo';

    // Option vote breakdown shown during reveal
    const optionCounts = [0, 0, 0, 0];
    Object.values(s.answers).forEach(ans => {
      if (ans && ans.optionIndex >= 0 && ans.optionIndex < 4) optionCounts[ans.optionIndex]++;
    });

    const sessionRanking = players
      .map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        points: s.sessionScores[p.id] || 0,
        lastAnswer: isReveal ? (s.answers[p.id] || null) : { answered: Boolean(s.answers[p.id]) }
      }))
      .sort((a, b) => b.points - a.points);

    publicSession = {
      type: s.type,
      phase: s.phase,
      qIndex: s.qIndex,
      totalQuestions: s.questions.length,
      startedAt: s.startedAt,
      durationMs: s.durationMs,
      answeredCount: Object.keys(s.answers).length,
      totalPlayers: players.length,
      myAnswer: s.answers[viewerId] || null,
      question: q
        ? {
            id: q.id,
            quote: q.quote || '',
            hint: q.hint || '',
            // During question phase send ONLY silhouette! On reveal send the original full-color portrait!
            image: isPhoto ? (isReveal ? (q.photoData || q.silhouetteData) : (q.silhouetteData || q.photoData)) : null,
            isSilhouette: isPhoto && !isReveal,
            options: q.options,
            correctIndex: isReveal ? q.correctIndex : null
          }
        : null,
      optionCounts: isReveal ? optionCounts : null,
      sessionRanking
    };
  } else if (s && s.type === 'wordlairon') {
    const myBoard = s.playerBoards[viewerId] || {
      wordIndex: 0,
      guessesByWord: s.words.map(() => []),
      solvedWords: s.words.map(() => false),
      failedWords: s.words.map(() => false),
      finishedAll: false,
      solvedCount: 0,
      points: 0
    };
    const curWord = s.words[myBoard.wordIndex] || s.words[s.words.length - 1] || '';
    const myCurrentGuesses = myBoard.guessesByWord[myBoard.wordIndex] || [];

    // Build keyboard status map for current word
    const keyStatuses = {};
    const rank = { absent: 1, present: 2, correct: 3 };
    myCurrentGuesses.forEach(g => {
      for (let i = 0; i < g.word.length; i++) {
        const ch = g.word[i];
        const st = g.statuses[i];
        if (!keyStatuses[ch] || rank[st] > rank[keyStatuses[ch]]) {
          keyStatuses[ch] = st;
        }
      }
    });

    const playersProgress = players
      .map(p => {
        const b = s.playerBoards[p.id];
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          solvedCount: b?.solvedCount || 0,
          currentWord: Math.min(s.wordCount, (b?.wordIndex || 0) + (b?.finishedAll ? 0 : 1)),
          finishedAll: Boolean(b?.finishedAll),
          points: b?.points || 0
        };
      })
      .sort((a, b) => b.points - a.points || b.solvedCount - a.solvedCount);

    publicSession = {
      type: 'wordlairon',
      phase: s.phase,
      wordCount: s.wordCount,
      myBoard: {
        wordIndex: myBoard.wordIndex,
        wordLength: curWord.length,
        guesses: myCurrentGuesses,
        keyStatuses,
        solvedWords: myBoard.solvedWords,
        failedWords: myBoard.failedWords,
        solvedCount: myBoard.solvedCount,
        finishedAll: myBoard.finishedAll,
        points: myBoard.points,
        // Reveal already-finished words back to the player so they can see what they missed/solved!
        revealedHistory: s.words.map((w, idx) =>
          (myBoard.solvedWords[idx] || myBoard.failedWords[idx] || s.phase === 'summary') ? w : null
        )
      },
      // Full word list revealed only at summary
      allWords: s.phase === 'summary' ? s.words : null,
      playersProgress
    };
  } else if (s && s.type === 'office_awards') {
    const topic = s.topics[s.topicIndex];
    publicSession = {
      type: 'office_awards',
      phase: s.phase,
      topicIndex: s.topicIndex,
      totalTopics: s.topics.length,
      topic: topic || null,
      candidates: s.candidates,
      myVote: s.votes[viewerId] || null,
      votedCount: Object.keys(s.votes).length,
      totalPlayers: players.length,
      currentResult: s.phase === 'reveal' ? (s.results[s.topicIndex] || null) : null,
      allResults: s.results
    };
  }

  return {
    selectedSetId: opState.selectedSetId,
    selectedSetName: opState.selectedSetName,
    wordlaironCount: opState.wordlaironCount,
    activeMiniGame: opState.activeMiniGame,
    leaderboard,
    playedHistory: opState.playedHistory.slice(0, 12),
    session: publicSession
  };
}
