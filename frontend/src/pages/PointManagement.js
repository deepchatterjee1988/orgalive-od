import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Target, Plus, Minus, History, Loader2, Users, Calendar, Download, PlayCircle, AlertTriangle } from "lucide-react";

const roleLabels = { hso: "Health Service Officer", pod: "POD Leader", supervisor: "Supervisor" };

const PointManagement = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [hsoList, setHsoList] = useState([]);
  const [history, setHistory] = useState([]);
  const [targets, setTargets] = useState({ hso: [], pod: [], supervisor: [] });
  const [seasons, setSeasons] = useState([]);
  const [activeSeason, setActiveSeason] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSeasonDialog, setShowSeasonDialog] = useState(false);
  
  const currentMonth = format(new Date(), "yyyy-MM");
  const today = format(new Date(), "yyyy-MM-dd");
  
  const [assignForm, setAssignForm] = useState({ user_id: "", points: "", month: currentMonth, remark: "" });
  const [adjustForm, setAdjustForm] = useState({ user_id: "", points: "", month: currentMonth, remark: "", isDecrease: false });
  const [targetForm, setTargetForm] = useState({ user_id: "", target_points: "", month: currentMonth });
  const [newSeasonDate, setNewSeasonDate] = useState(today);
  const [newSeasonName, setNewSeasonName] = useState("");
  const [selectedSeasonId, setSelectedSeasonId] = useState("");
  const [reportRole, setReportRole] = useState("all");

  useEffect(() => {
    document.title = "Orgalive Health - Point Management";
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [usersRes, historyRes, hsoRes, targetsRes, seasonsRes, activeSeasonRes] = await Promise.all([
        axios.get(`${API_URL}/admin/points/users`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/points/history`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/targets/hso-list`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/targets?month=${currentMonth}`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/admin/seasons`, { headers: getAuthHeader() }),
        axios.get(`${API_URL}/system/active-season`, { headers: getAuthHeader() }),
      ]);
      setUsers(usersRes.data || []);
      setHistory(historyRes.data || []);
      setHsoList(hsoRes.data || []);
      setTargets(targetsRes.data || { hso: [], pod: [], supervisor: [] });
      setSeasons(seasonsRes.data || []);
      setActiveSeason(activeSeasonRes.data || null);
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

  const handleSetTarget = async (e) => {
    e.preventDefault();
    if (!targetForm.user_id || !targetForm.target_points || !targetForm.month) {
      toast.error("Please fill all target fields");
      return;
    }
    setSubmitting(true);
    try {
      await axios.post(`${API_URL}/admin/targets/set`, {
        user_id: targetForm.user_id,
        month: targetForm.month,
        target_points: parseFloat(targetForm.target_points),
      }, { headers: getAuthHeader() });
      toast.success("Target set successfully!");
      setTargetForm({ user_id: "", target_points: "", month: currentMonth });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to set target");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartNewSeason = async () => {
    if (!newSeasonDate) {
      toast.error("Please select a start date");
      return;
    }
    setSubmitting(true);
    try {
      await axios.post(`${API_URL}/admin/season/start`, { 
        start_date: newSeasonDate,
        name: newSeasonName || null
      }, { headers: getAuthHeader() });
      toast.success("New season started successfully!");
      setShowSeasonDialog(false);
      setNewSeasonDate(today);
      setNewSeasonName("");
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to start new season");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReport = (seasonId) => {
    window.open(`${API_URL}/admin/season/download/${seasonId}`, "_blank");
    toast.success("Report download started");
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
            <Target className="w-6 h-6 text-primary" />Point & Target Management
          </h2>
          <p className="text-muted-foreground mt-1">Manage points, targets, and monthly reports</p>
        </div>

        <Tabs defaultValue="assign" className="space-y-6">
          <TabsList className="grid w-full max-w-2xl grid-cols-5">
            <TabsTrigger value="assign"><Plus className="w-4 h-4 mr-1" />Assign</TabsTrigger>
            <TabsTrigger value="targets"><Target className="w-4 h-4 mr-1" />Targets</TabsTrigger>
            <TabsTrigger value="adjust"><Minus className="w-4 h-4 mr-1" />Adjust</TabsTrigger>
            <TabsTrigger value="history"><History className="w-4 h-4 mr-1" />History</TabsTrigger>
            <TabsTrigger value="season"><PlayCircle className="w-4 h-4 mr-1" />Season</TabsTrigger>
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
                          <SelectItem key={u.id} value={u.id}>{u.name} <Badge variant="outline" className="ml-2 text-xs">{roleLabels[u.role] || u.role}</Badge></SelectItem>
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
                    {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}Assign Points
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Monthly Targets Tab */}
          <TabsContent value="targets">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="card-shadow">
                <CardHeader>
                  <CardTitle className="text-lg">Set HSO Target</CardTitle>
                  <CardDescription>Only HSO targets are set manually. POD/Supervisor targets auto-calculate.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSetTarget} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Select HSO *</Label>
                      <Select value={targetForm.user_id} onValueChange={(value) => setTargetForm({ ...targetForm, user_id: value })}>
                        <SelectTrigger><SelectValue placeholder="Select Health Service Officer" /></SelectTrigger>
                        <SelectContent>
                          {hsoList.map((u) => (<SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Target Points *</Label>
                      <Input type="number" step="0.01" min="0" value={targetForm.target_points} onChange={(e) => setTargetForm({ ...targetForm, target_points: e.target.value })} placeholder="e.g., 20.5" />
                    </div>
                    <div className="space-y-2">
                      <Label>Month *</Label>
                      <Input type="month" value={targetForm.month} onChange={(e) => setTargetForm({ ...targetForm, month: e.target.value })} />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Target className="w-4 h-4 mr-2" />}Set Target
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="card-shadow">
                <CardHeader><CardTitle className="text-lg">Current Month Targets ({targets.month})</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  {/* HSO Targets */}
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-2">Health Service Officers (Manual)</h4>
                    {targets.hso.length > 0 ? (
                      <div className="space-y-1">{targets.hso.map((t) => (
                        <div key={t.user_id} className="flex justify-between items-center p-2 bg-emerald-50 rounded text-sm">
                          <span>{t.user_name}</span><Badge variant="outline">{t.target_points.toFixed(2)} pts</Badge>
                        </div>
                      ))}</div>
                    ) : <p className="text-sm text-muted-foreground">No HSO targets set</p>}
                  </div>
                  {/* POD Targets */}
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-2">POD Leaders (Auto-calculated)</h4>
                    {targets.pod.length > 0 ? (
                      <div className="space-y-1">{targets.pod.map((t) => (
                        <div key={t.user_id} className="flex justify-between items-center p-2 bg-blue-50 rounded text-sm">
                          <span>{t.user_name}</span><Badge variant="outline">{t.target_points.toFixed(2)} pts</Badge>
                        </div>
                      ))}</div>
                    ) : <p className="text-sm text-muted-foreground">No POD targets (set HSO targets first)</p>}
                  </div>
                  {/* Supervisor Targets */}
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-2">Supervisors (Auto-calculated)</h4>
                    {targets.supervisor.length > 0 ? (
                      <div className="space-y-1">{targets.supervisor.map((t) => (
                        <div key={t.user_id} className="flex justify-between items-center p-2 bg-purple-50 rounded text-sm">
                          <span>{t.user_name}</span><Badge variant="outline">{t.target_points.toFixed(2)} pts</Badge>
                        </div>
                      ))}</div>
                    ) : <p className="text-sm text-muted-foreground">No Supervisor targets</p>}
                  </div>
                </CardContent>
              </Card>
            </div>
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
                        {users.map((u) => (<SelectItem key={u.id} value={u.id}>{u.name} <Badge variant="outline" className="ml-2 text-xs">{roleLabels[u.role] || u.role}</Badge></SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Adjustment Type</Label>
                    <div className="flex gap-2">
                      <Button type="button" variant={!adjustForm.isDecrease ? "default" : "outline"} className="flex-1" onClick={() => setAdjustForm({ ...adjustForm, isDecrease: false })}><Plus className="w-4 h-4 mr-1" />Increase</Button>
                      <Button type="button" variant={adjustForm.isDecrease ? "destructive" : "outline"} className="flex-1" onClick={() => setAdjustForm({ ...adjustForm, isDecrease: true })}><Minus className="w-4 h-4 mr-1" />Decrease</Button>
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
                    {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}{adjustForm.isDecrease ? "Decrease Points" : "Increase Points"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <Card className="card-shadow">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Point History (Audit Log)</CardTitle>
                <div className="flex items-center gap-2">
                  <Input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} className="w-40" />
                  <Select value={reportRole} onValueChange={setReportRole}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Roles</SelectItem>
                      <SelectItem value="hso">HSO</SelectItem>
                      <SelectItem value="pod">POD</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={handleDownloadReport}><Download className="w-4 h-4 mr-2" />CSV</Button>
                </div>
              </CardHeader>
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
                            <td className="text-center py-3 px-4"><Badge className={h.action_type === "assign" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>{h.action_type === "assign" ? "Assign" : "Adjust"}</Badge></td>
                            <td className="text-center py-3 px-4"><span className={h.points >= 0 ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>{h.points >= 0 ? `+${h.points.toFixed(2)}` : h.points.toFixed(2)}</span></td>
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
                  <div className="text-center py-8 text-muted-foreground"><History className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>No point history yet</p></div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Season Management Tab */}
          <TabsContent value="season">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="card-shadow">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2"><PlayCircle className="w-5 h-5" />Start New Season</CardTitle>
                  <CardDescription>End current season and start fresh. All data is preserved for reports.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activeSeason && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                      <p className="text-sm text-emerald-700"><strong>Current Season:</strong> {activeSeason.name}</p>
                      <p className="text-xs text-emerald-600 mt-1">Started: {activeSeason.start_date}</p>
                    </div>
                  )}
                  <Button className="w-full" onClick={() => setShowSeasonDialog(true)}>
                    <PlayCircle className="w-4 h-4 mr-2" />Start New Season
                  </Button>
                </CardContent>
              </Card>

              <Card className="card-shadow">
                <CardHeader><CardTitle className="text-lg">Season History & Reports</CardTitle></CardHeader>
                <CardContent>
                  {seasons.length > 0 ? (
                    <div className="space-y-2">
                      {seasons.map((s) => (
                        <div key={s.id} className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                          <div>
                            <p className="font-medium">{s.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {s.start_date} {s.end_date ? `→ ${s.end_date}` : "(Active)"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {s.is_active ? (
                              <Badge className="bg-emerald-100 text-emerald-800">Active</Badge>
                            ) : (
                              <Button variant="outline" size="sm" onClick={() => handleDownloadReport(s.id)}>
                                <Download className="w-4 h-4 mr-1" />CSV
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-muted-foreground py-8">No seasons yet</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Start New Season Dialog */}
        <Dialog open={showSeasonDialog} onOpenChange={setShowSeasonDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start New Season</DialogTitle>
              <DialogDescription>This will end the current season "{activeSeason?.name}" and start a new one. All current data will be preserved for reports.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>New Season Name (Optional)</Label>
                <Input value={newSeasonName} onChange={(e) => setNewSeasonName(e.target.value)} placeholder="e.g., Season 2, Q1 2026" />
              </div>
              <div className="space-y-2">
                <Label>Start Date *</Label>
                <Input type="date" value={newSeasonDate} onChange={(e) => setNewSeasonDate(e.target.value)} />
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-700">
                <AlertTriangle className="w-4 h-4 inline mr-2" />
                All dashboards will show 0 points after starting a new season. Historical data remains accessible in reports.
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowSeasonDialog(false)}>Cancel</Button>
              <Button onClick={handleStartNewSeason} disabled={submitting}>
                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <PlayCircle className="w-4 h-4 mr-2" />}Start Season
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default PointManagement;
