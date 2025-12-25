import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { toast } from "sonner";
import {
  ClipboardList,
  Calendar,
  Users,
  TrendingUp,
  Target,
  ArrowRight,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const PODDashboard = () => {
  const { getAuthHeader, API_URL, user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [pointsSummary, setPointsSummary] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, pointsRes] = await Promise.all([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/points/summary`, { headers: getAuthHeader() }),
      ]);
      setStats(statsRes.data);
      setPointsSummary(pointsRes.data);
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

  const totalTeamPoints = pointsSummary.reduce((acc, p) => acc + p.total_points, 0);
  const teamTarget = 80; // POD monthly target
  const teamProgress = Math.min((totalTeamPoints / teamTarget) * 100, 100);

  return (
    <Layout title="POD Dashboard">
      <div className="space-y-6">
        {/* Welcome Section */}
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">POD Overview</h2>
          <p className="text-muted-foreground mt-1">Monitor your team's performance</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Team HSOs"
            value={stats?.team?.hsos || 0}
            icon={Users}
            color="primary"
            delay={100}
          />
          <StatCard
            title="Today's Surveys"
            value={stats?.today?.surveys || 0}
            icon={ClipboardList}
            color="accent"
            delay={200}
          />
          <StatCard
            title="Today's Bookings"
            value={stats?.today?.bookings || 0}
            icon={Calendar}
            color="success"
            delay={300}
          />
          <StatCard
            title="Monthly Activities"
            value={stats?.monthly?.total_activities || 0}
            icon={TrendingUp}
            color="warning"
            delay={400}
          />
        </div>

        {/* Team Target Progress */}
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
                  <p className="text-3xl font-bold">{totalTeamPoints}</p>
                  <p className="text-sm text-muted-foreground">of {teamTarget} points</p>
                </div>
                <p className="text-2xl font-semibold text-primary">{teamProgress.toFixed(0)}%</p>
              </div>
              <Progress value={teamProgress} className="h-3" />
            </div>
          </CardContent>
        </Card>

        {/* Team Points Chart */}
        <Card className="card-shadow animate-fade-in stagger-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Team Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {pointsSummary.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pointsSummary} layout="vertical">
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
                    <Bar dataKey="total_points" fill="hsl(166, 91%, 20%)" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                No team data available yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Points Summary Table */}
        <Card className="card-shadow animate-fade-in stagger-4">
          <CardHeader>
            <CardTitle className="text-lg">Points Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="points-table">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 font-medium">Name</th>
                    <th className="text-center py-3 font-medium">Surveys</th>
                    <th className="text-center py-3 font-medium">Bookings</th>
                    <th className="text-center py-3 font-medium">Samples</th>
                    <th className="text-center py-3 font-medium">Reports</th>
                    <th className="text-right py-3 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsSummary.map((p) => (
                    <tr key={p.user_id} className="border-b last:border-0">
                      <td className="py-3 font-medium">{p.user_name}</td>
                      <td className="text-center py-3">{p.survey_points}</td>
                      <td className="text-center py-3">{p.booking_points}</td>
                      <td className="text-center py-3">{p.sample_points}</td>
                      <td className="text-center py-3">{p.report_points}</td>
                      <td className="text-right py-3 font-bold text-primary">{p.total_points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4">
          <Button
            size="lg"
            className="h-auto py-4 rounded-xl"
            onClick={() => navigate("/hso/survey")}
            data-testid="pod-new-survey"
          >
            <ClipboardList className="w-5 h-5 mr-2" />
            New Survey
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-auto py-4 rounded-xl border-2 border-primary/20"
            onClick={() => navigate("/hso/booking")}
            data-testid="pod-new-booking"
          >
            <Calendar className="w-5 h-5 mr-2 text-primary" />
            <span className="text-primary">New Booking</span>
          </Button>
        </div>
      </div>
    </Layout>
  );
};

export default PODDashboard;
