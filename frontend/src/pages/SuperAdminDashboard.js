import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { Users, TrendingUp, FileText, Package, Bell, Video, Award, Settings, Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const COLORS = ["hsl(166, 91%, 20%)", "hsl(24, 95%, 53%)", "hsl(166, 76%, 50%)"];

const SuperAdminDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [pointsReport, setPointsReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - Super Admin Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/points-report`, { headers: getAuthHeader() }),
      ]);
      
      // Safe extraction with defaults
      setStats(results[0].status === 'fulfilled' ? results[0].value.data : { team: { supervisors: 0, pods: 0, hsos: 0 } });
      setPointsReport(results[1].status === 'fulfilled' ? results[1].value.data : { hso: [], pod: [], supervisor: [], totals: { today: 0, monthly: 0 } });
    } catch (error) {
      console.error("Error:", error);
      setStats({ team: { supervisors: 0, pods: 0, hsos: 0 } });
      setPointsReport({ hso: [], pod: [], supervisor: [], totals: { today: 0, monthly: 0 } });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Super Admin Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const roleDistribution = [
    { name: "Supervisors", value: stats?.team?.supervisors || 0 },
    { name: "PODs", value: stats?.team?.pods || 0 },
    { name: "HSOs", value: stats?.team?.hsos || 0 },
  ];

  return (
    <Layout title="Super Admin Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div><h2 className="text-2xl md:text-3xl font-bold tracking-tight">Super Admin Dashboard</h2><p className="text-muted-foreground mt-1">Full system administration and control</p></div>
        </div>

        {/* Admin Quick Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/admin/users")} data-testid="admin-users"><Users className="w-5 h-5" /><span className="text-sm">Manage Users</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/admin/products")} data-testid="admin-products"><Package className="w-5 h-5" /><span className="text-sm">Products</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/admin/reports")} data-testid="admin-reports"><Download className="w-5 h-5" /><span className="text-sm">Export</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/offers")} data-testid="admin-offers"><Bell className="w-5 h-5" /><span className="text-sm">Offers</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/training")} data-testid="admin-training"><Video className="w-5 h-5" /><span className="text-sm">Training</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/performers")} data-testid="admin-performers"><Award className="w-5 h-5" /><span className="text-sm">Performers</span></Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Supervisors" value={stats?.team?.supervisors || 0} icon={Users} color="primary" delay={100} />
          <StatCard title="POD Leaders" value={stats?.team?.pods || 0} icon={Users} color="accent" delay={200} />
          <StatCard title="HSOs" value={stats?.team?.hsos || 0} icon={Users} color="success" delay={300} />
          <StatCard title="Total Points" value={(pointsReport?.totals?.monthly || 0).toFixed(2)} icon={TrendingUp} color="warning" delay={400} />
        </div>

        {/* Organization Totals */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader><CardTitle className="text-lg">Organization Points Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-6 rounded-xl bg-accent/10 border border-accent/20 text-center">
                <p className="text-sm text-muted-foreground">Today's Total</p>
                <p className="text-4xl font-bold text-accent">{(pointsReport?.totals?.today || 0).toFixed(2)}</p>
              </div>
              <div className="p-6 rounded-xl bg-primary/10 border border-primary/20 text-center">
                <p className="text-sm text-muted-foreground">Monthly Total</p>
                <p className="text-4xl font-bold text-primary">{(pointsReport?.totals?.monthly || 0).toFixed(2)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Charts Row */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader><CardTitle className="text-lg">Team Distribution</CardTitle></CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roleDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="value">
                      {roleDistribution.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                    </Pie>
                    <Tooltip /><Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader><CardTitle className="text-lg">Top HSOs by Points</CardTitle></CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(pointsReport?.hso || []).slice(0, 5)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="user_name" width={80} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "white", border: "1px solid #e5e7eb", borderRadius: "8px" }} />
                    <Bar dataKey="monthly_points" fill="hsl(166, 91%, 20%)" radius={[0, 4, 4, 0]} name="Monthly Points" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Tables */}
        {["hso", "pod", "supervisor"].map((role) => (
          <Card key={role} className="card-shadow animate-fade-in">
            <CardHeader><CardTitle className="text-lg capitalize">{role === "hso" ? "HSO" : role === "pod" ? "POD" : "Supervisor"} Performance</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid={`admin-${role}-table`}>
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">Name</th><th className="text-center py-3 px-4 font-medium">Today</th><th className="text-center py-3 px-4 font-medium">Monthly</th><th className="text-center py-3 px-4 font-medium">Target</th><th className="text-right py-3 px-4 font-medium">Progress</th></tr></thead>
                  <tbody>
                    {(pointsReport?.[role] || []).slice(0, 10).map((u) => {
                      const progress = u.target ? Math.round((u.monthly_points / u.target) * 100) : 0;
                      return (
                        <tr key={u.user_id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-3 px-4 font-medium">{u.user_name}</td>
                          <td className="text-center py-3 px-4">{u.today_points}</td>
                          <td className="text-center py-3 px-4 font-bold">{u.monthly_points}</td>
                          <td className="text-center py-3 px-4 text-muted-foreground">{u.target}</td>
                          <td className="text-right py-3 px-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${progress >= 100 ? "bg-emerald-100 text-emerald-700" : progress >= 50 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>{progress}%</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {(!pointsReport?.[role] || pointsReport[role].length === 0) && (<div className="text-center py-8 text-muted-foreground">No data available</div>)}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </Layout>
  );
};

export default SuperAdminDashboard;
