import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { ClipboardList, Calendar, TrendingUp, ArrowRight, CheckCircle2, Clock, FileCheck, Bell, Video, Award, CalendarCheck, Target } from "lucide-react";

const HSODashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [myPoints, setMyPoints] = useState(null);
  const [offers, setOffers] = useState([]);
  const [performers, setPerformers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - HSO Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/dashboard/stats`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/my-points`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/performers`, { headers: getAuthHeader() }),
      ]);
      
      // Safe extraction with defaults
      setStats(results[0].status === 'fulfilled' ? results[0].value.data : { today: { surveys: 0 }, follow_ups_today: 0 });
      setMyPoints(results[1].status === 'fulfilled' ? results[1].value.data : { today_points: 0, monthly_points: 0, target: 20 });
      setOffers(results[2].status === 'fulfilled' ? results[2].value.data : []);
      setPerformers(results[3].status === 'fulfilled' ? (results[3].value.data || []).slice(0, 3) : []);
    } catch (error) {
      console.error("Error:", error);
      // Set safe defaults on error
      setStats({ today: { surveys: 0 }, follow_ups_today: 0 });
      setMyPoints({ today_points: 0, monthly_points: 0, target: 20 });
      setOffers([]);
      setPerformers([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const progressPercent = myPoints?.target ? Math.min((myPoints.monthly_points / myPoints.target) * 100, 100) : 0;

  return (
    <Layout title="Dashboard">
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Good Morning!</h2>
          <p className="text-muted-foreground mt-1">Here's your activity overview for today</p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 gap-4 animate-fade-in stagger-1">
          <Button size="lg" className="h-auto py-6 flex-col gap-2 rounded-2xl" onClick={() => navigate("/hso/survey")} data-testid="quick-action-survey">
            <ClipboardList className="w-8 h-8" /><span className="font-semibold">New Survey</span>
          </Button>
        </div>

        {/* My Points Summary (Aggregated Only) */}
        <Card className="card-shadow animate-fade-in stagger-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Target className="w-5 h-5 text-primary" />My Points Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="p-4 rounded-xl bg-accent/10 border border-accent/20 text-center">
                <p className="text-sm text-muted-foreground">Today</p>
                <p className="text-3xl font-bold text-accent">{(myPoints?.today_points || 0).toFixed(2)}</p>
              </div>
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-center">
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-3xl font-bold text-primary">{(myPoints?.monthly_points || 0).toFixed(2)}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Monthly Target: {myPoints?.target || 20}</span>
                <span className="font-semibold">{progressPercent.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-secondary rounded-full h-3">
                <div className="bg-primary h-3 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Today's Stats */}
        <div className="grid grid-cols-2 gap-4">
          <StatCard title="Surveys" value={stats?.today?.surveys || 0} icon={ClipboardList} color="primary" delay={100} />
          <StatCard title="Follow-ups" value={stats?.follow_ups_today || 0} icon={CalendarCheck} color="warning" delay={200} />
        </div>

        {/* Offers */}
        {offers.length > 0 && (
          <Card className="card-shadow animate-fade-in border-l-4 border-l-accent">
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Bell className="w-5 h-5 text-accent" />Announcements</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {offers.slice(0, 2).map((offer) => (
                <div key={offer.id} className="p-4 rounded-lg bg-accent/5 border border-accent/20">
                  <h4 className="font-semibold text-accent">{offer.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{offer.description}</p>
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => navigate("/offers")} className="w-full text-accent">View All</Button>
            </CardContent>
          </Card>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-4">
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/training")} data-testid="hso-training"><Video className="w-5 h-5" /><span className="text-sm">Training Videos</span></Button>
          <Button variant="outline" className="h-auto py-4 flex-col gap-2 rounded-xl" onClick={() => navigate("/performers")} data-testid="hso-performers"><Award className="w-5 h-5" /><span className="text-sm">Top Performers</span></Button>
        </div>
      </div>
    </Layout>
  );
};

export default HSODashboard;
