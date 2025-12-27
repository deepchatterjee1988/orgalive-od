import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Users, FileText, CalendarCheck } from "lucide-react";

const SupervisorDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [teamPoints, setTeamPoints] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - Supervisor Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const result = await axios.get(`${API_URL}/supervisor/team-points`, { headers: getAuthHeader() });
      setTeamPoints(result.data);
    } catch (error) {
      console.error("Error:", error);
      setTeamPoints({ team: [], your_point: 0 });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Supervisor Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const teamData = teamPoints?.team || [];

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

        {/* Your Point - Single Value */}
        <Card className="card-shadow animate-fade-in stagger-1 border-2 border-primary/30">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-lg text-muted-foreground mb-2">Your Point</p>
              <p className="text-6xl font-bold text-primary">{(teamPoints?.your_point || 0).toFixed(2)}</p>
              <p className="text-sm text-muted-foreground mt-2">(Sum of {teamData.length} PODs)</p>
            </div>
          </CardContent>
        </Card>

        {/* POD Team Table - Simplified */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Users className="w-5 h-5" />POD Points</CardTitle></CardHeader>
          <CardContent>
            {teamData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="supervisor-team-table">
                  <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">POD Name</th><th className="text-center py-3 px-4 font-medium">HSOs</th><th className="text-right py-3 px-4 font-medium">Point</th></tr></thead>
                  <tbody>
                    {teamData.map((pod) => (
                      <tr key={pod.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{pod.user_name}</td>
                        <td className="text-center py-3 px-4">{pod.hso_count}</td>
                        <td className="text-right py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{(pod.points || 0).toFixed(2)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (<div className="text-center py-8 text-muted-foreground">No PODs assigned yet</div>)}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default SupervisorDashboard;
