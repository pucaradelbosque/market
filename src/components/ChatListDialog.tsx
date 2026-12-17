import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Package, Loader2, AlertCircle } from 'lucide-react';
import ChatDialog from './ChatDialog';

interface ProductInfo {
  id: string;
  title: string;
  price: number;
  is_trade: boolean;
  status: string;
}

interface OtherUser {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

interface LastMessage {
  content: string;
  created_at: string;
  is_read: boolean;
  sender_id: string;
}

interface ConversationItem {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  products: ProductInfo | null;
  other_user: OtherUser | null;
  last_message: LastMessage | null;
  unread_count: number;
}

interface ChatListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChatListDialog({ open, onOpenChange }: ChatListDialogProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<ConversationItem | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      loadConversations();
    }
  }, [open]);

  const loadConversations = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError('Debes iniciar sesión');
        setLoading(false);
        return;
      }

      setCurrentUserId(session.user.id);

      const { data: convs, error: convError } = await supabase
        .from('conversations')
        .select(`
          id,
          product_id,
          buyer_id,
          seller_id,
          created_at,
          products (id, title, price, is_trade, status)
        `)
        .or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`)
        .order('created_at', { ascending: false });

      if (convError) throw convError;
      if (!convs || convs.length === 0) {
        setConversations([]);
        setLoading(false);
        return;
      }

      const enrichedConvs: ConversationItem[] = await Promise.all(
        convs.map(async (conv: any) => {
          const otherUserId = conv.buyer_id === session.user.id ? conv.seller_id : conv.buyer_id;

          // Normalizar products (puede venir como array)
          const productData = Array.isArray(conv.products) ? conv.products[0] : conv.products;

          const { data: otherUser } = await supabase
            .from('profiles')
            .select('id, full_name, avatar_url')
            .eq('id', otherUserId)
            .single();

          const { data: lastMessage } = await supabase
            .from('messages')
            .select('content, created_at, is_read, sender_id')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', conv.id)
            .eq('is_read', false)
            .neq('sender_id', session.user.id);

          return {
            id: conv.id,
            product_id: conv.product_id,
            buyer_id: conv.buyer_id,
            seller_id: conv.seller_id,
            created_at: conv.created_at,
            products: productData || null,
            other_user: otherUser || null,
            last_message: lastMessage || null,
            unread_count: count || 0,
          };
        })
      );

      enrichedConvs.sort((a, b) => {
        const dateA = a.last_message?.created_at || a.created_at;
        const dateB = b.last_message?.created_at || b.created_at;
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      });

      setConversations(enrichedConvs);
    } catch (err: any) {
      console.error('Error cargando conversaciones:', err);
      setError('No se pudieron cargar tus conversaciones');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChat = async (conv: ConversationItem) => {
    setSelectedConversation(conv);
    setChatOpen(true);
  };

  const formatCLP = (amount: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Ahora';
    if (diffMins < 60) return `Hace ${diffMins} min`;
    if (diffHours < 24) return `Hace ${diffHours} h`;
    if (diffDays < 7) return `Hace ${diffDays} d`;
    return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px] max-h-[70vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              Mis Conversaciones
            </DialogTitle>
            <DialogDescription>
              Chatea con otros vecinos sobre productos publicados.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto -mx-2">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <AlertCircle className="w-8 h-8 mx-auto text-red-600 mb-2" />
                <p className="text-sm text-red-600">{error}</p>
              </div>
            ) : conversations.length === 0 ? (
              <div className="text-center py-12">
                <MessageCircle className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                <p className="text-sm text-gray-600 font-medium">No tienes conversaciones</p>
                <p className="text-xs text-gray-500 mt-1">
                  Contacta a un vendedor desde el detalle de un producto
                </p>
              </div>
            ) : (
              <div className="divide-y">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => handleOpenChat(conv)}
                    className="w-full p-3 hover:bg-gray-50 transition-colors flex items-start gap-3 text-left"
                  >
                    <Avatar className="h-11 w-11 border border-gray-200 shrink-0">
                      <AvatarImage src={conv.other_user?.avatar_url || undefined} />
                      <AvatarFallback className="bg-emerald-100 text-emerald-700 font-semibold">
                        {getInitials(conv.other_user?.full_name || 'V')}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-sm text-gray-900 truncate">
                          {conv.other_user?.full_name || 'Vecino'}
                        </h4>
                        {conv.last_message && (
                          <span className="text-xs text-gray-500 shrink-0 ml-2">
                            {formatTimeAgo(conv.last_message.created_at)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-xs text-gray-500 mb-1">
                        <Package className="w-3 h-3 shrink-0" />
                        <span className="truncate">{conv.products?.title}</span>
                        {conv.products && (
                          <span className="shrink-0 font-medium text-emerald-700">
                            · {conv.products.is_trade && conv.products.price === 0 
                              ? 'Trueque' 
                              : formatCLP(conv.products.price)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <p className="text-sm text-gray-600 truncate flex-1">
                          {conv.last_message ? (
                            <>
                              {conv.last_message.sender_id === currentUserId && (
                                <span className="text-gray-400">Tú: </span>
                              )}
                              {conv.last_message.content}
                            </>
                          ) : (
                            <span className="italic text-gray-400">Inicia la conversación</span>
                          )}
                        </p>
                        {conv.unread_count > 0 && (
                          <Badge className="bg-emerald-600 text-white text-xs ml-2 shrink-0">
                            {conv.unread_count}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {selectedConversation && selectedConversation.products && selectedConversation.other_user && (
        <ChatDialog
          open={chatOpen}
          onOpenChange={(isOpen) => {
            setChatOpen(isOpen);
            if (!isOpen) {
              setSelectedConversation(null);
              loadConversations();
            }
          }}
          conversationId={selectedConversation.id}
          productId={selectedConversation.products.id}
          productTitle={selectedConversation.products.title}
          productPrice={selectedConversation.products.price}
          productIsTrade={selectedConversation.products.is_trade}
          sellerId={
            selectedConversation.buyer_id === currentUserId
              ? selectedConversation.seller_id
              : selectedConversation.buyer_id
          }
          sellerName={selectedConversation.other_user.full_name}
          sellerAvatar={selectedConversation.other_user.avatar_url}
        />
      )}
    </>
  );
}
