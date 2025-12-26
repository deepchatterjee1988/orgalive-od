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
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, UserPlus, Users, Search, Loader2, Key, ToggleLeft, ToggleRight, Link2 } from "lucide-react";

const roleLabels = { hso: "HSO", pod: "POD Leader", supervisor: "Supervisor", manager: "Leader", super_admin: "Super Admin" };
const roleBadgeColors = { hso: "bg-emerald-100 text-emerald-800", pod: "bg-blue-100 text-blue-800", supervisor: "bg-purple-100 text-purple-800", manager: "bg-amber-100 text-amber-800", super_admin: "bg-red-100 text-red-800" };

const UserManagement = () => {
  const { getAuthHeader, API_URL, user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [newUser, setNewUser] = useState({ username: "", password: "", name: "", mobile: "", role: "hso" });

  useEffect(() => {
    document.title = "Orgalive Health - User Management";
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/users`, { headers: getAuthHeader() });
      setUsers(response.data);
    } catch (error) {
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password || !newUser.name || !newUser.mobile) {
      toast.error("Please fill all fields");
      return;
    }
    setCreating(true);
    try {
      await axios.post(`${API_URL}/auth/register`, newUser, { headers: getAuthHeader() });
      toast.success("User created successfully!");
      setShowCreateDialog(false);
      setNewUser({ username: "", password: "", name: "", mobile: "", role: "hso" });
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create user");
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 4) {
      toast.error("Password must be at least 4 characters");
      return;
    }
    try {
      await axios.post(`${API_URL}/admin/users/reset-password`, { user_id: selectedUser.id, new_password: newPassword }, { headers: getAuthHeader() });
      toast.success("Password reset successfully!");
      setShowResetDialog(false);
      setNewPassword("");
      setSelectedUser(null);
    } catch (error) {
      toast.error("Failed to reset password");
    }
  };

  const handleToggleActive = async (user) => {
    try {
      if (user.is_active) {
        await axios.delete(`${API_URL}/admin/users/${user.id}`, { headers: getAuthHeader() });
        toast.success("User deactivated");
      } else {
        await axios.post(`${API_URL}/admin/users/${user.id}/activate`, {}, { headers: getAuthHeader() });
        toast.success("User activated");
      }
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to update user status");
    }
  };

  const handleAssign = async (targetId) => {
    try {
      await axios.post(`${API_URL}/users/assign`, { user_id: selectedUser.id, target_id: targetId }, { headers: getAuthHeader() });
      toast.success("User assigned successfully!");
      setShowAssignDialog(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error) {
      toast.error("Failed to assign user");
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getAssignableTargets = () => {
    if (!selectedUser) return [];
    if (selectedUser.role === "hso") return users.filter((u) => u.role === "pod" && u.is_active);
    if (selectedUser.role === "pod") return users.filter((u) => u.role === "supervisor" && u.is_active);
    if (selectedUser.role === "supervisor") return users.filter((u) => u.role === "manager" && u.is_active);
    return [];
  };

  const getAssignLabel = () => {
    if (!selectedUser) return "";
    if (selectedUser.role === "hso") return "POD Leader";
    if (selectedUser.role === "pod") return "Supervisor";
    if (selectedUser.role === "supervisor") return "Leader";
    return "";
  };

  if (loading) {
    return <Layout title="User Management"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="User Management">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="users-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild><Button data-testid="create-user-btn"><UserPlus className="w-4 h-4 mr-2" />Add User</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create New User</DialogTitle></DialogHeader>
              <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
                <div className="space-y-2"><Label>Username</Label><Input value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} placeholder="Enter username" data-testid="new-user-username" /></div>
                <div className="space-y-2"><Label>Password</Label><Input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Enter password" data-testid="new-user-password" /></div>
                <div className="space-y-2"><Label>Full Name</Label><Input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} placeholder="Enter full name" data-testid="new-user-name" /></div>
                <div className="space-y-2"><Label>Mobile</Label><Input value={newUser.mobile} onChange={(e) => setNewUser({ ...newUser, mobile: e.target.value })} placeholder="Enter mobile number" data-testid="new-user-mobile" /></div>
                <div className="space-y-2"><Label>Role</Label><Select value={newUser.role} onValueChange={(value) => setNewUser({ ...newUser, role: value })}><SelectTrigger data-testid="new-user-role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="hso">HSO</SelectItem><SelectItem value="pod">POD Leader</SelectItem><SelectItem value="supervisor">Supervisor</SelectItem><SelectItem value="manager">Leader</SelectItem></SelectContent></Select></div>
                <Button type="submit" className="w-full" disabled={creating} data-testid="submit-new-user">{creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : "Create User"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search users..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" data-testid="search-users" /></div>
          <Select value={roleFilter} onValueChange={setRoleFilter}><SelectTrigger className="w-40" data-testid="role-filter"><SelectValue placeholder="Filter by role" /></SelectTrigger><SelectContent><SelectItem value="all">All Roles</SelectItem><SelectItem value="hso">HSO</SelectItem><SelectItem value="pod">POD Leader</SelectItem><SelectItem value="supervisor">Supervisor</SelectItem><SelectItem value="manager">Leader</SelectItem><SelectItem value="super_admin">Super Admin</SelectItem></SelectContent></Select>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="users-table">
            <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">Name</th><th className="text-left py-3 px-4 font-medium">Username</th><th className="text-center py-3 px-4 font-medium">Role</th><th className="text-center py-3 px-4 font-medium">Mobile</th><th className="text-center py-3 px-4 font-medium">Status</th><th className="text-right py-3 px-4 font-medium">Actions</th></tr></thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="py-3 px-4"><div className="flex items-center gap-2"><div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center"><Users className="w-4 h-4 text-primary" /></div><span className="font-medium">{u.name}</span></div></td>
                  <td className="py-3 px-4 text-muted-foreground">@{u.username}</td>
                  <td className="text-center py-3 px-4"><Badge className={roleBadgeColors[u.role]}>{roleLabels[u.role]}</Badge></td>
                  <td className="text-center py-3 px-4 text-muted-foreground">{u.mobile}</td>
                  <td className="text-center py-3 px-4"><Badge className={u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-800"}>{u.is_active ? "Active" : "Inactive"}</Badge></td>
                  <td className="text-right py-3 px-4">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => { setSelectedUser(u); setShowResetDialog(true); }} title="Reset Password" data-testid={`reset-${u.id}`}><Key className="w-4 h-4" /></Button>
                      {(u.role === "hso" || u.role === "pod" || u.role === "supervisor") && <Button variant="ghost" size="sm" onClick={() => { setSelectedUser(u); setShowAssignDialog(true); }} title="Assign" data-testid={`assign-${u.id}`}><Link2 className="w-4 h-4" /></Button>}
                      {u.role !== "super_admin" && <Button variant="ghost" size="sm" onClick={() => handleToggleActive(u)} title={u.is_active ? "Deactivate" : "Activate"} className={u.is_active ? "text-destructive" : "text-emerald-600"} data-testid={`toggle-${u.id}`}>{u.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredUsers.length === 0 && <div className="text-center py-8 text-muted-foreground">No users found</div>}
        </div>

        {/* Reset Password Dialog */}
        <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
          <DialogContent><DialogHeader><DialogTitle>Reset Password for {selectedUser?.name}</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-4"><div className="space-y-2"><Label>New Password</Label><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" data-testid="reset-password-input" /></div><Button className="w-full" onClick={handleResetPassword} data-testid="confirm-reset">Reset Password</Button></div>
          </DialogContent>
        </Dialog>

        {/* Assign Dialog */}
        <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
          <DialogContent><DialogHeader><DialogTitle>Assign {selectedUser?.name} to {getAssignLabel()}</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-4">
              {getAssignableTargets().length === 0 ? <p className="text-muted-foreground text-center py-4">No {getAssignLabel()}s available</p> : (
                <div className="space-y-2">{getAssignableTargets().map((target) => (<Button key={target.id} variant="outline" className="w-full justify-start" onClick={() => handleAssign(target.id)} data-testid={`assign-to-${target.id}`}><Users className="w-4 h-4 mr-2" />{target.name}</Button>))}</div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default UserManagement;
