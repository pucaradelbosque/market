import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Home as HomeIcon } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({ email: '', password: '', full_name: '', building: '', unit: '' });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({
      email: loginData.email,
      password: loginData.password,
    });
    if (error) setMessage('❌ Error: ' + error.message);
    else navigate('/');
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    const { error } = await supabase.auth.signUp({
      email: registerData.email,
      password: registerData.password,
      options: {
        data: {
          full_name: registerData.full_name,
          building: registerData.building,
          unit: registerData.unit,
        },
      },
    });
    if (error) setMessage('❌ Error: ' + error.message);
    else setMessage('✅ ¡Registro exitoso! Revisa tu correo o intenta iniciar sesión.');
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md border-emerald-200 shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto bg-emerald-100 p-3 rounded-full w-fit mb-2">
            <HomeIcon className="w-8 h-8 text-emerald-700" />
          </div>
          <CardTitle className="text-2xl text-emerald-800">Comunova Market</CardTitle>
          <CardDescription>El marketplace de tu comunidad</CardDescription>
        </CardHeader>
        
        <Tabs defaultValue="login" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Iniciar Sesión</TabsTrigger>
            <TabsTrigger value="register">Registrarse</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={handleLogin}>
              <CardContent className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Correo electrónico</Label>
                  <Input id="login-email" type="email" placeholder="vecino@ejemplo.com" required
                    value={loginData.email} onChange={e => setLoginData({...loginData, email: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Contraseña</Label>
                  <Input id="login-password" type="password" required
                    value={loginData.password} onChange={e => setLoginData({...loginData, password: e.target.value})} />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                  {loading ? 'Entrando...' : 'Ingresar'}
                </Button>
              </CardFooter>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleRegister}>
              <CardContent className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="reg-name">Nombre completo</Label>
                  <Input id="reg-name" placeholder="Juan Pérez" required
                    value={registerData.full_name} onChange={e => setRegisterData({...registerData, full_name: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="reg-building">Edificio / Calle</Label>
                    <Input id="reg-building" placeholder="Torre A" required
                      value={registerData.building} onChange={e => setRegisterData({...registerData, building: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-unit">Depto / Casa</Label>
                    <Input id="reg-unit" placeholder="402" required
                      value={registerData.unit} onChange={e => setRegisterData({...registerData, unit: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-email">Correo electrónico</Label>
                  <Input id="reg-email" type="email" placeholder="vecino@ejemplo.com" required
                    value={registerData.email} onChange={e => setRegisterData({...registerData, email: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-password">Contraseña (mín. 6 caracteres)</Label>
                  <Input id="reg-password" type="password" minLength={6} required
                    value={registerData.password} onChange={e => setRegisterData({...registerData, password: e.target.value})} />
                </div>
              </CardContent>
              <CardFooter className="flex-col gap-2">
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                  {loading ? 'Registrando...' : 'Crear cuenta de vecino'}
                </Button>
                {message && <p className="text-sm text-center text-gray-600 mt-2">{message}</p>}
              </CardFooter>
            </form>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
