import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, HeartPulse } from "lucide-react";
import axios from "axios";

const LoginPage = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const { login, user, API_URL } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      switch (user.role) {
        case "hso":
          navigate("/hso");
          break;
        case "pod":
          navigate("/pod");
          break;
        case "supervisor":
          navigate("/supervisor");
          break;
        case "manager":
          navigate("/manager");
          break;
        default:
          break;
      }
    }
  }, [user, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error("Please enter username and password");
      return;
    }

    setLoading(true);
    try {
      await login(username, password);
      toast.success("Login successful!");
    } catch (error) {
      console.error("Login error:", error);
      toast.error(error.response?.data?.detail || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      const response = await axios.post(`${API_URL}/seed`);
      toast.success("Demo users created!", {
        description: "Use hso1/hso123, pod1/pod123, supervisor1/super123, or manager1/manager123",
      });
      console.log("Seed data:", response.data);
    } catch (error) {
      console.error("Seed error:", error);
      toast.error("Failed to create demo users");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Hero Image */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-primary">
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/80" />
        <img
          src="https://images.unsplash.com/photo-1755189118414-14c8dacdb082?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njd8MHwxfHNlYXJjaHwxfHxkb2N0b3IlMjBwb3J0cmFpdCUyMHByb2Zlc3Npb25hbHxlbnwwfHx8fDE3NjY2OTU3MjB8MA&ixlib=rb-4.1.0&q=85"
          alt="Healthcare professional"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 flex flex-col justify-center px-12">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <HeartPulse className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">HSO Portal</h1>
              <p className="text-white/80">Health Screening Officer Management</p>
            </div>
          </div>
          <div className="space-y-6 text-white/90 max-w-md">
            <div className="flex items-start gap-4 animate-fade-in stagger-1">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <span className="text-lg font-bold">1</span>
              </div>
              <div>
                <h3 className="font-semibold text-lg">Track Health Surveys</h3>
                <p className="text-white/70 text-sm">Conduct and record health surveys efficiently</p>
              </div>
            </div>
            <div className="flex items-start gap-4 animate-fade-in stagger-2">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <span className="text-lg font-bold">2</span>
              </div>
              <div>
                <h3 className="font-semibold text-lg">Manage Bookings</h3>
                <p className="text-white/70 text-sm">Schedule and track blood tests and health checkups</p>
              </div>
            </div>
            <div className="flex items-start gap-4 animate-fade-in stagger-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <span className="text-lg font-bold">3</span>
              </div>
              <div>
                <h3 className="font-semibold text-lg">Monitor Performance</h3>
                <p className="text-white/70 text-sm">Track team activities and generate reports</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile Header */}
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <HeartPulse className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">HSO Portal</h1>
              <p className="text-sm text-muted-foreground">Health Screening Management</p>
            </div>
          </div>

          <Card className="card-shadow border-0 animate-fade-in">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-2xl font-bold tracking-tight">Welcome back</CardTitle>
              <CardDescription>Enter your credentials to access the portal</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    type="text"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="h-12"
                    data-testid="login-username"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 pr-12"
                      data-testid="login-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 rounded-full font-semibold text-base"
                  disabled={loading}
                  data-testid="login-submit"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>

              <div className="mt-6 pt-6 border-t">
                <p className="text-sm text-muted-foreground text-center mb-4">
                  First time? Create demo accounts to explore
                </p>
                <Button
                  variant="outline"
                  className="w-full h-11 rounded-full"
                  onClick={handleSeedData}
                  disabled={seeding}
                  data-testid="seed-data-btn"
                >
                  {seeding ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create Demo Users"
                  )}
                </Button>
                <div className="mt-4 text-xs text-muted-foreground text-center space-y-1">
                  <p><strong>HSO:</strong> hso1 / hso123</p>
                  <p><strong>POD:</strong> pod1 / pod123</p>
                  <p><strong>Supervisor:</strong> supervisor1 / super123</p>
                  <p><strong>Manager:</strong> manager1 / manager123</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
