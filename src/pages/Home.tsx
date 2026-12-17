import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Repeat, Star, MapPin, Package, AlertCircle } from 'lucide-react';

interface Category {
  id: number;
  name: string;
  icon: string;
}

interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  is_trade: boolean;
  status: string;
  created_at: string;
  category_id: number;
  categories: { name: string; icon: string } | null;
  profiles: { full_name: string; reputation: number; building: string } | null;
  product_images: { image_url: string; position: number }[] | null;
}

export default function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState<string>('todas');
  const [tradeOnly, setTradeOnly] = useState(false);

  useEffect(() => {
    loadCategories();
    loadProducts();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      setSearchParams({ q: searchTerm });
    } else {
      setSearchParams({});
    }
  }, [searchTerm, setSearchParams]);

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, icon')
        .eq('active', true)
        .order('name');

      if (error) throw error;
      setCategories(data || []);
    } catch (err) {
      console.error('Error cargando categorías:', err);
    }
  };

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase
        .from('products')
        .select(`
          id, title, description, price, currency, is_trade, status, created_at, category_id,
          categories (name, icon),
          profiles (full_name, reputation, building),
          product_images (image_url, position)
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Cast manual para asegurar que las relaciones sean objetos y ordenar imágenes por posición
      const typedData = (data || []).map(item => ({
        ...item,
        categories: Array.isArray(item.categories) ? item.categories[0] : item.categories,
        profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles,
        product_images: Array.isArray(item.product_images) 
          ? item.product_images.sort((a: any, b: any) => a.position - b.position) 
          : []
      })) as Product[];

      setProducts(typedData);
    } catch (err: any) {
      console.error('Error cargando productos:', err);
      setError('No se pudieron cargar los productos. Verifica tu conexión.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          product.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'todas' || product.category_id === parseInt(categoryFilter);
    const matchesTrade = !tradeOnly || product.is_trade;

    return matchesSearch && matchesCategory && matchesTrade;
  });

  const formatCLP = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Package className="w-12 h-12 mx-auto text-emerald-600 animate-pulse" />
          <p className="mt-4 text-gray-600">Cargando productos del condominio...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">🏢 Comunova Market</h1>
        <p className="text-gray-600">Compra, vende y hace trueques con tus vecinos de confianza.</p>
      </div>

      <Card className="mb-8 bg-gray-50 border-gray-200">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input 
                placeholder="Buscar productos (ej: bicicleta, sofá)..." 
                className="pl-9 bg-white"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full md:w-[200px] bg-white">
                <SelectValue placeholder="Categoría" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las categorías</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id.toString()}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button 
              variant={tradeOnly ? "default" : "outline"} 
              className={`flex items-center gap-2 ${tradeOnly ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-white'}`}
              onClick={() => setTradeOnly(!tradeOnly)}
            >
              <Repeat className="w-4 h-4" />
              <span className="hidden sm:inline">Solo Trueque</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
          <AlertCircle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed border-gray-300">
          <Package className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-gray-600 font-medium">No se encontraron productos con estos filtros.</p>
          <Button variant="link" onClick={() => { setSearchTerm(''); setCategoryFilter('todas'); setTradeOnly(false); }}>
            Limpiar filtros
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <Card key={product.id} className="flex flex-col hover:shadow-lg transition-shadow duration-200 border-gray-200 bg-white overflow-hidden">
              {/* Imagen del producto */}
              <div className="aspect-video w-full bg-gray-100 relative">
                {product.product_images && product.product_images.length > 0 ? (
                  <img 
                    src={product.product_images[0].image_url} 
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <Package className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute top-2 left-2">
                  <Badge variant={product.is_trade ? "secondary" : "default"} className="shadow-sm">
                    {product.is_trade ? '🔄 Trueque' : '💰 Venta'}
                  </Badge>
                </div>
              </div>

              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  {product.categories && (
                    <Badge variant="outline" className="text-xs">
                      {product.categories.name}
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-lg line-clamp-2 leading-tight">{product.title}</CardTitle>
                <CardDescription className="line-clamp-2 mt-1">{product.description}</CardDescription>
              </CardHeader>
              
              <CardContent className="flex-1">
                <div className="text-2xl font-bold text-emerald-700 mb-3">
                  {product.is_trade && product.price === 0 ? 'A convenir' : formatCLP(product.price)}
                </div>
                
                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>{product.profiles?.building || 'Edificio no especificado'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span>{product.profiles?.reputation?.toFixed(1) || '5.0'} · {product.profiles?.full_name || 'Vecino'}</span>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="pt-3 border-t border-gray-100">
                <Button 
                  className="w-full bg-emerald-600 hover:bg-emerald-700" 
                  onClick={() => navigate(`/product/${product.id}`)}
                >
                  Ver Detalle
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
