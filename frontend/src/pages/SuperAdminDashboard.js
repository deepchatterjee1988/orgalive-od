import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Users, TrendingUp, Package, Bell, Video, Award, Download } from "lucide-react";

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
      setStats(results[0].status === 'fulfilled' ? results[0].value.data : { team: { supervisors: 0, pods: 0, hsos: 0 } });
      setPointsReport(results[1].status === 'fulfilled' ? results[1].value.data : { hso: [], pod: [], supervisor: [], total_points: 0 });
    } catch (error) {
      console.error("Error:", error);
      setStats({ team: { supervisors: 0, pods: 0, hsos: 0 } });
      setPointsReport({ hso: [], pod: [], supervisor: [], total_points: 0 });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Super Admin Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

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
          <StatCard title="Total Points" value={(pointsReport?.total_points || 0).toFixed(2)} icon={TrendingUp} color="warning" delay={400} />
        </div>

        {/* Organization Total Points */}
        <Card className="card-shadow animate-fade-in stagger-2 border-2 border-primary/30">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-lg text-muted-foreground mb-2">Organization Total Point</p>
              <p className="text-6xl font-bold text-primary">{(pointsReport?.total_points || 0).toFixed(2)}</p>
              <p className="text-sm text-muted-foreground mt-2">(Sum of all Supervisors)</p>
            </div>
          </CardContent>
        </Card>

        {/* Simplified Tables - Only Name and Point */}
        {["supervisor", "pod", "hso"].map((role) => (
          <Card key={role} className="card-shadow animate-fade-in">
            <CardHeader><CardTitle className="text-lg capitalize">{role === "hso" ? "HSO" : role === "pod" ? "POD" : "Supervisor"} Points</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid={`admin-${role}-table`}>
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">Name</th><th className="text-right py-3 px-4 font-medium">Point</th></tr></thead>
                  <tbody>
                    {(pointsReport?.[role] || []).slice(0, 10).map((u) => (
                      <tr key={u.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{u.user_name}</td>
                        <td className="text-right py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{(u.points || 0).toFixed(2)}</span></td>
                      </tr>
                    ))}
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
