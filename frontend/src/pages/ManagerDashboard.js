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
  UserPlus,
  FileText,
  Download,
  Bell,
  Video,
  Award,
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
  Legend,
} from "recharts";

const COLORS = ["hsl(166, 91%, 20%)", "hsl(24, 95%, 53%)", "hsl(166, 76%, 50%)", "hsl(215, 16%, 47%)"];

const ManagerDashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [pointsSummary, setPointsSummary] = useState([]);
  const [performers, setPerformers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, pointsRes, performersRes] = await Promise.all([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/points/summary`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/performers/latest`, { headers: getAuthHeader() }),
      ]);
      setStats(statsRes.data);
      setPointsSummary(pointsRes.data);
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
      <Layout title="Manager Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  const roleDistribution = [
    { name: "Supervisors", value: stats?.team?.supervisors || 0 },
    { name: "PODs", value: stats?.team?.pods || 0 },
    { name: "HSOs", value: stats?.team?.hsos || 0 },
  ];

  const statusData = [
    { name: "Booked", value: stats?.booking_status?.booked || 0 },
    { name: "Sample Collected", value: stats?.booking_status?.sample_collected || 0 },
    { name: "Report Ready", value: stats?.booking_status?.report_ready || 0 },
  ];

  const totalTeamPoints = pointsSummary.reduce((acc, p) => acc + p.total_points, 0);

  return (
    <Layout title="Manager Dashboard">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Admin Dashboard</h2>
            <p className="text-muted-foreground mt-1">Organization-wide performance metrics</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => navigate("/manager/users")} data-testid="manager-users-btn">
              <UserPlus className="w-4 h-4 mr-2" />
              Manage Users
            </Button>
            <Button variant="outline" onClick={() => navigate("/manager/reports")} data-testid="manager-reports-btn">
              <Download className="w-4 h-4 mr-2" />
              Export Reports
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Supervisors"
            value={stats?.team?.supervisors || 0}
            icon={Users}
            color="primary"
            delay={100}
          />
          <StatCard
            title="POD Leaders"
            value={stats?.team?.pods || 0}
            icon={Users}
            color="accent"
            delay={200}
          />
          <StatCard
            title="HSOs"
            value={stats?.team?.hsos || 0}
            icon={Users}
            color="success"
            delay={300}
          />
          <StatCard
            title="Total Points"
            value={totalTeamPoints}
            icon={TrendingUp}
            color="warning"
            delay={400}
          />
        </div>

        {/* Quick Admin Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/offers")}
            data-testid="manage-offers-btn"
          >
            <Bell className="w-5 h-5" />
            <span className="text-sm">Manage Offers</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/training")}
            data-testid="manage-training-btn"
          >
            <Video className="w-5 h-5" />
            <span className="text-sm">Training Videos</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/performers")}
            data-testid="manage-performers-btn"
          >
            <Award className="w-5 h-5" />
            <span className="text-sm">Performers</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/manager/reports")}
            data-testid="export-reports-btn"
          >
            <FileText className="w-5 h-5" />
            <span className="text-sm">Reports</span>
          </Button>
        </div>

        {/* Activity Summary */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader>
              <CardTitle className="text-lg">Today's Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/10">
                  <div className="flex items-center gap-2 text-primary mb-2">
                    <ClipboardList className="w-5 h-5" />
                    <span className="font-medium">Surveys</span>
                  </div>
                  <p className="text-3xl font-bold">{stats?.today?.surveys || 0}</p>
                </div>
                <div className="p-4 rounded-xl bg-accent/5 border border-accent/10">
                  <div className="flex items-center gap-2 text-accent mb-2">
                    <Calendar className="w-5 h-5" />
                    <span className="font-medium">Bookings</span>
                  </div>
                  <p className="text-3xl font-bold">{stats?.today?.bookings || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader>
              <CardTitle className="text-lg">Monthly Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-secondary">
                  <p className="text-sm text-muted-foreground mb-1">Total Surveys</p>
                  <p className="text-3xl font-bold">{stats?.monthly?.surveys || 0}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary">
                  <p className="text-sm text-muted-foreground mb-1">Total Bookings</p>
                  <p className="text-3xl font-bold">{stats?.monthly?.bookings || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Performers of the Month Preview */}
        {performers.length > 0 && (
          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                Current Performers of the Month
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate("/performers")}>
                Manage
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {performers.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 text-center"
                  >
                    <Award className="w-8 h-8 mx-auto text-amber-500 mb-2" />
                    <p className="font-bold">{p.user_name}</p>
                    <p className="text-xs text-amber-700 uppercase">{p.role}</p>
                    <p className="text-sm text-muted-foreground mt-1">{p.total_points} points</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Charts Row */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Team Distribution */}
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader>
              <CardTitle className="text-lg">Team Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roleDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={90}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {roleDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Booking Status */}
          <Card className="card-shadow animate-fade-in stagger-3">
            <CardHeader>
              <CardTitle className="text-lg">Booking Status Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip
                      contentStyle={{
                        background: "white",
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px",
                      }}
                    />
                    <Bar dataKey="value" fill="hsl(166, 91%, 20%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top Performers */}
        <Card className="card-shadow animate-fade-in stagger-4">
          <CardHeader>
            <CardTitle className="text-lg">Top Performers This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="manager-points-table">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left py-3 px-4 font-medium">Rank</th>
                    <th className="text-left py-3 px-4 font-medium">Name</th>
                    <th className="text-center py-3 px-2 font-medium">Surveys</th>
                    <th className="text-center py-3 px-2 font-medium">Bookings</th>
                    <th className="text-center py-3 px-2 font-medium">Samples</th>
                    <th className="text-center py-3 px-2 font-medium">Reports</th>
                    <th className="text-right py-3 px-4 font-medium">Total Points</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsSummary.slice(0, 10).map((p, index) => (
                    <tr key={p.user_id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 px-4">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            index < 3
                              ? "bg-primary text-white"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {index + 1}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium">{p.user_name}</td>
                      <td className="text-center py-3 px-2">{p.survey_points}</td>
                      <td className="text-center py-3 px-2">{p.booking_points}</td>
                      <td className="text-center py-3 px-2">{p.sample_points}</td>
                      <td className="text-center py-3 px-2">{p.report_points}</td>
                      <td className="text-right py-3 px-4">
                        <span className="font-bold text-primary">{p.total_points}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pointsSummary.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No performance data available yet
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default ManagerDashboard;
