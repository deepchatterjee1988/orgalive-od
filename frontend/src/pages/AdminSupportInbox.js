import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Inbox, Send, Loader2, Clock, CheckCircle, XCircle, MessageSquare, User } from "lucide-react";
import { useNavigate } from "react-router-dom";

const statusColors = {
  OPEN: "bg-amber-100 text-amber-800",
  REPLIED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-gray-100 text-gray-800",
};

const roleLabels = { hso: "Health Service Officer", pod: "POD Leader", supervisor: "Supervisor", manager: "Leader" };

const AdminSupportInbox = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [showReplyDialog, setShowReplyDialog] = useState(false);

  useEffect(() => {
    document.title = "Orgalive Health - Support Inbox";
    fetchMessages();
  }, [filterStatus]);

  const fetchMessages = async () => {
    try {
      const url = filterStatus === "all" ? `${API_URL}/admin/support/inbox` : `${API_URL}/admin/support/inbox?status=${filterStatus}`;
      const res = await axios.get(url, { headers: getAuthHeader() });
      setMessages(res.data || []);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load messages");
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async () => {
    if (!replyText.trim()) {
      toast.error("Please enter a reply");
      return;
    }
    setSending(true);
    try {
      await axios.post(`${API_URL}/admin/support/reply`, {
        message_id: selectedMessage.id,
        reply: replyText,
        status: "REPLIED"
      }, { headers: getAuthHeader() });
      toast.success("Reply sent!");
      setShowReplyDialog(false);
      setReplyText("");
      setSelectedMessage(null);
      fetchMessages();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send reply");
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (messageId, newStatus) => {
    try {
      await axios.patch(`${API_URL}/admin/support/${messageId}/status?status=${newStatus}`, {}, { headers: getAuthHeader() });
      toast.success("Status updated");
      fetchMessages();
    } catch (error) {
      toast.error("Failed to update status");
    }
  };

  const openCounts = messages.filter(m => m.status === "OPEN").length;

  if (loading) {
    return <Layout title="Support Inbox"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="Support Inbox">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Messages</SelectItem>
              <SelectItem value="OPEN">Open ({openCounts})</SelectItem>
              <SelectItem value="REPLIED">Replied</SelectItem>
              <SelectItem value="CLOSED">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="animate-fade-in">
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Inbox className="w-6 h-6 text-primary" />Support Inbox
            {openCounts > 0 && <Badge className="bg-amber-500 text-white">{openCounts} Open</Badge>}
          </h2>
          <p className="text-muted-foreground mt-1">View and respond to user support messages</p>
        </div>

        <Card className="card-shadow">
          <CardContent className="p-0">
            {messages.length > 0 ? (
              <div className="divide-y">
                {messages.map((msg) => (
                  <div key={msg.id} className="p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{msg.sender_name}</span>
                          <Badge variant="outline" className="text-xs">{roleLabels[msg.sender_role] || msg.sender_role}</Badge>
                          <Badge className={statusColors[msg.status]}>{msg.status}</Badge>
                        </div>
                        <p className="font-semibold text-lg">{msg.subject}</p>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{msg.message}</p>
                        <p className="text-xs text-muted-foreground mt-2">{format(new Date(msg.created_at), "MMM dd, yyyy HH:mm")}</p>
                        {msg.admin_reply && (
                          <div className="mt-2 p-2 bg-emerald-50 rounded text-sm">
                            <p className="text-emerald-700"><strong>Your Reply:</strong> {msg.admin_reply}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-2">
                        {msg.status !== "CLOSED" && (
                          <Button size="sm" onClick={() => { setSelectedMessage(msg); setReplyText(msg.admin_reply || ""); setShowReplyDialog(true); }}>
                            <Send className="w-4 h-4 mr-1" />{msg.admin_reply ? "Edit Reply" : "Reply"}
                          </Button>
                        )}
                        {msg.status === "REPLIED" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(msg.id, "CLOSED")}>
                            <XCircle className="w-4 h-4 mr-1" />Close
                          </Button>
                        )}
                        {msg.status === "CLOSED" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(msg.id, "OPEN")}>
                            <Clock className="w-4 h-4 mr-1" />Reopen
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Inbox className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No messages found</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Reply Dialog */}
        <Dialog open={showReplyDialog} onOpenChange={setShowReplyDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Reply to {selectedMessage?.sender_name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-muted/50 p-3 rounded">
                <p className="text-sm font-medium">{selectedMessage?.subject}</p>
                <p className="text-sm mt-1">{selectedMessage?.message}</p>
              </div>
              <Textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Type your reply..." rows={4} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowReplyDialog(false)}>Cancel</Button>
              <Button onClick={handleReply} disabled={sending}>
                {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}Send Reply
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default AdminSupportInbox;
