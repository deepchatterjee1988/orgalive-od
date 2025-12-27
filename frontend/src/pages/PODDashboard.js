import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ClipboardList, Users, Award, Video, Bell } from "lucide-react";

const PODDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [teamPoints, setTeamPoints] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - POD Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/pod/team-points`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
      ]);
      setTeamPoints(results[0].status === 'fulfilled' ? results[0].value.data : { team: [], your_point: 0 });
      setOffers(results[1].status === 'fulfilled' ? results[1].value.data : []);
    } catch (error) {
      console.error("Error:", error);
      setTeamPoints({ team: [], your_point: 0 });
      setOffers([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="POD Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const teamData = teamPoints?.team || [];

  return (
    <Layout title="POD Dashboard">
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">POD Overview</h2>
          <p className="text-muted-foreground mt-1">Monitor your team's performance</p>
        </div>

        {/* Your Point - Single Value */}
        <Card className="card-shadow animate-fade-in stagger-1 border-2 border-primary/30">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-lg text-muted-foreground mb-2">Your Point</p>
              <p className="text-6xl font-bold text-primary">{(teamPoints?.your_point || 0).toFixed(2)}</p>
              <p className="text-sm text-muted-foreground mt-2">(Own + {teamData.length} HSOs)</p>
            </div>
          </CardContent>
        </Card>

        {/* Team Points Table - Simplified */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Users className="w-5 h-5" />Team Points</CardTitle></CardHeader>
          <CardContent>
            {teamData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="pod-team-table">
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">HSO Name</th><th className="text-right py-3 px-4 font-medium">Point</th></tr></thead>
                  <tbody>
                    {teamData.map((member) => (
                      <tr key={member.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{member.user_name}</td>
                        <td className="text-right py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{(member.points || 0).toFixed(2)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (<div className="text-center py-8 text-muted-foreground">No HSOs assigned to your team yet</div>)}
          </CardContent>
        </Card>

        {/* Offers */}
        {offers.length > 0 && (
          <Card className="card-shadow animate-fade-in border-l-4 border-l-accent">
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
