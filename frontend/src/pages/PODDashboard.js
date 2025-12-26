import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { ClipboardList, Calendar, Users, Target, Award, Bell, Video, CalendarCheck } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const PODDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [teamPoints, setTeamPoints] = useState(null);
  const [offers, setOffers] = useState([]);
  const [performers, setPerformers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - POD Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/pod/team-points`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/performers`, { headers: getAuthHeader() }),
      ]);
      
      // Safe extraction with defaults
      setStats(results[0].status === 'fulfilled' ? results[0].value.data : { follow_ups_today: 0 });
      setTeamPoints(results[1].status === 'fulfilled' ? results[1].value.data : { team: [], pod_aggregate: { today_total: 0, monthly_total: 0, target: 80, hso_count: 0 } });
      setOffers(results[2].status === 'fulfilled' ? results[2].value.data : []);
      setPerformers(results[3].status === 'fulfilled' ? (results[3].value.data || []).slice(0, 3) : []);
    } catch (error) {
      console.error("Error:", error);
      // Set safe defaults on error
      setStats({ follow_ups_today: 0 });
      setTeamPoints({ team: [], pod_aggregate: { today_total: 0, monthly_total: 0, target: 80, hso_count: 0 } });
      setOffers([]);
      setPerformers([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="POD Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const podAggregate = teamPoints?.pod_aggregate || {};
  const teamData = teamPoints?.team || [];
  const progressPercent = podAggregate.target ? Math.min((podAggregate.monthly_total / podAggregate.target) * 100, 100) : 0;

  return (
    <Layout title="POD Dashboard">
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">POD Overview</h2>
          <p className="text-muted-foreground mt-1">Monitor your team's daily performance</p>
        </div>

        {/* POD Aggregate Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Team HSOs" value={podAggregate.hso_count || 0} icon={Users} color="primary" delay={100} />
          <StatCard title="Today's Points" value={(podAggregate.today_total || 0).toFixed(2)} icon={Target} color="accent" delay={200} />
          <StatCard title="Monthly Points" value={(podAggregate.monthly_total || 0).toFixed(2)} icon={Target} color="success" delay={300} />
          <StatCard title="Follow-ups Today" value={stats?.follow_ups_today || 0} icon={CalendarCheck} color="warning" delay={400} />
        </div>

        {/* POD Target Progress */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Target className="w-5 h-5 text-primary" />Monthly Target Progress</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div><p className="text-3xl font-bold">{(podAggregate.monthly_total || 0).toFixed(2)}</p><p className="text-sm text-muted-foreground">of {podAggregate.target || 80} points</p></div>
                <p className="text-2xl font-semibold text-primary">{progressPercent.toFixed(0)}%</p>
              </div>
              <div className="w-full bg-secondary rounded-full h-3"><div className="bg-primary h-3 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} /></div>
            </div>
          </CardContent>
        </Card>

        {/* Team Points Table */}
        <Card className="card-shadow animate-fade-in stagger-3">
          <CardHeader><CardTitle className="text-lg">Team Performance - Points Summary</CardTitle></CardHeader>
          <CardContent>
            {teamData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="pod-team-table">
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">HSO Name</th><th className="text-center py-3 px-4 font-medium">Today's Points</th><th className="text-center py-3 px-4 font-medium">Monthly Points</th></tr></thead>
                  <tbody>
                    {teamData.map((member) => (
                      <tr key={member.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{member.user_name}</td>
                        <td className="text-center py-3 px-4"><span className="px-3 py-1 bg-accent/10 text-accent rounded-full font-semibold">{(member.today_points || 0).toFixed(2)}</span></td>
                        <td className="text-center py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{(member.monthly_points || 0).toFixed(2)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (<div className="text-center py-8 text-muted-foreground">No HSOs assigned to your team yet</div>)}
          </CardContent>
        </Card>

        {/* Chart */}
        {teamData.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader><CardTitle className="text-lg">Monthly Points Distribution</CardTitle></CardHeader>
            <CardContent>
              <div className="h-64">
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

        {/* Offers */}
        {offers.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-4 border-l-4 border-l-accent">
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Bell className="w-5 h-5 text-accent" />Announcements</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {offers.slice(0, 2).map((offer) => (<div key={offer.id} className="p-4 rounded-lg bg-accent/5 border border-accent/20"><h4 className="font-semibold text-accent">{offer.title}</h4><p className="text-sm text-muted-foreground mt-1">{offer.description}</p></div>))}
              <Button variant="ghost" size="sm" onClick={() => navigate("/offers")} className="w-full text-accent">View All</Button>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-4">
          <Button size="lg" className="h-auto py-4 rounded-xl flex-col gap-2" onClick={() => navigate("/hso/survey")} data-testid="pod-new-survey"><ClipboardList className="w-5 h-5" /><span className="text-sm">New Survey</span></Button>
          <Button variant="outline" className="h-auto py-4 rounded-xl flex-col gap-2" onClick={() => navigate("/training")} data-testid="pod-training"><Video className="w-5 h-5" /><span className="text-sm">Training</span></Button>
          <Button variant="outline" className="h-auto py-4 rounded-xl flex-col gap-2" onClick={() => navigate("/performers")} data-testid="pod-performers"><Award className="w-5 h-5" /><span className="text-sm">Performers</span></Button>
        </div>
      </div>
    </Layout>
  );
};

export default PODDashboard;
