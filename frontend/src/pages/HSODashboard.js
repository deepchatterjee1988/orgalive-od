import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ClipboardList, Award, Video, Bell } from "lucide-react";

const HSODashboard = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [myPoints, setMyPoints] = useState(0);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - HSO Dashboard";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/my-points`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/offers`, { headers: getAuthHeader() }),
      ]);
      setMyPoints(results[0].status === 'fulfilled' ? results[0].value.data.points : 0);
      setOffers(results[1].status === 'fulfilled' ? results[1].value.data : []);
    } catch (error) {
      console.error("Error:", error);
      setMyPoints(0);
      setOffers([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Dashboard"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="Dashboard">
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Good Morning!</h2>
          <p className="text-muted-foreground mt-1">Here's your activity overview</p>
        </div>

        {/* Quick Action */}
        <div className="grid grid-cols-1 gap-4 animate-fade-in stagger-1">
          <Button size="lg" className="h-auto py-6 flex-col gap-2 rounded-2xl" onClick={() => navigate("/hso/survey")} data-testid="quick-action-survey">
            <ClipboardList className="w-8 h-8" /><span className="font-semibold">New Survey</span>
          </Button>
        </div>

        {/* Your Point - Single Value */}
        <Card className="card-shadow animate-fade-in stagger-2 border-2 border-primary/30">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-lg text-muted-foreground mb-2">Your Point</p>
              <p className="text-6xl font-bold text-primary">{myPoints.toFixed(2)}</p>
            </div>
          </CardContent>
        </Card>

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
