import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { Users, Target, FileText, CalendarCheck, ArrowRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const SupervisorDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [teamPoints, setTeamPoints] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - Supervisor Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/supervisor/team-points`, { headers: getAuthHeader() }),
      ]);
      
      // Safe extraction with defaults
      setStats(results[0].status === 'fulfilled' ? results[0].value.data : { team: { hsos: 0 }, follow_ups_today: 0 });
      setTeamPoints(results[1].status === 'fulfilled' ? results[1].value.data : { team: [], supervisor_aggregate: { today_total: 0, monthly_total: 0, target: 400, pod_count: 0 } });
    } catch (error) {
      console.error("Error:", error);
      setStats({ team: { hsos: 0 }, follow_ups_today: 0 });
      setTeamPoints({ team: [], supervisor_aggregate: { today_total: 0, monthly_total: 0, target: 400, pod_count: 0 } });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Supervisor Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const supervisorAggregate = teamPoints?.supervisor_aggregate || {};
  const teamData = teamPoints?.team || [];
  const progressPercent = supervisorAggregate.target ? Math.min((supervisorAggregate.monthly_total / supervisorAggregate.target) * 100, 100) : 0;

  return (
    <Layout title="Supervisor Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div><h2 className="text-2xl md:text-3xl font-bold tracking-tight">Supervisor Dashboard</h2><p className="text-muted-foreground mt-1">Monitor your PODs' performance</p></div>
          <div className="flex gap-3">
            <Button onClick={() => navigate("/hso/follow-ups")} data-testid="follow-ups-btn"><CalendarCheck className="w-4 h-4 mr-2" />Follow-ups</Button>
            <Button variant="outline" onClick={() => navigate("/admin/reports")} data-testid="reports-btn"><FileText className="w-4 h-4 mr-2" />Reports</Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total PODs" value={supervisorAggregate.pod_count || 0} icon={Users} color="primary" delay={100} />
          <StatCard title="Total HSOs" value={stats?.team?.hsos || 0} icon={Users} color="accent" delay={200} />
          <StatCard title="Today's Points" value={(supervisorAggregate.today_total || 0).toFixed(2)} icon={Target} color="success" delay={300} />
          <StatCard title="Monthly Points" value={(supervisorAggregate.monthly_total || 0).toFixed(2)} icon={Target} color="warning" delay={400} />
        </div>

        {/* Target Progress */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Target className="w-5 h-5 text-primary" />Team Monthly Target</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div><p className="text-4xl font-bold">{(supervisorAggregate.monthly_total || 0).toFixed(2)}</p><p className="text-sm text-muted-foreground">of {supervisorAggregate.target || 400} points target</p></div>
                <div className="text-right"><p className="text-3xl font-semibold text-primary">{progressPercent.toFixed(0)}%</p><p className="text-xs text-muted-foreground">achieved</p></div>
              </div>
              <div className="w-full bg-secondary rounded-full h-4"><div className="bg-primary h-4 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} /></div>
            </div>
          </CardContent>
        </Card>

        {/* POD Team Table */}
        <Card className="card-shadow animate-fade-in stagger-3">
          <CardHeader><CardTitle className="text-lg">POD Performance - Points Summary</CardTitle></CardHeader>
          <CardContent>
            {teamData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="supervisor-team-table">
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">POD Name</th><th className="text-center py-3 px-4 font-medium">HSOs</th><th className="text-center py-3 px-4 font-medium">Today's Points</th><th className="text-center py-3 px-4 font-medium">Monthly Points</th></tr></thead>
                  <tbody>
                    {teamData.map((pod) => (
                      <tr key={pod.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{pod.user_name}</td>
                        <td className="text-center py-3 px-4">{pod.hso_count}</td>
                        <td className="text-center py-3 px-4"><span className="px-3 py-1 bg-accent/10 text-accent rounded-full font-semibold">{(pod.today_points || 0).toFixed(2)}</span></td>
                        <td className="text-center py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{(pod.monthly_points || 0).toFixed(2)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (<div className="text-center py-8 text-muted-foreground">No PODs assigned yet</div>)}
          </CardContent>
        </Card>

        {/* Chart */}
        {teamData.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-4">
            <CardHeader><CardTitle className="text-lg">POD Monthly Points Comparison</CardTitle></CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="user_name" width={100} tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: "white", border: "1px solid #e5e7eb", borderRadius: "8px" }} />
                    <Bar dataKey="monthly_points" fill="hsl(166, 91%, 20%)" radius={[0, 4, 4, 0]} name="Monthly Points" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
};

export default SupervisorDashboard;
