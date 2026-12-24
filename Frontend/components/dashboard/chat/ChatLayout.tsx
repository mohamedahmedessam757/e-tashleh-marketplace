import React, { useEffect, useRef } from 'react';
import { ChatList } from './ChatList';
import { ChatWindow } from './ChatWindow';
import { GlassCard } from '../../ui/GlassCard';
import { useChatStore } from '../../../stores/useChatStore';
import { useOrderChatStore } from '../../../stores/useOrderChatStore';
import { useLanguage } from '../../../contexts/LanguageContext';

interface ChatLayoutProps {
  onNavigateToCheckout: () => void;
  onNavigateToOrder?: (orderId: string) => void;
  viewId?: string;
}

export const ChatLayout: React.FC<ChatLayoutProps> = ({
  onNavigateToCheckout,
  onNavigateToOrder,
  viewId,
}) => {
  const { language } = useLanguage();
  const { setActiveChat: setSupportChat, chats: supportChats, activeChatId } = useChatStore();
  const {
    activeChat,
    loadChat,
    error: chatError,
    isChatContentLoading,
  } = useOrderChatStore();
  const openingViewIdRef = useRef<string | null>(null);

  const hasActiveChat = !!activeChatId || !!activeChat;
  const viewChatReady = !!viewId && (activeChat?.id === viewId || activeChatId === viewId);

  useEffect(() => {
    if (!viewId) {
      openingViewIdRef.current = null;
      return;
    }

    if (activeChat?.id === viewId || activeChatId === viewId) {
      openingViewIdRef.current = viewId;
      return;
    }

    const isSupportChat = supportChats.some((c) => c.id === viewId);
    if (isSupportChat) {
      setSupportChat(viewId);
      openingViewIdRef.current = viewId;
      return;
    }

    if (openingViewIdRef.current === viewId) return;
    openingViewIdRef.current = viewId;

    let cancelled = false;
    const openRequestedChat = async () => {
      const opened = await loadChat(viewId);
      if (cancelled) return;
      if (opened || useOrderChatStore.getState().activeChat?.id === viewId) return;

      const retried = await loadChat(viewId);
      if (cancelled) return;
      if (!retried && useOrderChatStore.getState().activeChat?.id !== viewId) {
        openingViewIdRef.current = null;
      }
    };

    void openRequestedChat();
    return () => {
      cancelled = true;
      if (useOrderChatStore.getState().activeChat?.id !== viewId) {
        openingViewIdRef.current = null;
      }
    };
  }, [viewId, supportChats, activeChat?.id, activeChatId, setSupportChat, loadChat]);

  return (
    <div className="h-full min-h-0 w-full flex-1 flex flex-col overflow-hidden">
      {viewId && !viewChatReady && chatError && !isChatContentLoading && (
        <div className="shrink-0 px-4 py-3 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm font-bold text-center">
          {language === 'ar'
            ? 'تعذر فتح المحادثة. ارجع للطلب وحاول مرة أخرى.'
            : 'Could not open the chat. Go back to the order and try again.'}
        </div>
      )}
      <GlassCard
        enableHover={false}
        enableBlur={false}
        className="h-full min-h-0 p-0 flex flex-col md:flex-row overflow-hidden border-0 md:border border-gold-500/10 rounded-none md:rounded-2xl no-entrance-anim bg-[#1A1814] md:bg-white/5"
      >
        <div className={`w-full md:w-1/3 md:min-w-[280px] h-full min-h-0 border-b md:border-b-0 md:border-e border-white/5 ${hasActiveChat ? 'hidden md:block' : 'block'}`}>
          <ChatList />
        </div>
        <div className={`flex-1 h-full min-h-0 min-w-0 flex flex-col overflow-hidden ${!hasActiveChat ? 'hidden md:flex' : 'flex'}`}>
          <ChatWindow
            onNavigateToCheckout={onNavigateToCheckout}
            onNavigateToOrder={onNavigateToOrder}
          />
        </div>
      </GlassCard>
    </div>
  );
};
