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
  Bell,
  Video,
  Award,
} from "lucide-react";

const HSODashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [offers, setOffers] = useState([]);
  const [performers, setPerformers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, offersRes, performersRes] = await Promise.all([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/performers/latest`, { headers: getAuthHeader() }),
      ]);
      setStats(statsRes.data);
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

        {/* Offers Section */}
        {offers.length > 0 && (
          <Card className="card-shadow animate-fade-in border-l-4 border-l-accent">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="w-5 h-5 text-accent" />
                Announcements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {offers.slice(0, 2).map((offer) => (
                <div
                  key={offer.id}
                  className="p-4 rounded-lg bg-accent/5 border border-accent/20"
                >
                  <h4 className="font-semibold text-accent">{offer.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {offer.description}
                  </p>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/offers")}
                className="w-full text-accent"
              >
                View All
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Performer of the Month */}
        {performers.length > 0 && (
          <Card className="card-shadow animate-fade-in">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                Performer of the Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex overflow-x-auto gap-4 pb-2">
                {performers.slice(0, 3).map((p) => (
                  <div
                    key={p.id}
                    className="flex-shrink-0 p-4 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 text-center min-w-[140px]"
                  >
                    <Award className="w-8 h-8 mx-auto text-amber-500" />
                    <p className="font-bold mt-2">{p.user_name}</p>
                    <p className="text-xs text-amber-700 uppercase">{p.role}</p>
                  </div>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/performers")}
                className="w-full mt-2"
              >
                View All Performers
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-4">
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/training")}
            data-testid="hso-training"
          >
            <Video className="w-5 h-5" />
            <span className="text-sm">Training Videos</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex-col gap-2 rounded-xl"
            onClick={() => navigate("/offers")}
            data-testid="hso-offers"
          >
            <Bell className="w-5 h-5" />
            <span className="text-sm">Announcements</span>
          </Button>
        </div>
      </div>
    </Layout>
  );
};

export default HSODashboard;
