import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from './GameContext';

const VoiceContext = createContext();

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};

export function VoiceProvider({ children }) {
  const { socket, room, player, showToast } = useGame();

  const [micEnabled, setMicEnabled] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [micPermission, setMicPermission] = useState('prompt'); // 'prompt' | 'requesting' | 'granted' | 'denied' | 'unsupported'
  const [peerVoiceStates, setPeerVoiceStates] = useState({}); // { [socketId]: { micEnabled, speakerEnabled } }
  const [speakingPeers, setSpeakingPeers] = useState({}); // { [socketId]: boolean }

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map()); // peerId -> { pc, audioEl, makingOffer, ignoreOffer, isSettingRemoteAnswerPending, pendingCandidates, analyser, sourceNode }
  const micEnabledRef = useRef(false);
  const speakerEnabledRef = useRef(true);
  const activeRoomCodeRef = useRef(null);
  const audioCtxRef = useRef(null);
  const localAnalyserRef = useRef(null);
  const localSourceRef = useRef(null);
  const autoplayBlockedRef = useRef(false);

  micEnabledRef.current = micEnabled;
  speakerEnabledRef.current = speakerEnabled;

  // Ensure shared AudioContext for lightweight speaking-level detection (never blocks WebRTC audio)
  const getAudioContext = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const attachAnalyser = useCallback((stream) => {
    try {
      const ctx = getAudioContext();
      if (!ctx || !stream) return null;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);
      return { source, analyser };
    } catch {
      return null;
    }
  }, [getAudioContext]);

  // Clean up a single peer connection
  const closePeer = useCallback((peerId) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    try {
      if (entry.sourceNode) entry.sourceNode.disconnect();
    } catch {}
    try {
      if (entry.audioEl) {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      }
    } catch {}
    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
    } catch {}
    peersRef.current.delete(peerId);
    setSpeakingPeers(prev => {
      if (!prev[peerId]) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  // Clean up all peers and stop local microphone tracks completely
  const teardownAllVoice = useCallback(() => {
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
    try {
      if (localSourceRef.current) {
        localSourceRef.current.disconnect();
        localSourceRef.current = null;
      }
      localAnalyserRef.current = null;
    } catch {}
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => {
        try { t.stop(); } catch {}
      });
      localStreamRef.current = null;
    }
    setMicEnabled(false);
    micEnabledRef.current = false;
    setPeerVoiceStates({});
    setSpeakingPeers({});
  }, [closePeer]);

  // Helper to send SDP offer safely via Perfect Negotiation
  const negotiateWithPeer = useCallback(async (peerId, entry) => {
    if (!entry || !entry.pc || entry.pc.signalingState === 'closed') return;
    if (entry.makingOffer) return;
    try {
      entry.makingOffer = true;
      await entry.pc.setLocalDescription();
      if (entry.pc.localDescription) {
        socket.emit('voice_offer', {
          targetId: peerId,
          sdp: entry.pc.localDescription
        });
      }
    } catch (err) {
      console.warn('[Voice] Negotiation error:', err);
    } finally {
      entry.makingOffer = false;
    }
  }, [socket]);

  // Create or retrieve RTCPeerConnection for a remote player in the room
  const getOrCreatePeer = useCallback((peerId, shouldInitiate = false) => {
    if (!peerId || peerId === socket.id) return null;
    const existing = peersRef.current.get(peerId);
    if (existing && existing.pc.signalingState !== 'closed') {
      return existing;
    }

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const entry = {
      pc,
      audioEl: null,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      pendingCandidates: [],
      analyser: null,
      sourceNode: null
    };
    peersRef.current.set(peerId, entry);

    // ICE candidates -> send to peer via Socket.IO
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('voice_ice_candidate', {
          targetId: peerId,
          candidate: event.candidate
        });
      }
    };

    // Automatic ICE restart if connection drops temporarily
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        try {
          pc.restartIce();
        } catch {}
      }
    };

    // Receive remote peer audio track
    pc.ontrack = (event) => {
      const remoteStream = (event.streams && event.streams[0]) || new MediaStream([event.track]);
      if (!entry.audioEl) {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        entry.audioEl = audio;
      }
      entry.audioEl.srcObject = remoteStream;
      entry.audioEl.muted = !speakerEnabledRef.current;
      entry.audioEl.volume = speakerEnabledRef.current ? 1.0 : 0.0;

      const playPromise = entry.audioEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          autoplayBlockedRef.current = true;
        });
      }

      // Attach speaking indicator analyser for remote peer
      if (!entry.analyser) {
        const res = attachAnalyser(remoteStream);
        if (res) {
          entry.sourceNode = res.source;
          entry.analyser = res.analyser;
        }
      }
    };

    // Perfect Negotiation handler
    pc.onnegotiationneeded = () => {
      negotiateWithPeer(peerId, entry);
    };

    // Only the initiator adds the initial transceiver / track to avoid duplicate m-lines on answer
    if (shouldInitiate) {
      if (localStreamRef.current) {
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
          pc.addTrack(audioTrack, localStreamRef.current);
        }
      } else {
        // Establish listen-only channel upfront so incoming voice arrives immediately
        try {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        } catch {}
      }
    }

    return entry;
  }, [socket, attachAnalyser, negotiateWithPeer]);

  // Attach newly acquired local mic track to all existing peers in the room
  const attachLocalTrackToAllPeers = useCallback(async (stream) => {
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    const currentRoomPlayers = room?.players || [];
    const targetIds = new Set([
      ...Array.from(peersRef.current.keys()),
      ...currentRoomPlayers.map(p => p.id).filter(id => id && id !== socket.id)
    ]);

    for (const peerId of targetIds) {
      let entry = peersRef.current.get(peerId);
      if (!entry || entry.pc.signalingState === 'closed') {
        entry = getOrCreatePeer(peerId, true);
        continue; // getOrCreatePeer already calls addTrack since localStreamRef is set
      }

      const pc = entry.pc;
      const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
      const audioTransceiver = transceivers.find(
        t => t.sender?.track?.kind === 'audio' || t.receiver?.track?.kind === 'audio'
      );

      if (audioTransceiver) {
        try {
          await audioTransceiver.sender.replaceTrack(audioTrack);
          if (audioTransceiver.direction !== 'sendrecv') {
            audioTransceiver.direction = 'sendrecv';
            if (pc.signalingState === 'stable') {
              negotiateWithPeer(peerId, entry);
            }
          }
        } catch (err) {
          console.warn('[Voice] replaceTrack failed, falling back to addTrack:', err);
          try {
            pc.addTrack(audioTrack, stream);
          } catch {}
        }
      } else {
        try {
          pc.addTrack(audioTrack, stream);
        } catch {}
      }
    }
  }, [room?.players, socket.id, getOrCreatePeer, negotiateWithPeer]);

  // Unlock any autoplay-blocked audio elements on next user interaction
  useEffect(() => {
    const unlockAudio = () => {
      if (autoplayBlockedRef.current) {
        autoplayBlockedRef.current = false;
        peersRef.current.forEach((entry) => {
          if (entry.audioEl && speakerEnabledRef.current) {
            entry.audioEl.play().catch(() => {});
          }
        });
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Room lifecycle: join voice signaling when entering a room, teardown when leaving
  useEffect(() => {
    const roomCode = room?.code || null;

    if (!roomCode) {
      if (activeRoomCodeRef.current) {
        activeRoomCodeRef.current = null;
        teardownAllVoice();
      }
      return;
    }

    if (activeRoomCodeRef.current !== roomCode) {
      if (activeRoomCodeRef.current) {
        teardownAllVoice();
      }
      activeRoomCodeRef.current = roomCode;
      socket.emit('voice_join', {
        micEnabled: micEnabledRef.current,
        speakerEnabled: speakerEnabledRef.current
      });
    }
  }, [room?.code, socket, teardownAllVoice]);

  // Clean up voice on unmount
  useEffect(() => {
    return () => {
      teardownAllVoice();
    };
  }, [teardownAllVoice]);

  // Socket.IO WebRTC Signaling Listeners
  useEffect(() => {
    const handlePeersList = ({ peers = [], voiceStates = {} }) => {
      setPeerVoiceStates(voiceStates);
      peers.forEach((peerId) => {
        if (peerId !== socket.id) {
          // Deterministic initiator: higher socket ID initiates to avoid offer glare
          const shouldInitiate = socket.id > peerId;
          getOrCreatePeer(peerId, shouldInitiate);
        }
      });
    };

    const handlePeerJoined = ({ peerId, state }) => {
      if (!peerId || peerId === socket.id) return;
      if (state) {
        setPeerVoiceStates(prev => ({ ...prev, [peerId]: state }));
      }
      const shouldInitiate = socket.id > peerId;
      getOrCreatePeer(peerId, shouldInitiate);
    };

    const handlePeerLeft = ({ peerId }) => {
      if (!peerId) return;
      closePeer(peerId);
      setPeerVoiceStates(prev => {
        if (!prev[peerId]) return prev;
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
    };

    const handlePeerState = ({ peerId, state }) => {
      if (!peerId || !state) return;
      setPeerVoiceStates(prev => ({ ...prev, [peerId]: state }));
    };

    const handleOffer = async ({ fromId, sdp }) => {
      if (!fromId || !sdp || !activeRoomCodeRef.current) return;
      const entry = getOrCreatePeer(fromId, false);
      if (!entry) return;
      const pc = entry.pc;

      const polite = socket.id < fromId;
      const readyForOffer = !entry.makingOffer && (pc.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
      const offerCollision = !readyForOffer;

      entry.ignoreOffer = !polite && offerCollision;
      if (entry.ignoreOffer) return;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));

        // If we already have a local mic stream, bind it to the matched transceiver before answering
        if (localStreamRef.current) {
          const audioTrack = localStreamRef.current.getAudioTracks()[0];
          if (audioTrack) {
            const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
            const audioTransceiver = transceivers.find(
              t => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio'
            );
            if (audioTransceiver) {
              if (audioTransceiver.sender.track !== audioTrack) {
                await audioTransceiver.sender.replaceTrack(audioTrack);
              }
              if (audioTransceiver.direction !== 'sendrecv') {
                audioTransceiver.direction = 'sendrecv';
              }
            } else {
              pc.addTrack(audioTrack, localStreamRef.current);
            }
          }
        }

        // Flush buffered ICE candidates now that remote description is set
        while (entry.pendingCandidates.length > 0) {
          const cand = entry.pendingCandidates.shift();
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }

        await pc.setLocalDescription();
        if (pc.localDescription) {
          socket.emit('voice_answer', {
            targetId: fromId,
            sdp: pc.localDescription
          });
        }
      } catch (err) {
        console.warn('[Voice] Error handling offer:', err);
      }
    };

    const handleAnswer = async ({ fromId, sdp }) => {
      if (!fromId || !sdp) return;
      const entry = peersRef.current.get(fromId);
      if (!entry || entry.pc.signalingState === 'closed') return;
      const pc = entry.pc;

      try {
        entry.isSettingRemoteAnswerPending = true;
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        entry.isSettingRemoteAnswerPending = false;

        while (entry.pendingCandidates.length > 0) {
          const cand = entry.pendingCandidates.shift();
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
      } catch (err) {
        entry.isSettingRemoteAnswerPending = false;
        console.warn('[Voice] Error handling answer:', err);
      }
    };

    const handleIceCandidate = async ({ fromId, candidate }) => {
      if (!fromId || !candidate) return;
      const entry = peersRef.current.get(fromId);
      if (!entry || entry.pc.signalingState === 'closed') return;

      if (!entry.pc.remoteDescription || !entry.pc.remoteDescription.type) {
        entry.pendingCandidates.push(candidate);
        return;
      }
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        if (!entry.ignoreOffer) {
          console.warn('[Voice] Error adding ICE candidate:', err);
        }
      }
    };

    socket.on('voice_peers_list', handlePeersList);
    socket.on('voice_peer_joined', handlePeerJoined);
    socket.on('voice_peer_left', handlePeerLeft);
    socket.on('voice_peer_state', handlePeerState);
    socket.on('voice_offer', handleOffer);
    socket.on('voice_answer', handleAnswer);
    socket.on('voice_ice_candidate', handleIceCandidate);

    return () => {
      socket.off('voice_peers_list', handlePeersList);
      socket.off('voice_peer_joined', handlePeerJoined);
      socket.off('voice_peer_left', handlePeerLeft);
      socket.off('voice_peer_state', handlePeerState);
      socket.off('voice_offer', handleOffer);
      socket.off('voice_answer', handleAnswer);
      socket.off('voice_ice_candidate', handleIceCandidate);
    };
  }, [socket, getOrCreatePeer, closePeer]);

  // Lightweight speaking-activity detector (every 150ms)
  useEffect(() => {
    if (!room?.code) return;
    const buffer = new Uint8Array(128);

    const getRms = (analyser) => {
      if (!analyser) return 0;
      analyser.getByteTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i++) {
        const v = (buffer[i] - 128) / 128;
        sum += v * v;
      }
      return Math.sqrt(sum / buffer.length);
    };

    const interval = setInterval(() => {
      const next = {};
      let changed = false;

      if (micEnabledRef.current && localAnalyserRef.current && socket.id) {
        if (getRms(localAnalyserRef.current) > 0.025) {
          next[socket.id] = true;
        }
      }

      if (speakerEnabledRef.current) {
        peersRef.current.forEach((entry, peerId) => {
          if (entry.analyser && getRms(entry.analyser) > 0.022) {
            next[peerId] = true;
          }
        });
      }

      setSpeakingPeers(prev => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(next);
        if (prevKeys.length !== nextKeys.length) {
          changed = true;
        } else {
          for (const k of nextKeys) {
            if (!prev[k]) {
              changed = true;
              break;
            }
          }
        }
        return changed ? next : prev;
      });
    }, 150);

    return () => clearInterval(interval);
  }, [room?.code, socket.id]);

  // Toggle Microphone (requests browser permission on first activation, then toggles track.enabled)
  const toggleMic = useCallback(async () => {
    if (!room?.code) return;

    // If we already have a live microphone stream, just toggle enabled immediately
    if (localStreamRef.current) {
      const tracks = localStreamRef.current.getAudioTracks();
      const liveTrack = tracks.find(t => t.readyState === 'live');
      if (liveTrack) {
        const nextEnabled = !micEnabledRef.current;
        liveTrack.enabled = nextEnabled;
        setMicEnabled(nextEnabled);
        micEnabledRef.current = nextEnabled;
        socket.emit('voice_state_update', {
          micEnabled: nextEnabled,
          speakerEnabled: speakerEnabledRef.current
        });
        showToast(nextEnabled ? '🎙️ Mikrofon açıldı' : '🔇 Mikrofon kapatıldı', 1800);
        return;
      }
    }

    // First-time activation: request browser microphone permission
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicPermission('unsupported');
      showToast('⚠️ Tarayıcın mikrofon erişimini desteklemiyor (HTTPS gerekli).', 3500);
      return;
    }

    try {
      setMicPermission('requesting');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      // Handle case where user left the room while permission popup was open
      if (!activeRoomCodeRef.current) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }

      localStreamRef.current = stream;
      setMicPermission('granted');
      setMicEnabled(true);
      micEnabledRef.current = true;

      // Setup local speaking-level analyser
      const res = attachAnalyser(stream);
      if (res) {
        localSourceRef.current = res.source;
        localAnalyserRef.current = res.analyser;
      }

      // Attach audio track to all room peers
      await attachLocalTrackToAllPeers(stream);

      socket.emit('voice_state_update', {
        micEnabled: true,
        speakerEnabled: speakerEnabledRef.current
      });
      showToast('🎙️ Mikrofon izni verildi ve açıldı!', 2200);
    } catch (err) {
      console.warn('[Voice] Mic permission error:', err);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setMicPermission('denied');
        showToast('🚫 Mikrofon izni reddedildi. Tarayıcı adres çubuğundan izin verebilirsin.', 4000);
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setMicPermission('denied');
        showToast('⚠️ Bağlı bir mikrofon cihazı bulunamadı.', 3500);
      } else {
        setMicPermission('prompt');
        showToast('⚠️ Mikrofon açılamadı. Tekrar dene.', 3000);
      }
    }
  }, [room?.code, socket, showToast, attachAnalyser, attachLocalTrackToAllPeers]);

  // Toggle Speaker (controls whether incoming voice from other players is heard)
  const toggleSpeaker = useCallback(() => {
    const nextEnabled = !speakerEnabledRef.current;
    setSpeakerEnabled(nextEnabled);
    speakerEnabledRef.current = nextEnabled;

    peersRef.current.forEach((entry) => {
      if (entry.audioEl) {
        entry.audioEl.muted = !nextEnabled;
        entry.audioEl.volume = nextEnabled ? 1.0 : 0.0;
        if (nextEnabled) {
          entry.audioEl.play().catch(() => {});
        }
      }
    });

    if (room?.code) {
      socket.emit('voice_state_update', {
        micEnabled: micEnabledRef.current,
        speakerEnabled: nextEnabled
      });
    }

    showToast(
      nextEnabled ? '🔊 Sesli sohbet sesi açıldı' : '🔇 Karşı tarafın sesi kapatıldı',
      1800
    );
  }, [room?.code, socket, showToast]);

  const isSelfSpeaking = Boolean(player?.id && speakingPeers[player.id]);

  return (
    <VoiceContext.Provider
      value={{
        micEnabled,
        speakerEnabled,
        micPermission,
        peerVoiceStates,
        speakingPeers,
        isSelfSpeaking,
        toggleMic,
        toggleSpeaker
      }}
    >
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error('useVoice must be used within a VoiceProvider');
  }
  return ctx;
}
