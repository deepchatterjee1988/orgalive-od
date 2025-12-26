import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { Users, TrendingUp, FileText, ClipboardList, Calendar } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

const COLORS = ["hsl(166, 91%, 20%)", "hsl(24, 95%, 53%)", "hsl(166, 76%, 50%)"];

const ManagerDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - Manager Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const statsRes = await axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() });
      setStats(statsRes.data);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Manager Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const roleDistribution = [
    { name: "Supervisors", value: stats?.team?.supervisors || 0 },
    { name: "PODs", value: stats?.team?.pods || 0 },
    { name: "HSOs", value: stats?.team?.hsos || 0 },
  ];

  return (
    <Layout title="Manager Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div><h2 className="text-2xl md:text-3xl font-bold tracking-tight">Manager Dashboard</h2><p className="text-muted-foreground mt-1">Performance overview (Read-only)</p></div>
          <Button variant="outline" onClick={() => navigate("/admin/reports")} data-testid="manager-reports-btn"><FileText className="w-4 h-4 mr-2" />View Reports</Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Supervisors" value={stats?.team?.supervisors || 0} icon={Users} color="primary" delay={100} />
          <StatCard title="POD Leaders" value={stats?.team?.pods || 0} icon={Users} color="accent" delay={200} />
          <StatCard title="HSOs" value={stats?.team?.hsos || 0} icon={Users} color="success" delay={300} />
          <StatCard title="Monthly Activities" value={stats?.monthly?.total_activities || 0} icon={TrendingUp} color="warning" delay={400} />
        </div>

        {/* Activity Summary */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader><CardTitle className="text-lg">Today's Activity</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/10">
                  <div className="flex items-center gap-2 text-primary mb-2"><ClipboardList className="w-5 h-5" /><span className="font-medium">Surveys</span></div>
                  <p className="text-3xl font-bold">{stats?.today?.surveys || 0}</p>
                </div>
                <div className="p-4 rounded-xl bg-accent/5 border border-accent/10">
                  <div className="flex items-center gap-2 text-accent mb-2"><Calendar className="w-5 h-5" /><span className="font-medium">Bookings</span></div>
                  <p className="text-3xl font-bold">{stats?.today?.bookings || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader><CardTitle className="text-lg">Monthly Activity</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-secondary"><p className="text-sm text-muted-foreground mb-1">Total Surveys</p><p className="text-3xl font-bold">{stats?.monthly?.surveys || 0}</p></div>
                <div className="p-4 rounded-xl bg-secondary"><p className="text-sm text-muted-foreground mb-1">Total Bookings</p><p className="text-3xl font-bold">{stats?.monthly?.bookings || 0}</p></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Team Distribution */}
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

        <p className="text-center text-muted-foreground text-sm">Note: Manager role has read-only access to performance dashboards. For administrative actions, contact Super Admin.</p>
      </div>
    </Layout>
  );
};

export default ManagerDashboard;
