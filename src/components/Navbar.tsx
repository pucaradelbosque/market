import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import ChatListDialog from '@/components/ChatListDialog';
import { Home, Plus, LogOut, User, Search, MessageCircle } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState<any>(null);
  const [chatListOpen, setChatListOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const realtimeChannel = useRef<any>(null);

  const loadUnreadCount = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        setUnreadCount(0);
        return;
      }

      const userId = session.user.id;

      const { data: convs } = await supabase
        .from('conversations')
        .select('id')
        .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`);

      if (!convs || convs.length === 0) {
        setUnreadCount(0);
        return;
      }

      const convIds = convs.map(c => c.id);
      
      const { count } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .in('conversation_id', convIds)
        .eq('is_read', false)
        .neq('sender_id', userId);

      setUnreadCount(count || 0);
    } catch (err) {
      console.error('Error cargando no leídos:', err);
    }
  };

  const subscribeToMessages = () => {
    cleanupRealtime();

    realtimeChannel.current = supabase
      .channel('navbar-messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        () => {
          loadUnreadCount();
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

  useEffect(() => {
    const getData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, building, unit, avatar_url')
          .eq('id', session.user.id)
          .single();
        setProfile(data);
        loadUnreadCount();
        subscribeToMessages();
      }
    };
    getData();

    const handleRefresh = () => loadUnreadCount();
    window.addEventListener('refresh-unread-count', handleRefresh);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        supabase.from('profiles').select('full_name, building, unit, avatar_url').eq('id', session.user.id).single().then(({ data }) => setProfile(data));
        loadUnreadCount();
        subscribeToMessages();
      } else {
        setProfile(null);
        setUnreadCount(0);
        cleanupRealtime();
      }
    });

    return () => {
      subscription.unsubscribe();
      cleanupRealtime();
      window.removeEventListener('refresh-unread-count', handleRefresh);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  if (location.pathname === '/login') return null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const query = (form.querySelector('input') as HTMLInputElement).value;
    if (query.trim()) {
      setSearchParams({ q: query.trim() });
      navigate('/');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60 shadow-sm">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between max-w-6xl">
          
          <div 
            className="flex items-center gap-2 cursor-pointer font-bold text-xl text-emerald-700 hover:opacity-80 transition-opacity"
            onClick={() => { setSearchParams({}); navigate('/'); }}
          >
            <Home className="w-6 h-6" />
            <span className="hidden sm:inline">Comunova</span>
          </div>

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md mx-8 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input 
              name="search"
              placeholder="Buscar productos, vecinos..." 
              className="pl-9 bg-gray-50 border-gray-200 focus:bg-white transition-colors"
              defaultValue={searchParams.get('q') || ''}
            />
          </form>

          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              className="relative hover:bg-gray-100"
              onClick={() => setChatListOpen(true)}
              title="Mis mensajes"
            >
              <MessageCircle className="w-5 h-5 text-gray-700" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center border-2 border-white animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>

            <Button 
              variant="default" 
              className="bg-emerald-600 hover:bg-emerald-700 gap-2 shadow-sm"
              onClick={() => navigate('/publish')}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Publicar</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0 hover:bg-gray-100">
                  <Avatar className="h-9 w-9 border border-gray-200">
                    <AvatarImage src={profile?.avatar_url} alt={profile?.full_name} />
                    <AvatarFallback className="bg-emerald-100 text-emerald-700 text-xs font-semibold">
                      {getInitials(profile?.full_name)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none text-gray-900">{profile?.full_name || 'Vecino'}</p>
                    <p className="text-xs leading-none text-gray-500">
                      {profile?.building} {profile?.unit ? `· Depto ${profile.unit}` : ''}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')} className="cursor-pointer">
                  <User className="mr-2 h-4 w-4 text-gray-500" />
                  <span>Mi Perfil</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Cerrar Sesión</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <ChatListDialog 
        open={chatListOpen} 
        onOpenChange={(open) => {
          setChatListOpen(open);
          if (!open) loadUnreadCount();
        }} 
      />
    </>
  );
}
