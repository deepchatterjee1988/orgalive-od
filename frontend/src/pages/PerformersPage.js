import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Award, Plus, Trash2, Loader2, Star, Crown, Trophy, Medal } from "lucide-react";

const PerformersPage = () => {
  const { getAuthHeader, API_URL, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [performers, setPerformers] = useState([]);
  const [autoDetected, setAutoDetected] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [newPerformer, setNewPerformer] = useState({ user_id: "", role: "", month: format(new Date(), "yyyy-MM"), rank: 1, badge: "" });

  useEffect(() => {
    document.title = "Orgalive Health - Top Performers";
    fetchData();
  }, []);

  useEffect(() => {
    if (isSuperAdmin() && selectedMonth) fetchAutoDetected();
  }, [selectedMonth]);

  const fetchData = async () => {
    try {
      const [performersRes, usersRes] = await Promise.all([
        axios.get(`${API_URL}/performers`, { headers: getAuthHeader() }),
        isSuperAdmin() ? axios.get(`${API_URL}/admin/users`, { headers: getAuthHeader() }) : Promise.resolve({ data: [] }),
      ]);
      setPerformers(performersRes.data);
      setUsers(usersRes.data);
    } catch (error) {
      toast.error("Failed to load performers");
    } finally {
      setLoading(false);
    }
  };

  const fetchAutoDetected = async () => {
    try {
      const response = await axios.get(`${API_URL}/performers/auto-detect?month=${selectedMonth}`, { headers: getAuthHeader() });
      setAutoDetected(response.data);
    } catch (error) {
      console.error("Auto-detect error:", error);
    }
  };

  const handleCreatePerformer = async (e) => {
    e.preventDefault();
    if (!newPerformer.user_id || !newPerformer.role || !newPerformer.month) {
      toast.error("Please fill required fields");
      return;
    }
    setCreating(true);
    try {
      await axios.post(`${API_URL}/performers`, newPerformer, { headers: getAuthHeader() });
      toast.success("Performer added successfully!");
      setShowCreateDialog(false);
      setNewPerformer({ user_id: "", role: "", month: format(new Date(), "yyyy-MM"), rank: 1, badge: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to add performer");
    } finally {
      setCreating(false);
    }
  };

  const handleDeletePerformer = async (performerId) => {
    try {
      await axios.delete(`${API_URL}/performers/${performerId}`, { headers: getAuthHeader() });
      toast.success("Performer removed!");
      fetchData();
    } catch (error) {
      toast.error("Failed to remove performer");
    }
  };

  const selectAutoDetected = (role, user) => {
    setNewPerformer({ user_id: user.user_id, role, month: selectedMonth, rank: 1, badge: "Top Performer" });
  };

  if (loading) {
    return <Layout title="Top Performers"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  const roleIcons = { hso: Star, pod: Crown, supervisor: Trophy };
  const roleColors = { hso: "from-emerald-400 to-emerald-600", pod: "from-blue-400 to-blue-600", supervisor: "from-purple-400 to-purple-600" };
  const performersByMonth = performers.reduce((acc, p) => { acc[p.month] = [...(acc[p.month] || []), p]; return acc; }, {});

  return (
    <Layout title="Top Performers">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="performers-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
          {isSuperAdmin() && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild><Button data-testid="add-performer-btn"><Plus className="w-4 h-4 mr-2" />Select Performer</Button></DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Select Performer of the Month</DialogTitle></DialogHeader>
                <form onSubmit={handleCreatePerformer} className="space-y-4 mt-4">
                  <div className="space-y-2"><Label>Month</Label><Input type="month" value={newPerformer.month} onChange={(e) => { setNewPerformer({ ...newPerformer, month: e.target.value }); setSelectedMonth(e.target.value); }} data-testid="performer-month" /></div>
                  {autoDetected && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <p className="text-sm font-medium text-amber-800 mb-2">Top Performers (Auto-detected by Points)</p>
                      <div className="space-y-2">
                        {["hso", "pod", "supervisor"].map((role) => autoDetected[role]?.[0] ? (
                          <Button key={role} type="button" variant="outline" size="sm" className="w-full justify-between" onClick={() => selectAutoDetected(role, autoDetected[role][0])}>
                            <span className="capitalize">{role}: {autoDetected[role][0].user_name}</span>
                            <span className="text-primary">{autoDetected[role][0].total_points} pts</span>
                          </Button>
                        ) : null)}
                      </div>
                    </div>
                  )}
                  <div className="space-y-2"><Label>Role *</Label><Select value={newPerformer.role} onValueChange={(value) => setNewPerformer({ ...newPerformer, role: value, user_id: "" })}><SelectTrigger data-testid="performer-role"><SelectValue placeholder="Select role" /></SelectTrigger><SelectContent><SelectItem value="hso">HSO</SelectItem><SelectItem value="pod">POD Leader</SelectItem><SelectItem value="supervisor">Supervisor</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label>Select User *</Label><Select value={newPerformer.user_id} onValueChange={(value) => setNewPerformer({ ...newPerformer, user_id: value })}><SelectTrigger data-testid="performer-user"><SelectValue placeholder="Select user" /></SelectTrigger><SelectContent>{users.filter((u) => u.role === newPerformer.role && u.is_active).map((u) => (<SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>))}</SelectContent></Select></div>
                  <div className="space-y-2"><Label>Rank</Label><Input type="number" min="1" max="10" value={newPerformer.rank} onChange={(e) => setNewPerformer({ ...newPerformer, rank: parseInt(e.target.value) })} data-testid="performer-rank" /></div>
                  <div className="space-y-2"><Label>Badge (Optional)</Label><Input value={newPerformer.badge} onChange={(e) => setNewPerformer({ ...newPerformer, badge: e.target.value })} placeholder="e.g., Star Performer" data-testid="performer-badge" /></div>
                  <Button type="submit" className="w-full" disabled={creating} data-testid="submit-performer">{creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Adding...</> : "Add Performer"}</Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card className="card-shadow bg-gradient-to-r from-amber-100 to-amber-50 border-amber-200">
          <CardContent className="py-6"><div className="flex items-center gap-4"><div className="p-4 rounded-2xl bg-amber-500"><Award className="w-8 h-8 text-white" /></div><div><h2 className="text-xl font-bold">Top Performers</h2><p className="text-muted-foreground">Celebrating our top achievers</p></div></div></CardContent>
        </Card>

        {Object.keys(performersByMonth).length === 0 ? (
          <Card className="card-shadow"><CardContent className="flex flex-col items-center justify-center py-16"><Award className="w-16 h-16 text-muted-foreground/30 mb-4" /><p className="text-lg font-medium text-muted-foreground">No performers selected yet</p></CardContent></Card>
        ) : (
          Object.entries(performersByMonth).sort((a, b) => b[0].localeCompare(a[0])).map(([month, monthPerformers]) => (
            <Card key={month} className="card-shadow animate-fade-in">
              <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Medal className="w-5 h-5 text-amber-500" />{format(new Date(month + "-01"), "MMMM yyyy")}</CardTitle></CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {monthPerformers.sort((a, b) => a.rank - b.rank).map((performer) => {
                    const RoleIcon = roleIcons[performer.role] || Award;
                    const gradientClass = roleColors[performer.role] || "from-gray-400 to-gray-600";
                    return (
                      <div key={performer.id} className="relative p-6 rounded-2xl bg-gradient-to-br from-white to-amber-50 border-2 border-amber-200 text-center" data-testid={`performer-card-${performer.id}`}>
                        {isSuperAdmin() && <Button variant="ghost" size="sm" onClick={() => handleDeletePerformer(performer.id)} className="absolute top-2 right-2 text-destructive hover:text-destructive" data-testid={`delete-performer-${performer.id}`}><Trash2 className="w-4 h-4" /></Button>}
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-amber-500 text-white text-xs font-bold rounded-full">#{performer.rank}</div>
                        <div className={`w-20 h-20 mx-auto rounded-full bg-gradient-to-br ${gradientClass} flex items-center justify-center mb-4 shadow-lg mt-2`}><RoleIcon className="w-10 h-10 text-white" /></div>
                        <h3 className="font-bold text-xl">{performer.user_name}</h3>
                        <p className="text-sm text-muted-foreground uppercase font-medium mt-1">{performer.role === "hso" ? "HSO" : performer.role === "pod" ? "POD Leader" : "Supervisor"}</p>
                        <div className="mt-4 py-2 px-4 bg-amber-100 rounded-lg inline-block"><p className="text-2xl font-bold text-amber-700">{performer.total_points}</p><p className="text-xs text-amber-600">Points</p></div>
                        <div className="mt-4"><span className="inline-flex items-center gap-1 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-sm font-medium rounded-full shadow"><Star className="w-4 h-4" />{performer.badge || "Star Performer"}</span></div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </Layout>
  );
};

export default PerformersPage;
