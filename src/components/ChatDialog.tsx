
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Send, Package, AlertCircle, Loader2 } from 'lucide-react';

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  profiles?: { full_name: string; avatar_url: string | null };
}

interface Conversation {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  products?: { title: string; price: number; is_trade: boolean };
}

interface ChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productTitle: string;
  productPrice: number;
  productIsTrade: boolean;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string | null;
  conversationId?: string; // <-- Nuevo prop opcional
}

export default function ChatDialog({
  open,
  onOpenChange,
  productId,
  productTitle,
  productPrice,
  productIsTrade,
  sellerId,
  sellerName,
  sellerAvatar,
  conversationId,
}: ChatDialogProps) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const realtimeChannel = useRef<any>(null);

  useEffect(() => {
    if (open) {
      initializeChat();
    } else {
      cleanupRealtime();
    }
    return () => cleanupRealtime();
  }, [open, productId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

    const initializeChat = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError('Debes iniciar sesión para chatear');
        setLoading(false);
        return;
      }

      setCurrentUserId(session.user.id);

      let conv: Conversation;

      if (conversationId) {
        // Si viene del ChatList, ya tenemos el ID exacto de la conversación
        const { data, error } = await supabase
          .from('conversations')
          .select(`
            *,
            products (title, price, is_trade)
          `)
          .eq('id', conversationId)
          .single();
        
        if (error) throw error;
        conv = data;
      } else {
        // Si viene de ProductDetail, buscamos o creamos (el usuario actual es el comprador)
        const { data: existingConv, error: convError } = await supabase
          .from('conversations')
          .select(`
            *,
            products (title, price, is_trade)
          `)
          .eq('product_id', productId)
          .eq('buyer_id', session.user.id)
          .eq('seller_id', sellerId)
          .maybeSingle();

        if (convError) throw convError;

        if (existingConv) {
          conv = existingConv;
        } else {
          const { data: newConv, error: createError } = await supabase
            .from('conversations')
            .upsert({
              product_id: productId,
              buyer_id: session.user.id,
              seller_id: sellerId,
            }, {
              onConflict: 'product_id,buyer_id,seller_id'
            })
            .select(`
              *,
              products (title, price, is_trade)
            `)
            .single();

          if (createError) throw createError;
          conv = newConv;
        }
      }

      setConversation(conv);

      // Cargar mensajes
      await loadMessages(conv.id);

      // Marcar mensajes como leídos
      await markAsRead(conv.id, session.user.id);

      // Suscribirse a mensajes en tiempo real
      subscribeToMessages(conv.id);
    } catch (err: any) {
      console.error('Error inicializando chat:', err);
      setError(err.message || 'Error al abrir el chat');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .select(`
        *,
        profiles (full_name, avatar_url)
      `)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    setMessages(data || []);
  };

    const markAsRead = async (conversationId: string, userId: string) => {
    if (!userId) return;

    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error marcando como leído:', error);
    }

    // Avisar a la Navbar que se leyeron mensajes para actualizar el badge
    window.dispatchEvent(new Event('refresh-unread-count'));
  };

  const subscribeToMessages = (conversationId: string) => {
    cleanupRealtime();

    realtimeChannel.current = supabase
      .channel(`chat:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload: any) => {
          // Obtener datos completos del nuevo mensaje
          const { data } = await supabase
            .from('messages')
            .select(`
              *,
              profiles (full_name, avatar_url)
            `)
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setMessages((prev) => [...prev, data]);

            // Si el mensaje es de otro usuario, marcarlo como leído
            if (data.sender_id !== currentUserId) {
              await supabase
                .from('messages')
                .update({ is_read: true })
                .eq('id', data.id);
            }
          }
        }
      )
      .subscribe();
  };

  const cleanupRealtime = () => {
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current);
      realtimeChannel.current = null;
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !conversation || !currentUserId) return;

    setSending(true);
    setError(null);

    try {
      const { error } = await supabase.from('messages').insert({
        conversation_id: conversation.id,
        sender_id: currentUserId,
        content: newMessage.trim(),
        is_read: false,
      });

      if (error) throw error;

      setNewMessage('');
    } catch (err: any) {
      console.error('Error enviando mensaje:', err);
      setError('No se pudo enviar el mensaje');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('es-CL', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Hoy';
    if (date.toDateString() === yesterday.toDateString()) return 'Ayer';
    return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
  };

  const formatCLP = (amount: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  // Agrupar mensajes por fecha
  const groupedMessages = messages.reduce((groups: any, message) => {
    const date = formatDate(message.created_at);
    if (!groups[date]) groups[date] = [];
    groups[date].push(message);
    return groups;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] h-[600px] flex flex-col p-0 gap-0">
        <DialogHeader className="p-4 border-b shrink-0">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 border border-gray-200">
              <AvatarImage src={sellerAvatar || undefined} />
              <AvatarFallback className="bg-emerald-100 text-emerald-700 font-semibold">
                {getInitials(sellerName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-base font-semibold truncate">
                {sellerName}
              </DialogTitle>
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <Package className="w-3 h-3" />
                <span className="truncate">{productTitle}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-emerald-700">
                {productIsTrade && productPrice === 0 ? 'Trueque' : formatCLP(productPrice)}
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Área de mensajes */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : error && messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-red-600">
                <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">{error}</p>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-medium mb-1">Inicia la conversación</p>
                <p className="text-xs">
                  Pregúntale a {sellerName.split(' ')[0]} sobre "{productTitle}"
                </p>
              </div>
            </div>
          ) : (
            Object.entries(groupedMessages).map(([date, dateMessages]: [string, any]) => (
              <div key={date}>
                <div className="flex items-center justify-center my-3">
                  <span className="text-xs text-gray-500 bg-white px-3 py-1 rounded-full shadow-sm">
                    {date}
                  </span>
                </div>
                <div className="space-y-2">
                  {dateMessages.map((message: Message) => {
                    const isOwn = message.sender_id === currentUserId;
                    return (
                      <div
                        key={message.id}
                        className={`flex gap-2 ${isOwn ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isOwn && (
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={message.profiles?.avatar_url || undefined} />
                            <AvatarFallback className="bg-emerald-100 text-emerald-700 text-xs">
                              {getInitials(message.profiles?.full_name || 'V')}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                            isOwn
                              ? 'bg-emerald-600 text-white rounded-br-sm'
                              : 'bg-white border border-gray-200 text-gray-900 rounded-bl-sm'
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap break-words">
                            {message.content}
                          </p>
                          <p
                            className={`text-xs mt-1 ${
                              isOwn ? 'text-emerald-100' : 'text-gray-400'
                            }`}
                          >
                            {formatTime(message.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input de mensaje */}
        <form
          onSubmit={handleSendMessage}
          className="p-4 border-t bg-white shrink-0 flex items-center gap-2"
        >
          {error && messages.length > 0 && (
            <div className="absolute bottom-20 left-4 right-4 p-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
              {error}
            </div>
          )}
          <Input
            placeholder="Escribe un mensaje..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            disabled={sending || loading}
            className="flex-1"
            maxLength={500}
          />
          <Button
            type="submit"
            size="icon"
            className="bg-emerald-600 hover:bg-emerald-700 shrink-0"
            disabled={!newMessage.trim() || sending || loading}
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

