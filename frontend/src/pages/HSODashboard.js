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
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck,
} from "lucide-react";

const HSODashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API_URL}/dashboard/stats`, {
        headers: getAuthHeader(),
      });
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome Section */}
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Good Morning!</h2>
          <p className="text-muted-foreground mt-1">Here's your activity overview for today</p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4 animate-fade-in stagger-1">
          <Button
            size="lg"
            className="h-auto py-6 flex-col gap-2 rounded-2xl"
            onClick={() => navigate("/hso/survey")}
            data-testid="quick-action-survey"
          >
            <ClipboardList className="w-8 h-8" />
            <span className="font-semibold">New Survey</span>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-auto py-6 flex-col gap-2 rounded-2xl border-2 border-primary/20"
            onClick={() => navigate("/hso/booking")}
            data-testid="quick-action-booking"
          >
            <Calendar className="w-8 h-8 text-primary" />
            <span className="font-semibold text-primary">New Booking</span>
          </Button>
        </div>

        {/* Today's Stats */}
        <div>
          <h3 className="text-lg font-semibold mb-4">Today's Activity</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <StatCard
              title="Surveys"
              value={stats?.today?.surveys || 0}
              icon={ClipboardList}
              color="primary"
              delay={100}
            />
            <StatCard
              title="Bookings"
              value={stats?.today?.bookings || 0}
              icon={Calendar}
              color="accent"
              delay={200}
            />
            <StatCard
              title="Total Activities"
              value={stats?.today?.total_activities || 0}
              icon={TrendingUp}
              color="success"
              delay={300}
            />
          </div>
        </div>

        {/* Monthly Summary */}
        <Card className="card-shadow animate-fade-in stagger-3">
          <CardHeader>
            <CardTitle className="text-lg">Monthly Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-secondary/50">
                <p className="text-sm text-muted-foreground">Total Surveys</p>
                <p className="text-2xl font-bold mt-1">{stats?.monthly?.surveys || 0}</p>
              </div>
              <div className="p-4 rounded-xl bg-secondary/50">
                <p className="text-sm text-muted-foreground">Total Bookings</p>
                <p className="text-2xl font-bold mt-1">{stats?.monthly?.bookings || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Booking Status */}
        <Card className="card-shadow animate-fade-in stagger-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Booking Status</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/hso/my-bookings")}
              className="text-primary"
              data-testid="view-all-bookings"
            >
              View All <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-amber-600" />
                  <span className="font-medium">Booked</span>
                </div>
                <span className="text-lg font-bold text-amber-600">
                  {stats?.booking_status?.booked || 0}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  <span className="font-medium">Sample Collected</span>
                </div>
                <span className="text-lg font-bold text-blue-600">
                  {stats?.booking_status?.sample_collected || 0}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50">
                <div className="flex items-center gap-3">
                  <FileCheck className="w-5 h-5 text-emerald-600" />
                  <span className="font-medium">Report Ready</span>
                </div>
                <span className="text-lg font-bold text-emerald-600">
                  {stats?.booking_status?.report_ready || 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default HSODashboard;
