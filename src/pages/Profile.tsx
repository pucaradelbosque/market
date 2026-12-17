import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import EditProfileDialog from '@/components/EditProfileDialog';
import { User, MapPin, Star, Package, Eye, Calendar, Edit, AlertCircle, Phone } from 'lucide-react';

interface ProfileData {
  id: string;
  full_name: string;
  phone: string | null;
  building: string;
  unit: string | null;
  avatar_url: string | null;
  show_phone: boolean;
  is_verified: boolean;
  is_admin: boolean;
  reputation: number;
  total_reviews: number;
  created_at: string;
}

interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  is_trade: boolean;
  status: string;
  views_count: number;
  created_at: string;
  categories: { name: string } | null;
}

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    await Promise.all([loadProfile(), loadMyProducts()]);
    setLoading(false);
  };

  const loadProfile = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (err: any) {
      console.error('Error cargando perfil:', err);
      setError('No se pudo cargar tu perfil.');
    }
  };

  const loadMyProducts = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase
        .from('products')
        .select(`
          id, title, description, price, currency, is_trade, status, views_count, created_at,
          categories (name)
        `)
        .eq('seller_id', session.user.id)
        .neq('status', 'removed')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Cast manual para asegurar que categories sea un objeto
      const typedData = (data || []).map(item => ({
        ...item,
        categories: Array.isArray(item.categories) ? item.categories[0] : item.categories
      }));

      setProducts(typedData);
    } catch (err: any) {
      console.error('Error cargando productos:', err);
    }
  };

  const formatCLP = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-CL', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      'active': { label: 'Activo', variant: 'default' },
      'reserved': { label: 'Reservado', variant: 'secondary' },
      'sold': { label: 'Vendido', variant: 'outline' },
      'removed': { label: 'Eliminado', variant: 'destructive' }
    };
    return statusMap[status] || { label: status, variant: 'outline' };
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <User className="w-12 h-12 mx-auto text-emerald-600 animate-pulse" />
          <p className="mt-4 text-gray-600">Cargando tu perfil...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center py-12 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-12 h-12 mx-auto text-red-600 mb-3" />
          <p className="text-red-700 font-medium mb-4">{error || 'No se pudo cargar tu perfil'}</p>
          <Button onClick={() => navigate('/')} variant="outline">
            Volver al inicio
          </Button>
        </div>
      </div>
    );
  }

  const activeProducts = products.filter(p => p.status === 'active');
  const soldProducts = products.filter(p => p.status === 'sold');

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Encabezado del Perfil */}
      <Card className="mb-6 bg-gradient-to-r from-emerald-50 to-emerald-100 border-emerald-200">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            <Avatar className="h-24 w-24 border-4 border-white shadow-lg">
              <AvatarImage src={profile.avatar_url || undefined} />
              <AvatarFallback className="bg-emerald-600 text-white text-2xl font-bold">
                {getInitials(profile.full_name)}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-900">{profile.full_name}</h1>
                {profile.is_verified && (
                  <Badge className="bg-emerald-600 text-white">
                    ✓ Verificado
                  </Badge>
                )}
                {profile.is_admin && (
                  <Badge variant="outline" className="border-blue-600 text-blue-600">
                    Admin
                  </Badge>
                )}
              </div>
              
              <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>{profile.building} {profile.unit ? `· Depto ${profile.unit}` : ''}</span>
                </div>
                {profile.show_phone && profile.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span>{profile.phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  <span className="font-semibold">{profile.reputation.toFixed(1)}</span>
                  <span>({profile.total_reviews} reseñas)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>Miembro desde {formatDate(profile.created_at)}</span>
                </div>
              </div>
            </div>

            <Button 
              variant="outline" 
              className="gap-2" 
              onClick={() => setEditDialogOpen(true)}
            >
              <Edit className="w-4 h-4" />
              Editar Perfil
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-6 text-center">
            <Package className="w-8 h-8 mx-auto text-emerald-600 mb-2" />
            <div className="text-3xl font-bold text-gray-900">{products.length}</div>
            <div className="text-sm text-gray-600">Productos publicados</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6 text-center">
            <Eye className="w-8 h-8 mx-auto text-blue-600 mb-2" />
            <div className="text-3xl font-bold text-gray-900">
              {products.reduce((sum, p) => sum + (p.views_count || 0), 0)}
            </div>
            <div className="text-sm text-gray-600">Vistas totales</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6 text-center">
            <Star className="w-8 h-8 mx-auto text-yellow-500 fill-yellow-500 mb-2" />
            <div className="text-3xl font-bold text-gray-900">{profile.reputation.toFixed(1)}</div>
            <div className="text-sm text-gray-600">Reputación promedio</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs de Productos */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="active">Activos ({activeProducts.length})</TabsTrigger>
          <TabsTrigger value="sold">Vendidos ({soldProducts.length})</TabsTrigger>
          <TabsTrigger value="all">Todos ({products.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6">
          {activeProducts.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed border-gray-300">
              <Package className="w-12 h-12 mx-auto text-gray-400 mb-3" />
              <p className="text-gray-600 mb-4">No tienes productos activos</p>
              <Button onClick={() => navigate('/publish')} className="bg-emerald-600 hover:bg-emerald-700">
                Publicar mi primer producto
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeProducts.map((product) => (
                <Card key={product.id} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate(`/product/${product.id}`)}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start mb-2">
                      <Badge variant={product.is_trade ? "secondary" : "default"}>
                        {product.is_trade ? '🔄 Trueque' : '💰 Venta'}
                      </Badge>
                      {product.categories && (
                        <Badge variant="outline" className="text-xs">
                          {product.categories.name}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg line-clamp-2">{product.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-emerald-700 mb-2">
                      {product.is_trade && product.price === 0 ? 'A convenir' : formatCLP(product.price)}
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Eye className="w-4 h-4" />
                        <span>{product.views_count || 0} vistas</span>
                      </div>
                      <span>{formatDate(product.created_at)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="sold" className="mt-6">
          {soldProducts.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed border-gray-300">
              <Package className="w-12 h-12 mx-auto text-gray-400 mb-3" />
              <p className="text-gray-600">Aún no has vendido ningún producto</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {soldProducts.map((product) => (
                <Card key={product.id} className="opacity-75 hover:opacity-100 transition-opacity">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start mb-2">
                      <Badge variant="outline">Vendido</Badge>
                      {product.categories && (
                        <Badge variant="outline" className="text-xs">
                          {product.categories.name}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg line-clamp-2">{product.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-gray-500 mb-2 line-through">
                      {formatCLP(product.price)}
                    </div>
                    <div className="text-sm text-gray-500">
                      Vendido el {formatDate(product.created_at)}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => {
              const statusBadge = getStatusBadge(product.status);
              return (
                <Card key={product.id} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate(`/product/${product.id}`)}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start mb-2">
                      <Badge variant={statusBadge.variant}>
                        {statusBadge.label}
                      </Badge>
                      {product.categories && (
                        <Badge variant="outline" className="text-xs">
                          {product.categories.name}
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg line-clamp-2">{product.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-emerald-700 mb-2">
                      {product.is_trade && product.price === 0 ? 'A convenir' : formatCLP(product.price)}
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Eye className="w-4 h-4" />
                        <span>{product.views_count || 0} vistas</span>
                      </div>
                      <span>{formatDate(product.created_at)}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal de Edición */}
      <EditProfileDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        profile={profile}
        onProfileUpdated={loadData}
      />
    </div>
  );
}
