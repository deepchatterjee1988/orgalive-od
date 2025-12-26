import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, CalendarCheck, AlertTriangle, Clock, User, Phone, MapPin } from "lucide-react";

const FollowUps = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [followUps, setFollowUps] = useState({ today: [], upcoming: [], overdue: [], total_count: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Orgalive Health - Follow-ups";
    fetchFollowUps();
  }, []);

  const fetchFollowUps = async () => {
    try {
      const response = await axios.get(`${API_URL}/follow-ups`, { headers: getAuthHeader() });
      setFollowUps(response.data);
    } catch (error) {
      toast.error("Failed to load follow-ups");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Layout title="Follow-ups"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const FollowUpCard = ({ item, type }) => (
    <Card className={`card-shadow animate-fade-in ${type === "overdue" ? "border-l-4 border-l-red-500" : type === "today" ? "border-l-4 border-l-amber-500" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2"><User className="w-4 h-4 text-primary" /><span className="font-semibold">{item.name}</span><span className="text-sm text-muted-foreground">({item.age} yrs)</span></div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Phone className="w-4 h-4" /><span>{item.phone}</span></div>
            {item.camp_area && <div className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="w-4 h-4" /><span>{item.camp_area}</span></div>}
          </div>
          <div className="text-right">
            <Badge className={type === "overdue" ? "bg-red-100 text-red-800" : type === "today" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}>
              {type === "overdue" ? "Overdue" : type === "today" ? "Today" : "Upcoming"}
            </Badge>
            <p className="text-sm text-muted-foreground mt-2">{item.follow_up_date ? format(new Date(item.follow_up_date), "MMM d, yyyy") : "N/A"}</p>
          </div>
        </div>
        {item.notes && <p className="text-sm text-muted-foreground mt-3 pt-3 border-t">{item.notes}</p>}
      </CardContent>
    </Card>
  );

  return (
    <Layout title="Follow-ups">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="followups-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
        </div>

        <Card className="card-shadow bg-gradient-to-r from-amber-100 to-amber-50 border-amber-200">
          <CardContent className="py-6">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-amber-500"><CalendarCheck className="w-8 h-8 text-white" /></div>
              <div><h2 className="text-xl font-bold">Follow-up Dashboard</h2><p className="text-muted-foreground">Total {followUps.total_count} follow-ups pending</p></div>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="card-shadow"><CardContent className="p-4 text-center"><AlertTriangle className="w-8 h-8 mx-auto text-red-500 mb-2" /><p className="text-2xl font-bold text-red-600">{followUps.overdue.length}</p><p className="text-sm text-muted-foreground">Overdue</p></CardContent></Card>
          <Card className="card-shadow"><CardContent className="p-4 text-center"><Clock className="w-8 h-8 mx-auto text-amber-500 mb-2" /><p className="text-2xl font-bold text-amber-600">{followUps.today.length}</p><p className="text-sm text-muted-foreground">Today</p></CardContent></Card>
          <Card className="card-shadow"><CardContent className="p-4 text-center"><CalendarCheck className="w-8 h-8 mx-auto text-blue-500 mb-2" /><p className="text-2xl font-bold text-blue-600">{followUps.upcoming.length}</p><p className="text-sm text-muted-foreground">Upcoming (7 days)</p></CardContent></Card>
        </div>

        {/* Overdue */}
        {followUps.overdue.length > 0 && (
          <div><h3 className="text-lg font-semibold text-red-600 mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5" />Overdue Follow-ups</h3><div className="space-y-4">{followUps.overdue.map((item, i) => <FollowUpCard key={i} item={item} type="overdue" />)}</div></div>
        )}

        {/* Today */}
        {followUps.today.length > 0 && (
          <div><h3 className="text-lg font-semibold text-amber-600 mb-4 flex items-center gap-2"><Clock className="w-5 h-5" />Today's Follow-ups</h3><div className="space-y-4">{followUps.today.map((item, i) => <FollowUpCard key={i} item={item} type="today" />)}</div></div>
        )}

        {/* Upcoming */}
        {followUps.upcoming.length > 0 && (
          <div><h3 className="text-lg font-semibold text-blue-600 mb-4 flex items-center gap-2"><CalendarCheck className="w-5 h-5" />Upcoming (Next 7 Days)</h3><div className="space-y-4">{followUps.upcoming.map((item, i) => <FollowUpCard key={i} item={item} type="upcoming" />)}</div></div>
        )}

        {followUps.total_count === 0 && <Card className="card-shadow"><CardContent className="flex flex-col items-center justify-center py-16"><CalendarCheck className="w-16 h-16 text-muted-foreground/30 mb-4" /><p className="text-lg font-medium text-muted-foreground">No follow-ups pending</p></CardContent></Card>}
      </div>
    </Layout>
  );
};

export default FollowUps;
