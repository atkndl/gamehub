import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { useVoice } from '../../context/VoiceContext';
import { Send, MessageCircle, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

const QUICK_EMOJIS = ['👋', '🔥', '🏆', '😎', '😂', '👏', '🚀', '🎯', '🤔', '😱'];

export default function LiveChat({ title = "Canlı Sohbet & Reaksiyonlar", compact = false }) {
  const { chatMessages, sendChat, player, room } = useGame();
  const {
    micEnabled,
    speakerEnabled,
    micPermission,
    peerVoiceStates,
    speakingPeers,
    isSelfSpeaking,
    toggleMic,
    toggleSpeaker
  } = useVoice();

  const [text, setText] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChat(text.trim(), null);
    setText('');
  };

  const handleEmojiClick = (em) => {
    sendChat('', em);
  };

  // Players currently broadcasting mic in the room
  const activeMicPlayers = (room?.players || []).filter((p) => {
    if (p.id === player?.id) return micEnabled;
    return Boolean(peerVoiceStates[p.id]?.micEnabled);
  });

  const showVoiceStrip = activeMicPlayers.length > 0 || !speakerEnabled;

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs flex flex-col h-[340px] overflow-hidden">
      {/* Header with Voice Controls (Mikrofon & Hoparlör) */}
      <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
        <span className="font-heading font-black text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5 truncate">
          <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
          <span className="truncate">{title}</span>
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Microphone Toggle Button */}
          <button
            type="button"
            onClick={toggleMic}
            disabled={micPermission === 'requesting'}
            title={
              micEnabled
                ? 'Mikrofon Açık — Sesini kapatmak için tıkla'
                : micPermission === 'denied'
                ? 'Mikrofon izni reddedildi — Tarayıcıdan izin verip tekrar tıkla'
                : 'Mikrofon Kapalı — Konuşmak için tıkla'
            }
            className={`relative flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border transition active:scale-95 cursor-pointer ${
              micEnabled
                ? `bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-600 shadow-xs ${
                    isSelfSpeaking ? 'ring-2 ring-emerald-300 ring-offset-1' : ''
                  }`
                : micPermission === 'requesting'
                ? 'bg-amber-100 text-amber-700 border-amber-300 animate-pulse cursor-wait'
                : micPermission === 'denied'
                ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {micEnabled ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{micEnabled ? 'Açık' : 'Mikrofon'}</span>
          </button>

          {/* Speaker Toggle Button */}
          <button
            type="button"
            onClick={toggleSpeaker}
            title={
              speakerEnabled
                ? 'Hoparlör Açık — Karşı tarafın sesini kapatmak için tıkla'
                : 'Hoparlör Kapalı — Karşı tarafın sesini açmak için tıkla'
            }
            className={`flex items-center justify-center p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
              speakerEnabled
                ? 'bg-sky-50 hover:bg-sky-100 text-sky-600 border-sky-200'
                : 'bg-rose-500 hover:bg-rose-600 text-white border-rose-600 shadow-xs'
            }`}
          >
            {speakerEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Compact Active Voice Status Strip */}
      {showVoiceStrip && (
        <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 flex-wrap">
            {activeMicPlayers.map((p) => {
              const isSpeaking = Boolean(speakingPeers[p.id]);
              const isMe = p.id === player?.id;
              return (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                    isSpeaking
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs scale-105'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <Mic className={`w-2.5 h-2.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                  <span className="max-w-[76px] truncate">{isMe ? 'Sen' : p.name}</span>
                </span>
              );
            })}
          </div>
          {!speakerEnabled && (
            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1">
              <VolumeX className="w-2.5 h-2.5" />
              Ses Kapalı
            </span>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 p-3 overflow-y-auto space-y-2">
        {chatMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
            Henüz mesaj yok. Yazılı mesaj gönder veya üstteki mikrofon ile sesli konuş! 🎙️
          </div>
        ) : (
          chatMessages.map((msg) => {
            const isSelf = msg.senderId === player?.id;
            return (
              <div key={msg.id} className={`flex items-start gap-1.5 text-xs ${isSelf ? 'justify-end' : 'justify-start'}`}>
                {!isSelf && (
                  <span className="text-base select-none shrink-0">{msg.avatar}</span>
                )}
                <div
                  className={`rounded-2xl px-3 py-1.5 max-w-[82%] border shadow-2xs ${
                    isSelf
                      ? 'bg-emerald-500 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-800 border-slate-200/80'
                  }`}
                >
                  {!isSelf && (
                    <span className="font-bold text-[11px] text-slate-500 block -mb-0.5">
                      {msg.senderName}
                    </span>
                  )}
                  {msg.emoji ? (
                    <span className="text-2xl inline-block py-0.5 animate-bounce-subtle">{msg.emoji}</span>
                  ) : (
                    <span className="break-words leading-relaxed text-xs">{msg.message}</span>
                  )}
                </div>
                {isSelf && (
                  <span className="text-base select-none shrink-0">{msg.avatar}</span>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Emojis */}
      <div className="px-2.5 py-1.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1 overflow-x-auto">
        {QUICK_EMOJIS.map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => handleEmojiClick(em)}
            className="w-7 h-7 rounded-lg hover:bg-white text-base flex items-center justify-center transition active:scale-90 shrink-0 cursor-pointer"
            title="Hızlı Reaksiyon Gönder"
          >
            {em}
          </button>
        ))}
      </div>

      {/* Input bar */}
      <form onSubmit={handleSend} className="p-2 border-t border-slate-100 flex items-center gap-1.5 bg-white">
        <input
          type="text"
          maxLength={80}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Bir mesaj yaz..."
          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:border-emerald-500 bg-slate-50 focus:bg-white text-slate-800"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white transition active:scale-95 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
