import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft, MapPin, Star, Calendar, Eye, Repeat, MessageCircle, Share2, AlertCircle, Package } from 'lucide-react';
import ChatDialog from '@/components/ChatDialog';

interface ProductDetail {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  condition: string;
  is_trade: boolean;
  trade_description: string | null;
  payment_methods: string[];
  status: string;
  views_count: number;
  created_at: string;
  seller_id: string;
  category_id: number;
  categories: { name: string; icon: string } | null;
  profiles: { 
    id: string;
    full_name: string; 
    reputation: number; 
    building: string;
    unit: string;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
  product_images: { id: string; image_url: string; position: number }[];
}

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    if (id) {
      loadProduct();
    }
  }, [id]);

  const loadProduct = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError('Debes iniciar sesión para ver este producto.');
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          categories (name, icon),
          profiles (id, full_name, reputation, building, unit, avatar_url, is_verified),
          product_images (id, image_url, position)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      if (!data) {
        setError('Producto no encontrado.');
        setLoading(false);
        return;
      }

      // Ordenar imágenes por posición
      const sortedImages = (data.product_images || []).sort((a: any, b: any) => a.position - b.position);
      setProduct({ ...data, product_images: sortedImages });

      // Incrementar contador de vistas (opcional, no bloqueante)
      supabase
        .from('products')
        .update({ views_count: (data.views_count || 0) + 1 })
        .eq('id', id)
        .then();
    } catch (err: any) {
      console.error('Error cargando producto:', err);
      setError('No se pudo cargar el producto. Verifica tu conexión.');
    } finally {
      setLoading(false);
    }
  };

  const formatCLP = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-CL', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const getConditionLabel = (condition: string) => {
    const labels: Record<string, string> = {
      'new': 'Nuevo',
      'like_new': 'Como nuevo',
      'good': 'Buen estado',
      'fair': 'Usado'
    };
    return labels[condition] || condition;
  };

  const handleContact = async () => {
    if (!product) return;
    
    // Verificar sesión
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      alert('Debes iniciar sesión para contactar al vendedor');
      return;
    }
    
    // Verificar que no sea el propio vendedor
    if (product.seller_id === session.user.id) {
      alert('No puedes contactarte a ti mismo. Este es tu propio producto.');
      return;
    }
    
    setChatOpen(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Package className="w-12 h-12 mx-auto text-emerald-600 animate-pulse" />
          <p className="mt-4 text-gray-600">Cargando producto...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center py-12 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-12 h-12 mx-auto text-red-600 mb-3" />
          <p className="text-red-700 font-medium mb-4">{error || 'Producto no encontrado'}</p>
          <Button onClick={() => navigate('/')} variant="outline">
            Volver al inicio
          </Button>
        </div>
      </div>
    );
  }

  const images = product.product_images || [];
  const currentImage = images[currentImageIndex]?.image_url;

  return (
    <>
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Botón Volver */}
      <Button 
        variant="ghost" 
        className="mb-6 gap-2 text-gray-600 hover:text-gray-900"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="w-4 h-4" />
        Volver
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Columna Izquierda: Galería de Imágenes */}
        <div className="space-y-4">
          {/* Imagen Principal */}
          <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden border border-gray-200">
            {currentImage ? (
              <img 
                src={currentImage} 
                alt={product.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <Package className="w-16 h-16" />
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.map((img, index) => (
                <button
                  key={img.id}
                  onClick={() => setCurrentImageIndex(index)}
                  className={`aspect-square rounded-md overflow-hidden border-2 transition-all ${
                    currentImageIndex === index 
                      ? 'border-emerald-600 ring-2 ring-emerald-200' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <img 
                    src={img.image_url} 
                    alt={`${product.title} ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Columna Derecha: Información del Producto */}
        <div className="space-y-6">
          {/* Título y Precio */}
          <div>
            <div className="flex gap-2 mb-3">
              <Badge variant={product.is_trade ? "secondary" : "default"}>
                {product.is_trade ? '🔄 Trueque' : '💰 Venta'}
              </Badge>
              {product.categories && (
                <Badge variant="outline">
                  {product.categories.name}
                </Badge>
              )}
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                {getConditionLabel(product.condition)}
              </Badge>
            </div>

            <h1 className="text-3xl font-bold text-gray-900 mb-3">{product.title}</h1>
            
            <div className="text-4xl font-bold text-emerald-700 mb-4">
              {product.is_trade && product.price === 0 ? 'A convenir' : formatCLP(product.price)}
            </div>
          </div>

          {/* Descripción */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Descripción</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 whitespace-pre-wrap">{product.description}</p>
            </CardContent>
          </Card>

          {/* Trueque */}
          {product.is_trade && product.trade_description && (
            <Card className="bg-emerald-50 border-emerald-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2 text-emerald-800">
                  <Repeat className="w-5 h-5" />
                  ¿Acepta Trueque?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-emerald-900">{product.trade_description}</p>
              </CardContent>
            </Card>
          )}

          {/* Métodos de Pago */}
          {product.payment_methods && product.payment_methods.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Métodos de Pago Aceptados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {product.payment_methods.map((method, index) => (
                    <Badge key={index} variant="secondary" className="text-sm">
                      {method}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Información del Vendedor */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Vendedor</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-4">
                <Avatar className="h-16 w-16 border-2 border-emerald-200">
                  <AvatarImage src={product.profiles?.avatar_url || undefined} />
                  <AvatarFallback className="bg-emerald-100 text-emerald-700 text-xl font-semibold">
                    {product.profiles?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) || 'V'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900">{product.profiles?.full_name || 'Vecino'}</h3>
                    {product.profiles?.is_verified && (
                      <Badge variant="default" className="text-xs bg-emerald-600">
                        ✓ Verificado
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span className="font-medium">{product.profiles?.reputation?.toFixed(1) || '5.0'}</span>
                    <span className="text-gray-400">·</span>
                    <span>Reputación</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>{product.profiles?.building} {product.profiles?.unit ? `· Depto ${product.profiles.unit}` : ''}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Acciones */}
          <div className="flex flex-col gap-3">
            <Button 
              size="lg" 
              className="w-full bg-emerald-600 hover:bg-emerald-700 gap-2 text-lg py-6"
              onClick={handleContact}
            >
              <MessageCircle className="w-5 h-5" />
              Contactar al Vendedor
            </Button>
            
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 gap-2">
                <Share2 className="w-4 h-4" />
                Compartir
              </Button>
            </div>
          </div>

          {/* Metadata */}
          <div className="flex items-center justify-between text-sm text-gray-500 pt-4 border-t">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>Publicado: {formatDate(product.created_at)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>{product.views_count || 0} vistas</span>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Chat Dialog */}
      {product && product.profiles && (
        <ChatDialog
          open={chatOpen}
          onOpenChange={setChatOpen}
          productId={product.id}
          productTitle={product.title}
          productPrice={product.price}
          productIsTrade={product.is_trade}
          sellerId={product.seller_id}
          sellerName={product.profiles.full_name}
          sellerAvatar={product.profiles.avatar_url}
        />
      )}
    </>
  );
}
