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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Target, Plus, Minus, History, Loader2, Users } from "lucide-react";

const roleLabels = { hso: "HSO", pod: "POD Leader" };

const PointManagement = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const currentMonth = format(new Date(), "yyyy-MM");
  
  const [assignForm, setAssignForm] = useState({ user_id: "", points: "", month: currentMonth, remark: "" });
  const [adjustForm, setAdjustForm] = useState({ user_id: "", points: "", month: currentMonth, remark: "", isDecrease: false });

  useEffect(() => {
    document.title = "Orgalive Health - Point Management";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [usersRes, historyRes] = await Promise.all([
        axios.get(`${API_URL}/admin/points/users`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/points/history`, { headers: getAuthHeader() }),
      ]);
      setUsers(usersRes.data || []);
      setHistory(historyRes.data || []);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignForm.user_id || !assignForm.points || !assignForm.month) {
      toast.error("Please fill user, points, and month");
      return;
    }
    setSubmitting(true);
    try {
      await axios.post(`${API_URL}/admin/points/assign`, {
        user_id: assignForm.user_id,
        points: parseFloat(assignForm.points),
        month: assignForm.month,
        remark: assignForm.remark || null,
      }, { headers: getAuthHeader() });
      toast.success("Points assigned successfully!");
      setAssignForm({ user_id: "", points: "", month: currentMonth, remark: "" });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to assign points");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustForm.user_id || !adjustForm.points || !adjustForm.month) {
      toast.error("Please fill user, points, and month");
      return;
    }
    setSubmitting(true);
    try {
      const points = adjustForm.isDecrease ? -Math.abs(parseFloat(adjustForm.points)) : Math.abs(parseFloat(adjustForm.points));
      await axios.post(`${API_URL}/admin/points/adjust`, {
        user_id: adjustForm.user_id,
        points: points,
        month: adjustForm.month,
        remark: adjustForm.remark || null,
      }, { headers: getAuthHeader() });
      toast.success(`Points ${adjustForm.isDecrease ? "decreased" : "increased"} successfully!`);
      setAdjustForm({ user_id: "", points: "", month: currentMonth, remark: "", isDecrease: false });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to adjust points");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Layout title="Point Management"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="Point Management">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
        </div>

        <div className="animate-fade-in">
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Target className="w-6 h-6 text-primary" />Point Management
          </h2>
          <p className="text-muted-foreground mt-1">Manually assign or adjust points for HSO and POD users</p>
        </div>

        <Tabs defaultValue="assign" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="assign"><Plus className="w-4 h-4 mr-1" />Assign</TabsTrigger>
            <TabsTrigger value="adjust"><Minus className="w-4 h-4 mr-1" />Adjust</TabsTrigger>
            <TabsTrigger value="history"><History className="w-4 h-4 mr-1" />History</TabsTrigger>
          </TabsList>

          {/* Assign Points Tab */}
          <TabsContent value="assign">
            <Card className="card-shadow max-w-lg">
              <CardHeader><CardTitle className="text-lg">Manual Point Assignment</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleAssign} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Select User *</Label>
                    <Select value={assignForm.user_id} onValueChange={(value) => setAssignForm({ ...assignForm, user_id: value })}>
                      <SelectTrigger><SelectValue placeholder="Select HSO or POD" /></SelectTrigger>
                      <SelectContent>
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            <span className="flex items-center gap-2">
                              {u.name} <Badge variant="outline" className="text-xs">{roleLabels[u.role]}</Badge>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Points *</Label>
                    <Input type="number" step="0.01" min="0.01" value={assignForm.points} onChange={(e) => setAssignForm({ ...assignForm, points: e.target.value })} placeholder="Enter points (e.g., 1.5)" />
                  </div>
                  <div className="space-y-2">
                    <Label>Month *</Label>
                    <Input type="month" value={assignForm.month} onChange={(e) => setAssignForm({ ...assignForm, month: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Remark (Optional)</Label>
                    <Input value={assignForm.remark} onChange={(e) => setAssignForm({ ...assignForm, remark: e.target.value })} placeholder="Add a remark" />
                  </div>
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                    Assign Points
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Adjust Points Tab */}
          <TabsContent value="adjust">
            <Card className="card-shadow max-w-lg">
              <CardHeader><CardTitle className="text-lg">Point Transfer / Adjustment</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleAdjust} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Select User *</Label>
                    <Select value={adjustForm.user_id} onValueChange={(value) => setAdjustForm({ ...adjustForm, user_id: value })}>
                      <SelectTrigger><SelectValue placeholder="Select HSO or POD" /></SelectTrigger>
                      <SelectContent>
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            <span className="flex items-center gap-2">
                              {u.name} <Badge variant="outline" className="text-xs">{roleLabels[u.role]}</Badge>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Adjustment Type</Label>
                    <div className="flex gap-2">
                      <Button type="button" variant={!adjustForm.isDecrease ? "default" : "outline"} className="flex-1" onClick={() => setAdjustForm({ ...adjustForm, isDecrease: false })}>
                        <Plus className="w-4 h-4 mr-1" />Increase
                      </Button>
                      <Button type="button" variant={adjustForm.isDecrease ? "destructive" : "outline"} className="flex-1" onClick={() => setAdjustForm({ ...adjustForm, isDecrease: true })}>
                        <Minus className="w-4 h-4 mr-1" />Decrease
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Points *</Label>
                    <Input type="number" step="0.01" min="0.01" value={adjustForm.points} onChange={(e) => setAdjustForm({ ...adjustForm, points: e.target.value })} placeholder="Enter points (e.g., 0.5)" />
                  </div>
                  <div className="space-y-2">
                    <Label>Month *</Label>
                    <Input type="month" value={adjustForm.month} onChange={(e) => setAdjustForm({ ...adjustForm, month: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Remark (Optional)</Label>
                    <Input value={adjustForm.remark} onChange={(e) => setAdjustForm({ ...adjustForm, remark: e.target.value })} placeholder="Reason for adjustment" />
                  </div>
                  <Button type="submit" className="w-full" variant={adjustForm.isDecrease ? "destructive" : "default"} disabled={submitting}>
                    {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    {adjustForm.isDecrease ? "Decrease Points" : "Increase Points"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <Card className="card-shadow">
              <CardHeader><CardTitle className="text-lg">Point History (Audit Log)</CardTitle></CardHeader>
              <CardContent>
                {history.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left py-3 px-4 font-medium">User</th>
                          <th className="text-center py-3 px-4 font-medium">Action</th>
                          <th className="text-center py-3 px-4 font-medium">Points</th>
                          <th className="text-center py-3 px-4 font-medium">Month</th>
                          <th className="text-left py-3 px-4 font-medium">Remark</th>
                          <th className="text-left py-3 px-4 font-medium">By</th>
                          <th className="text-left py-3 px-4 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((h) => (
                          <tr key={h.id} className="border-b last:border-0 hover:bg-muted/30">
                            <td className="py-3 px-4 font-medium">{h.user_name}</td>
                            <td className="text-center py-3 px-4">
                              <Badge className={h.action_type === "assign" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                                {h.action_type === "assign" ? "Assign" : "Adjust"}
                              </Badge>
                            </td>
                            <td className="text-center py-3 px-4">
                              <span className={h.points >= 0 ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                                {h.points >= 0 ? `+${h.points.toFixed(2)}` : h.points.toFixed(2)}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4">{h.month}</td>
                            <td className="py-3 px-4 text-muted-foreground">{h.remark || "-"}</td>
                            <td className="py-3 px-4">{h.created_by_name}</td>
                            <td className="py-3 px-4 text-muted-foreground">{format(new Date(h.created_at), "MMM dd, HH:mm")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <History className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No point history yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default PointManagement;
