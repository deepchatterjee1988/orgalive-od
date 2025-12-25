import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, UserPlus, Users, Search, Loader2, Link2 } from "lucide-react";

const roleLabels = {
  hso: "HSO",
  pod: "POD Leader",
  supervisor: "Supervisor",
  manager: "Manager",
};

const roleBadgeColors = {
  hso: "bg-emerald-100 text-emerald-800",
  pod: "bg-blue-100 text-blue-800",
  supervisor: "bg-purple-100 text-purple-800",
  manager: "bg-amber-100 text-amber-800",
};

const UserManagement = () => {
  const { getAuthHeader, API_URL, user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    name: "",
    mobile: "",
    role: "hso",
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/users`, {
        headers: getAuthHeader(),
      });
      setUsers(response.data);
    } catch (error) {
      console.error("Error fetching users:", error);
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
      await axios.post(`${API_URL}/auth/register`, newUser, {
        headers: getAuthHeader(),
      });
      toast.success("User created successfully!");
      setShowCreateDialog(false);
      setNewUser({
        username: "",
        password: "",
        name: "",
        mobile: "",
        role: "hso",
      });
      fetchUsers();
    } catch (error) {
      console.error("Error creating user:", error);
      toast.error(error.response?.data?.detail || "Failed to create user");
    } finally {
      setCreating(false);
    }
  };

  const handleAssign = async (targetId) => {
    if (!selectedUser) return;

    setAssigning(true);
    try {
      await axios.post(
        `${API_URL}/users/assign`,
        { user_id: selectedUser.id, target_id: targetId },
        { headers: getAuthHeader() }
      );
      toast.success("User assigned successfully!");
      setShowAssignDialog(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error) {
      console.error("Error assigning user:", error);
      toast.error("Failed to assign user");
    } finally {
      setAssigning(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getAssignableTargets = () => {
    if (!selectedUser) return [];
    if (selectedUser.role === "hso") {
      return users.filter((u) => u.role === "pod");
    }
    if (selectedUser.role === "pod") {
      return users.filter((u) => u.role === "supervisor");
    }
    return [];
  };

  if (loading) {
    return (
      <Layout title="User Management">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="User Management">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="users-back-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>

          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button data-testid="create-user-btn">
                <UserPlus className="w-4 h-4 mr-2" />
                Add User
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New User</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Username</Label>
                  <Input
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    placeholder="Enter username"
                    data-testid="new-user-username"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Enter password"
                    data-testid="new-user-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    placeholder="Enter full name"
                    data-testid="new-user-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Mobile</Label>
                  <Input
                    value={newUser.mobile}
                    onChange={(e) => setNewUser({ ...newUser, mobile: e.target.value })}
                    placeholder="Enter mobile number"
                    data-testid="new-user-mobile"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={newUser.role}
                    onValueChange={(value) => setNewUser({ ...newUser, role: value })}
                  >
                    <SelectTrigger data-testid="new-user-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hso">HSO</SelectItem>
                      <SelectItem value="pod">POD Leader</SelectItem>
                      <SelectItem value="supervisor">Supervisor</SelectItem>
                      {currentUser.role === "manager" && (
                        <SelectItem value="manager">Manager</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={creating}
                  data-testid="submit-new-user"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create User"
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="search-users"
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-40" data-testid="role-filter">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="hso">HSO</SelectItem>
              <SelectItem value="pod">POD Leader</SelectItem>
              <SelectItem value="supervisor">Supervisor</SelectItem>
              <SelectItem value="manager">Manager</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Users Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredUsers.map((u, index) => (
            <Card
              key={u.id}
              className="card-shadow hover:card-shadow-hover transition-shadow animate-fade-in"
              style={{ animationDelay: `${index * 50}ms` }}
              data-testid={`user-card-${index}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">{u.name}</p>
                        <p className="text-xs text-muted-foreground">@{u.username}</p>
                      </div>
                    </div>
                    <Badge className={roleBadgeColors[u.role]}>{roleLabels[u.role]}</Badge>
                    <p className="text-sm text-muted-foreground">{u.mobile}</p>
                    <p className="text-xs text-muted-foreground">
                      Joined {format(new Date(u.created_at), "MMM d, yyyy")}
                    </p>
                  </div>
                  {(u.role === "hso" || u.role === "pod") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedUser(u);
                        setShowAssignDialog(true);
                      }}
                      data-testid={`assign-user-${index}`}
                    >
                      <Link2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredUsers.length === 0 && (
          <Card className="card-shadow">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Users className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No users found</p>
            </CardContent>
          </Card>
        )}

        {/* Assign Dialog */}
        <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Assign {selectedUser?.name} to{" "}
                {selectedUser?.role === "hso" ? "POD" : "Supervisor"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {getAssignableTargets().length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  No {selectedUser?.role === "hso" ? "POD leaders" : "Supervisors"} available
                </p>
              ) : (
                <div className="space-y-2">
                  {getAssignableTargets().map((target) => (
                    <Button
                      key={target.id}
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => handleAssign(target.id)}
                      disabled={assigning}
                      data-testid={`assign-to-${target.id}`}
                    >
                      <Users className="w-4 h-4 mr-2" />
                      {target.name}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default UserManagement;
