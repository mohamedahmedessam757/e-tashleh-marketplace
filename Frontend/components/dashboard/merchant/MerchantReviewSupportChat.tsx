import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { client as api } from '../../../services/api/client';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useOrderChatStore } from '../../../stores/useOrderChatStore';
import { getCurrentUserId } from '../../../utils/auth';

interface ReviewChatMessage {
  id: string;
  senderId?: string | null;
  senderRole?: string | null;
  text?: string;
  createdAt?: string;
}

interface ReviewSupportChat {
  id: string;
  type?: string;
  status?: string;
  unreadCount?: number;
  lastMessage?: string;
}

export const MerchantReviewSupportChat: React.FC = () => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const chats = useOrderChatStore((state) => state.chats);
  const fetchChats = useOrderChatStore((state) => state.fetchChats);
  const ensureInboxSocket = useOrderChatStore((state) => state.ensureInboxSocket);
  const currentUserId = getCurrentUserId();

  const supportChats = useMemo(
    () => chats.filter((chat) => chat.type === 'support' && chat.status !== 'CLOSED'),
    [chats],
  );
  const activeSupport = supportChats[0] as ReviewSupportChat | undefined;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ReviewChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadMessages = useCallback(async (chatId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/chats/${chatId}`);
      const rows = Array.isArray(response.data?.messages) ? response.data.messages : [];
      setMessages(rows.map((row: ReviewChatMessage & { sender_id?: string | null }) => ({
        id: row.id,
        senderId: row.senderId ?? row.sender_id ?? null,
        senderRole: row.senderRole ?? null,
        text: row.text,
        createdAt: row.createdAt,
      })));
      await api.post(`/chats/${chatId}/read`).catch(() => undefined);
      void fetchChats(true);
    } catch {
      setError(isAr ? 'تعذر تحميل محادثة الدعم.' : 'Could not load the support conversation.');
    } finally {
      setLoading(false);
    }
  }, [fetchChats, isAr]);

  useEffect(() => {
    ensureInboxSocket();
    void fetchChats(true);
  }, [ensureInboxSocket, fetchChats]);

  useEffect(() => {
    if (!open || !activeSupport?.id) return;
    void loadMessages(activeSupport.id);
    const socket = useOrderChatStore.getState().socket;
    if (!socket) return;
    socket.emit('joinChat', { chatId: activeSupport.id });
    const onNewMessage = (raw: ReviewChatMessage & { chatId?: string; chat_id?: string }) => {
      const chatId = raw.chatId || raw.chat_id;
      if (chatId && chatId !== activeSupport.id) return;
      setMessages((prev) => (prev.some((item) => item.id === raw.id) ? prev : [...prev, raw]));
    };
    socket.on('newMessage', onNewMessage);
    return () => {
      socket.off('newMessage', onNewMessage);
      socket.emit('leaveChat', { chatId: activeSupport.id });
    };
  }, [open, activeSupport?.id, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  const sendReply = async () => {
    const text = draft.trim();
    if (!text || !activeSupport?.id || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await api.post(`/chats/${activeSupport.id}/messages`, { text });
      const saved = response.data as ReviewChatMessage;
      setMessages((prev) => (prev.some((item) => item.id === saved.id) ? prev : [...prev, saved]));
      setDraft('');
      void fetchChats(true);
    } catch {
      setError(isAr ? 'تعذر إرسال الرد. حاول مرة أخرى.' : 'Could not send the reply. Try again.');
    } finally {
      setSending(false);
    }
  };

  if (!activeSupport) return null;

  const unread = supportChats.reduce((sum, chat) => sum + (chat.unreadCount || 0), 0);

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl border border-gold-500/30 bg-gold-500/10 hover:bg-gold-500/15 transition-colors text-start"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-gold-500/20 text-gold-400 flex items-center justify-center shrink-0">
            <LifeBuoy size={20} />
          </span>
          <span className="min-w-0">
            <span className="block text-white font-bold text-sm sm:text-base">
              {isAr ? 'الدعم الفني تواصل معك' : 'Support contacted you'}
            </span>
            <span className="block text-white/60 text-xs sm:text-sm truncate">
              {activeSupport.lastMessage || (isAr ? 'افتح المحادثة للرد على فريق الدعم' : 'Open the conversation to reply to support')}
            </span>
          </span>
        </span>
        {unread > 0 && (
          <span className="min-w-6 h-6 px-2 rounded-full bg-gold-500 text-black text-xs font-bold flex items-center justify-center shrink-0">
            {unread > 99 ? '+99' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 overflow-hidden">
          <div className="max-h-64 overflow-y-auto custom-scrollbar p-3 space-y-2">
            {loading ? (
              <p className="text-white/50 text-sm text-center py-6">
                {isAr ? 'جاري تحميل المحادثة...' : 'Loading conversation...'}
              </p>
            ) : messages.length === 0 ? (
              <p className="text-white/50 text-sm text-center py-6">
                {isAr ? 'لا توجد رسائل بعد.' : 'No messages yet.'}
              </p>
            ) : (
              messages.map((message) => {
                const mine = !!currentUserId && message.senderId === currentUserId;
                return (
                  <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${mine ? 'bg-gold-500 text-black' : 'bg-white/10 text-white'}`}>
                      {message.text || (isAr ? 'مرفق' : 'Attachment')}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
          <div className="border-t border-white/10 p-3 flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={2}
              placeholder={isAr ? 'اكتب ردك للدعم...' : 'Write your reply to support...'}
              className="flex-1 min-h-[44px] resize-none rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-gold-500"
            />
            <button
              type="button"
              onClick={() => void sendReply()}
              disabled={sending || !draft.trim()}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-gold-500 text-black flex items-center justify-center disabled:opacity-40"
              aria-label={isAr ? 'إرسال' : 'Send'}
            >
              <Send size={18} />
            </button>
          </div>
          {error && <p className="px-3 pb-3 text-sm text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
};
