import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Users, ChevronRight, ChevronDown, ClipboardList, Target, AlertCircle } from "lucide-react";

const roleColors = {
  manager: "bg-amber-100 text-amber-700 border-amber-200",
  supervisor: "bg-purple-100 text-purple-700 border-purple-200",
  pod: "bg-blue-100 text-blue-700 border-blue-200",
  hso: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

const roleLabels = {
  manager: "Leader",
  supervisor: "Supervisor",
  pod: "POD Leader",
  hso: "Health Service Officer",
};

const TreeNode = ({ node, level = 0 }) => {
  const [expanded, setExpanded] = useState(level < 2);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className={`${level > 0 ? "ml-6 border-l-2 border-gray-200 pl-4" : ""}`}>
      <div
        className={`flex items-center gap-3 p-3 rounded-lg mb-2 cursor-pointer hover:bg-muted/50 transition-colors ${node.unassigned ? "border-2 border-dashed border-amber-300 bg-amber-50" : "bg-card border"}`}
        onClick={() => hasChildren && setExpanded(!expanded)}
      >
        {hasChildren ? (
          <button className="p-1 hover:bg-muted rounded">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        ) : (
          <div className="w-6" />
        )}

        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${roleColors[node.role]}`}>
              {roleLabels[node.role]}
            </span>
            <span className="font-semibold text-foreground">{node.name}</span>
            {node.unassigned && (
              <span className="flex items-center gap-1 text-xs text-amber-600">
                <AlertCircle className="w-3 h-3" /> Unassigned
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
            {node.assigned_count !== undefined && (
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" /> {node.assigned_count} assigned
              </span>
            )}
            <span className="flex items-center gap-1">
              <ClipboardList className="w-3 h-3" /> {node.survey_count} surveys
            </span>
            <span className="flex items-center gap-1">
              <Target className="w-3 h-3" /> {(node.points || 0).toFixed(2)} pts
            </span>
          </div>
        </div>
      </div>

      {expanded && hasChildren && (
        <div className="animate-fade-in">
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

const TeamTreePage = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const [treeData, setTreeData] = useState([]);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Orgalive Health - Team Tree";
    fetchTreeData();
  }, []);

  const fetchTreeData = async () => {
    try {
      const res = await axios.get(`${API_URL}/team-tree`, { headers: getAuthHeader() });
      setTreeData(res.data.tree || []);
      setUserRole(res.data.role || "");
    } catch (err) {
      console.error("Error fetching tree:", err);
      setError(err.response?.data?.detail || "Failed to load team tree");
      setTreeData([]);
    } finally {
      setLoading(false);
    }
  };

  const getTotalStats = () => {
    let totalSurveys = 0;
    let totalPoints = 0;
    let totalMembers = 0;

    const countNode = (node) => {
      totalSurveys += node.survey_count || 0;
      totalMembers += 1;
      if (node.children) {
        node.children.forEach(countNode);
      }
    };

    // Points: only sum root-level nodes (avoid double counting)
    treeData.forEach(node => {
      totalPoints += node.points || 0;
      countNode(node);
    });
    
    return { totalSurveys, totalPoints, totalMembers };
  };

  if (loading) {
    return (
      <Layout title="Team Tree">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Team Tree">
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <AlertCircle className="w-12 h-12 mb-4 text-destructive" />
          <p>{error}</p>
        </div>
      </Layout>
    );
  }

  const stats = getTotalStats();

  return (
    <Layout title="Team Tree">
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Team Hierarchy</h2>
          <p className="text-muted-foreground mt-1">View your organization structure (read-only)</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="card-shadow">
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalMembers}</p>
                  <p className="text-xs text-muted-foreground">Team Members</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="card-shadow">
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-accent/10">
                  <ClipboardList className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalSurveys}</p>
                  <p className="text-xs text-muted-foreground">Total Surveys</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="card-shadow">
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-100">
                  <Target className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalPoints.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">Monthly Points</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tree View */}
        <Card className="card-shadow">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Organization Tree
            </CardTitle>
          </CardHeader>
          <CardContent>
            {treeData.length > 0 ? (
              <div className="space-y-2">
                {treeData.map((node) => (
                  <TreeNode key={node.id} node={node} level={0} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No team members found</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default TeamTreePage;
