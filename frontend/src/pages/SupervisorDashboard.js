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
  FileText,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = ["hsl(166, 91%, 20%)", "hsl(24, 95%, 53%)", "hsl(166, 76%, 50%)", "hsl(215, 16%, 47%)"];

const SupervisorDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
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
      <Layout title="Supervisor Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  const totalTeamPoints = pointsSummary.reduce((acc, p) => acc + p.total_points, 0);
  const supervisorTarget = 400;
  const teamProgress = Math.min((totalTeamPoints / supervisorTarget) * 100, 100);

  const statusData = [
    { name: "Booked", value: stats?.booking_status?.booked || 0 },
    { name: "Sample Collected", value: stats?.booking_status?.sample_collected || 0 },
    { name: "Report Ready", value: stats?.booking_status?.report_ready || 0 },
  ];

  return (
    <Layout title="Supervisor Dashboard">
      <div className="space-y-6">
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Supervisor Dashboard</h2>
            <p className="text-muted-foreground mt-1">Complete team performance overview</p>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => navigate("/manager/users")} data-testid="manage-team-btn">
              <Users className="w-4 h-4 mr-2" />
              Manage Team
            </Button>
            <Button variant="outline" onClick={() => navigate("/manager/reports")} data-testid="view-reports-btn">
              <FileText className="w-4 h-4 mr-2" />
              Reports
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total PODs"
            value={stats?.team?.pods || 0}
            icon={Users}
            color="primary"
            delay={100}
          />
          <StatCard
            title="Total HSOs"
            value={stats?.team?.hsos || 0}
            icon={Users}
            color="accent"
            delay={200}
          />
          <StatCard
            title="Monthly Surveys"
            value={stats?.monthly?.surveys || 0}
            icon={ClipboardList}
            color="success"
            delay={300}
          />
          <StatCard
            title="Monthly Bookings"
            value={stats?.monthly?.bookings || 0}
            icon={Calendar}
            color="warning"
            delay={400}
          />
        </div>

        {/* Target Progress */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Team Monthly Target
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-4xl font-bold">{totalTeamPoints}</p>
                  <p className="text-sm text-muted-foreground">of {supervisorTarget} points target</p>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-semibold text-primary">{teamProgress.toFixed(0)}%</p>
                  <p className="text-xs text-muted-foreground">achieved</p>
                </div>
              </div>
              <Progress value={teamProgress} className="h-4" />
            </div>
          </CardContent>
        </Card>

        {/* Charts Row */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Team Performance */}
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader>
              <CardTitle className="text-lg">Team Points Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {pointsSummary.length > 0 ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pointsSummary.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                      <XAxis type="number" />
                      <YAxis
                        type="category"
                        dataKey="user_name"
                        width={80}
                        tick={{ fontSize: 11 }}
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
                <div className="h-72 flex items-center justify-center text-muted-foreground">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>

          {/* Booking Status Pie */}
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader>
              <CardTitle className="text-lg">Booking Status Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                      labelLine={false}
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Points Table */}
        <Card className="card-shadow animate-fade-in stagger-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Detailed Performance Report</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/manager/reports")}
              className="text-primary"
            >
              Export <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="supervisor-points-table">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left py-3 px-4 font-medium">Name</th>
                    <th className="text-center py-3 px-2 font-medium">Surveys</th>
                    <th className="text-center py-3 px-2 font-medium">Bookings</th>
                    <th className="text-center py-3 px-2 font-medium">Samples</th>
                    <th className="text-center py-3 px-2 font-medium">Reports</th>
                    <th className="text-center py-3 px-2 font-medium">Total</th>
                    <th className="text-center py-3 px-2 font-medium">Target</th>
                    <th className="text-right py-3 px-4 font-medium">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsSummary.map((p) => (
                    <tr key={p.user_id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 px-4 font-medium">{p.user_name}</td>
                      <td className="text-center py-3 px-2">{p.survey_points}</td>
                      <td className="text-center py-3 px-2">{p.booking_points}</td>
                      <td className="text-center py-3 px-2">{p.sample_points}</td>
                      <td className="text-center py-3 px-2">{p.report_points}</td>
                      <td className="text-center py-3 px-2 font-bold">{p.total_points}</td>
                      <td className="text-center py-3 px-2 text-muted-foreground">{p.target}</td>
                      <td className="text-right py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            p.achievement_percentage >= 100
                              ? "bg-emerald-100 text-emerald-700"
                              : p.achievement_percentage >= 50
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {p.achievement_percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default SupervisorDashboard;
