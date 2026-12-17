import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Upload, X } from 'lucide-react';

type Category = { id: number; name: string; icon: string };

export default function Publish() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    category_id: '',
    condition: 'good',
    is_trade: false,
    trade_description: '',
    payment_methods: ['transferencia', 'efectivo'],
  });

  useEffect(() => {
    console.log("🔵 Componente Publish montado");
    supabase.from('categories').select('*').eq('active', true).then(({ data }) => {
      if (data) setCategories(data as Category[]);
    });
  }, []);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + images.length > 5) {
      setMessage('⚠️ Máximo 5 imágenes por producto');
      return;
    }
    setImages([...images, ...files]);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => setImagePreviews(prev => [...prev, reader.result as string]);
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
    setImagePreviews(imagePreviews.filter((_, i) => i !== index));
  };

  const togglePayment = (method: string) => {
    setForm(prev => ({
      ...prev,
      payment_methods: prev.payment_methods.includes(method)
        ? prev.payment_methods.filter(m => m !== method)
        : [...prev.payment_methods, method],
    }));
  };

  // 🔴 FUNCIÓN DE DIAGNÓSTICO: Se ejecuta al hacer click DIRECTO en el botón
  const handleButtonClick = async () => {
    alert("🔴 CLICK DETECTADO - El botón funciona");
    console.log("🔴 CLICK DETECTADO - El botón funciona");
    
    setLoading(true);
    setMessage('');

    try {
      console.log("🟢 PASO 1: Obteniendo sesión...");
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session) {
        console.error("🔴 Error de sesión:", sessionError);
        alert("Error: Sesión expirada");
        throw new Error('Sesión expirada');
      }

      console.log("🟢 PASO 2: Sesión válida, obteniendo usuario...");
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        console.error("🔴 Error de usuario:", userError);
        alert("Error: Usuario no autenticado");
        throw new Error('Usuario no autenticado');
      }

      console.log("🟢 PASO 3: Usuario:", user.email);
      console.log("🟢 Datos del formulario:", form);

      console.log("🟢 PASO 4: Insertando producto...");
      const { data: product, error: productError } = await supabase
        .from('products')
        .insert({
          seller_id: user.id,
          title: form.title || 'Sin título',
          description: form.description || 'Sin descripción',
          price: parseFloat(form.price) || 0,
          category_id: form.category_id ? parseInt(form.category_id) : null,
          condition: form.condition,
          is_trade: form.is_trade,
          trade_description: form.is_trade ? form.trade_description : null,
          payment_methods: form.payment_methods,
        })
        .select()
        .single();

      if (productError) {
        console.error("🔴 Error de producto:", productError);
        alert("Error al crear producto: " + productError.message);
        throw new Error(productError.message);
      }
      
      console.log("🟢 PASO 5: Producto creado ID:", product.id);

      if (images.length > 0) {
        console.log("🟢 PASO 6: Subiendo", images.length, "imágenes...");
        const imageUrls: string[] = [];
        
        for (let i = 0; i < images.length; i++) {
          const file = images[i];
          const fileExt = file.name.split('.').pop();
          const fileName = `${product.id}/${Date.now()}_${i}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from('product-images')
            .upload(fileName, file);

          if (uploadError) {
            console.error("🔴 Error subiendo imagen:", uploadError);
            throw new Error('Error al subir imagen: ' + uploadError.message);
          }

          const { data: { publicUrl } } = supabase.storage
            .from('product-images')
            .getPublicUrl(fileName);

          imageUrls.push(publicUrl);
          console.log("🟢 Imagen", i + 1, "subida");
        }

        const imageRecords = imageUrls.map((url, idx) => ({
          product_id: product.id,
          image_url: url,
          position: idx,
        }));

        const { error: imgDbError } = await supabase.from('product_images').insert(imageRecords);
        if (imgDbError) {
          console.error("🔴 Error guardando imágenes:", imgDbError);
          throw new Error('Error al guardar imágenes: ' + imgDbError.message);
        }
        console.log("🟢 PASO 7: Imágenes guardadas");
      }

      console.log("🟢 PASO 8: ¡ÉXITO TOTAL!");
      setMessage('✅ ¡Producto publicado con éxito!');
      alert("✅ ¡Producto publicado con éxito!");
      setTimeout(() => navigate('/'), 1500);
    } catch (error: any) {
      console.error("🔴 ERROR FINAL:", error);
      setMessage('❌ Error: ' + (error.message || JSON.stringify(error)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 p-4 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver
        </Button>
        <h1 className="text-xl font-bold text-emerald-700">Publicar producto</h1>
      </nav>

      <div className="container mx-auto p-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-emerald-800">¿Qué quieres vender?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">Título del producto</Label>
                <Input id="title" placeholder="Ej: Bicicleta mountain bike"
                  value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descripción</Label>
                <Textarea id="description" placeholder="Describe el estado..." rows={4}
                  value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Precio (CLP)</Label>
                  <Input id="price" type="number" placeholder="25000" min="0"
                    value={form.price} onChange={e => setForm({...form, price: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Categoría</Label>
                  <Select value={form.category_id} onValueChange={v => setForm({...form, category_id: v})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona una categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(cat => (
                        <SelectItem key={cat.id} value={String(cat.id)}>{cat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Condición</Label>
                <Select value={form.condition} onValueChange={v => setForm({...form, condition: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Nuevo</SelectItem>
                    <SelectItem value="like_new">Como nuevo</SelectItem>
                    <SelectItem value="good">Buen estado</SelectItem>
                    <SelectItem value="fair">Estado regular</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3 p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="is_trade" checked={form.is_trade}
                    onChange={e => setForm({...form, is_trade: e.target.checked})}
                    className="w-4 h-4 text-emerald-600" />
                  <Label htmlFor="is_trade" className="cursor-pointer">Acepto trueque</Label>
                </div>
                {form.is_trade && (
                  <Textarea placeholder="¿Qué aceptas a cambio?" rows={2}
                    value={form.trade_description} onChange={e => setForm({...form, trade_description: e.target.value})} />
                )}
              </div>

              <div className="space-y-2">
                <Label>Métodos de pago aceptados</Label>
                <div className="flex flex-wrap gap-2">
                  {['transferencia', 'efectivo', 'mercadopago', 'otro'].map(method => (
                    <Badge key={method} variant={form.payment_methods.includes(method) ? 'default' : 'outline'}
                      className="cursor-pointer capitalize" onClick={() => togglePayment(method)}>
                      {method}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Imágenes (máximo 5)</Label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <input type="file" accept="image/*" multiple onChange={handleImageSelect}
                    className="hidden" id="image-upload" />
                  <label htmlFor="image-upload" className="cursor-pointer">
                    <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600">Click para subir imágenes</p>
                  </label>
                </div>
                {imagePreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {imagePreviews.map((preview, idx) => (
                      <div key={idx} className="relative aspect-square">
                        <img src={preview} alt={`Preview ${idx}`} className="w-full h-full object-cover rounded-lg" />
                        <button type="button" onClick={() => removeImage(idx)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 🔴 BOTÓN CON onClick DIRECTO - SIN FORM */}
              <Button 
                type="button"
                onClick={handleButtonClick}
                className="w-full bg-emerald-600 hover:bg-emerald-700" 
                disabled={loading}
              >
                {loading ? 'Publicando...' : '🔴 CLICK PARA PUBLICAR (TEST)'}
              </Button>

              {message && (
                <p className={`text-sm text-center mt-2 ${message.includes('✅') ? 'text-emerald-600' : 'text-red-600'}`}>
                  {message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
