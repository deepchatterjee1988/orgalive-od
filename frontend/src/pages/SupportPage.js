import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { HelpCircle, Send, Loader2, MessageSquare, Clock, CheckCircle, XCircle } from "lucide-react";

const statusColors = {
  OPEN: "bg-amber-100 text-amber-800",
  REPLIED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-gray-100 text-gray-800",
};

const statusIcons = {
  OPEN: Clock,
  REPLIED: CheckCircle,
  CLOSED: XCircle,
};

const SupportPage = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ subject: "", message: "" });
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    document.title = "Orgalive Health - Help & Support";
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      const res = await axios.get(`${API_URL}/support/my-messages`, { headers: getAuthHeader() });
      setMessages(res.data || []);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      toast.error("Please fill in subject and message");
      return;
    }
    setSending(true);
    try {
      await axios.post(`${API_URL}/support/send`, form, { headers: getAuthHeader() });
      toast.success("Message sent to Admin!");
      setForm({ subject: "", message: "" });
      fetchMessages();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <Layout title="Help & Support"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="Help & Support">
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="animate-fade-in">
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-primary" />Help & Support
          </h2>
          <p className="text-muted-foreground mt-1">Send a message to Admin for assistance</p>
        </div>

        {/* Send New Message */}
        <Card className="card-shadow animate-fade-in">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Send className="w-5 h-5" />Send Message</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Subject *</Label>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="What do you need help with?" />
              </div>
              <div className="space-y-2">
                <Label>Message *</Label>
                <Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Describe your question or issue..." rows={4} />
              </div>
              <Button type="submit" disabled={sending} className="w-full">
                {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}Send Message
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* My Messages */}
        <Card className="card-shadow animate-fade-in stagger-1">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><MessageSquare className="w-5 h-5" />My Messages</CardTitle>
            <CardDescription>View your sent messages and admin replies</CardDescription>
          </CardHeader>
          <CardContent>
            {messages.length > 0 ? (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const StatusIcon = statusIcons[msg.status];
                  const isExpanded = expandedId === msg.id;
                  return (
                    <div key={msg.id} className="border rounded-lg overflow-hidden">
                      <div className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setExpandedId(isExpanded ? null : msg.id)}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <StatusIcon className="w-5 h-5 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{msg.subject}</p>
                              <p className="text-xs text-muted-foreground">{format(new Date(msg.created_at), "MMM dd, yyyy HH:mm")}</p>
                            </div>
                          </div>
                          <Badge className={statusColors[msg.status]}>{msg.status}</Badge>
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="p-4 border-t space-y-4">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground mb-1">Your Message:</p>
                            <p className="text-sm bg-muted/50 p-3 rounded">{msg.message}</p>
                          </div>
                          {msg.admin_reply && (
                            <div>
                              <p className="text-sm font-medium text-emerald-600 mb-1">Admin Reply:</p>
                              <p className="text-sm bg-emerald-50 border border-emerald-200 p-3 rounded">{msg.admin_reply}</p>
                              {msg.replied_at && <p className="text-xs text-muted-foreground mt-1">Replied: {format(new Date(msg.replied_at), "MMM dd, yyyy HH:mm")}</p>}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No messages yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default SupportPage;
