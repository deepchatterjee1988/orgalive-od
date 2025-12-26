import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import {
  ClipboardList,
  Calendar,
  Users,
  TrendingUp,
  Target,
  Award,
  Bell,
  Video,
} from "lucide-react";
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
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, teamRes, offersRes, performersRes] = await Promise.all([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/pod/team-points`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/performers/latest`, { headers: getAuthHeader() }),
      ]);
      setStats(statsRes.data);
      setTeamPoints(teamRes.data);
      setOffers(offersRes.data);
      setPerformers(performersRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout title="POD Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  const podAggregate = teamPoints?.pod_aggregate || {};
  const teamData = teamPoints?.team || [];

  return (
    <Layout title="POD Dashboard">
      <div className="space-y-6">
        {/* Welcome Section */}
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">POD Overview</h2>
          <p className="text-muted-foreground mt-1">Monitor your team's daily performance</p>
        </div>

        {/* POD Aggregate Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Team HSOs"
            value={podAggregate.hso_count || 0}
            icon={Users}
            color="primary"
            delay={100}
          />
          <StatCard
            title="Today's Points"
            value={podAggregate.today_total || 0}
            icon={TrendingUp}
            color="accent"
            delay={200}
          />
          <StatCard
            title="Monthly Points"
            value={podAggregate.monthly_total || 0}
            icon={Target}
            color="success"
            delay={300}
          />
          <StatCard
            title="Monthly Target"
            value={podAggregate.target || 80}
            icon={Target}
            color="warning"
            delay={400}
          />
        </div>

        {/* Team Points Progress */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Monthly Target Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-3xl font-bold">{podAggregate.monthly_total || 0}</p>
                  <p className="text-sm text-muted-foreground">of {podAggregate.target || 80} points</p>
                </div>
                <p className="text-2xl font-semibold text-primary">
                  {podAggregate.target ? Math.round((podAggregate.monthly_total / podAggregate.target) * 100) : 0}%
                </p>
              </div>
              <div className="w-full bg-secondary rounded-full h-3">
                <div
                  className="bg-primary h-3 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      ((podAggregate.monthly_total || 0) / (podAggregate.target || 80)) * 100,
                      100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Team Points Table - Daily & Monthly */}
        <Card className="card-shadow animate-fade-in stagger-3">
          <CardHeader>
            <CardTitle className="text-lg">Team Performance - Points Summary</CardTitle>
          </CardHeader>
          <CardContent>
            {teamData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="pod-team-table">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-3 px-4 font-medium">HSO Name</th>
                      <th className="text-center py-3 px-4 font-medium">Today's Points</th>
                      <th className="text-center py-3 px-4 font-medium">Monthly Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamData.map((member, index) => (
                      <tr key={member.user_id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="py-3 px-4 font-medium">{member.user_name}</td>
                        <td className="text-center py-3 px-4">
                          <span className="px-3 py-1 bg-accent/10 text-accent rounded-full font-semibold">
                            {member.today_points}
                          </span>
                        </td>
                        <td className="text-center py-3 px-4">
                          <span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">
                            {member.monthly_points}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No HSOs assigned to your team yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Points Chart */}
        {teamData.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader>
              <CardTitle className="text-lg">Monthly Points Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                    <XAxis type="number" />
                    <YAxis
                      type="category"
                      dataKey="user_name"
                      width={100}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "white",
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px",
                      }}
                    />
                    <Bar dataKey="monthly_points" fill="hsl(166, 91%, 20%)" radius={[0, 4, 4, 0]} name="Monthly Points" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Offers/Announcements Section */}
        {offers.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-4 border-l-4 border-l-accent">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="w-5 h-5 text-accent" />
                Announcements & Offers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {offers.slice(0, 3).map((offer) => (
                <div
                  key={offer.id}
                  className="p-4 rounded-lg bg-accent/5 border border-accent/20"
                  data-testid={`offer-${offer.id}`}
                >
                  <h4 className="font-semibold text-accent">{offer.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1">{offer.description}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Valid: {offer.valid_from} to {offer.valid_till}
                  </p>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/offers")}
                className="w-full text-accent"
              >
                View All Announcements
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Performer of the Month */}
        {performers.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-4">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                Performers of the Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {performers.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 text-center"
                    data-testid={`performer-${p.role}`}
                  >
                    <div className="w-12 h-12 mx-auto bg-amber-500 rounded-full flex items-center justify-center mb-3">
                      <Award className="w-6 h-6 text-white" />
                    </div>
                    <p className="font-bold">{p.user_name}</p>
                    <p className="text-xs text-amber-700 uppercase font-medium">{p.role}</p>
                    <p className="text-sm text-muted-foreground mt-1">{p.total_points} points</p>
                    <span className="inline-block mt-2 px-3 py-1 bg-amber-500 text-white text-xs rounded-full">
                      {p.badge || "Star Performer"}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Button
            size="lg"
            className="h-auto py-4 rounded-xl flex-col gap-2"
            onClick={() => navigate("/hso/survey")}
            data-testid="pod-new-survey"
          >
            <ClipboardList className="w-5 h-5" />
            <span className="text-sm">New Survey</span>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-auto py-4 rounded-xl border-2 border-primary/20 flex-col gap-2"
            onClick={() => navigate("/hso/booking")}
            data-testid="pod-new-booking"
          >
            <Calendar className="w-5 h-5 text-primary" />
            <span className="text-sm text-primary">New Booking</span>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-auto py-4 rounded-xl flex-col gap-2"
            onClick={() => navigate("/training")}
            data-testid="pod-training"
          >
            <Video className="w-5 h-5" />
            <span className="text-sm">Training</span>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-auto py-4 rounded-xl flex-col gap-2"
            onClick={() => navigate("/offers")}
            data-testid="pod-offers"
          >
            <Bell className="w-5 h-5" />
            <span className="text-sm">Offers</span>
          </Button>
        </div>
      </div>
    </Layout>
  );
};

export default PODDashboard;
