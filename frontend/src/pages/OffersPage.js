import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Calendar } from "../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Bell, Plus, Trash2, CalendarIcon, Loader2, Megaphone } from "lucide-react";
import { cn } from "../lib/utils";

const OffersPage = () => {
  const { getAuthHeader, API_URL, user } = useAuth();
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [validFrom, setValidFrom] = useState(null);
  const [validTill, setValidTill] = useState(null);
  const [newOffer, setNewOffer] = useState({
    title: "",
    description: "",
  });

  useEffect(() => {
    fetchOffers();
  }, []);

  const fetchOffers = async () => {
    try {
      const response = await axios.get(`${API_URL}/offers`, {
        headers: getAuthHeader(),
      });
      setOffers(response.data);
    } catch (error) {
      console.error("Error fetching offers:", error);
      toast.error("Failed to load offers");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    if (!newOffer.title || !newOffer.description || !validFrom || !validTill) {
      toast.error("Please fill all fields");
      return;
    }

    setCreating(true);
    try {
      await axios.post(
        `${API_URL}/offers`,
        {
          ...newOffer,
          valid_from: format(validFrom, "yyyy-MM-dd"),
          valid_till: format(validTill, "yyyy-MM-dd"),
        },
        { headers: getAuthHeader() }
      );
      toast.success("Offer created successfully!");
      setShowCreateDialog(false);
      setNewOffer({ title: "", description: "" });
      setValidFrom(null);
      setValidTill(null);
      fetchOffers();
    } catch (error) {
      console.error("Error creating offer:", error);
      toast.error(error.response?.data?.detail || "Failed to create offer");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteOffer = async (offerId) => {
    try {
      await axios.delete(`${API_URL}/offers/${offerId}`, {
        headers: getAuthHeader(),
      });
      toast.success("Offer deleted successfully!");
      fetchOffers();
    } catch (error) {
      console.error("Error deleting offer:", error);
      toast.error("Failed to delete offer");
    }
  };

  if (loading) {
    return (
      <Layout title="Offers & Announcements">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  const isManager = user?.role === "manager";

  return (
    <Layout title="Offers & Announcements">
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="offers-back-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>

          {isManager && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button data-testid="create-offer-btn">
                  <Plus className="w-4 h-4 mr-2" />
                  New Announcement
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create Announcement</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateOffer} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Title</Label>
                    <Input
                      value={newOffer.title}
                      onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })}
                      placeholder="Enter title"
                      data-testid="offer-title"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      value={newOffer.description}
                      onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })}
                      placeholder="Enter description"
                      rows={3}
                      data-testid="offer-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Valid From</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !validFrom && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {validFrom ? format(validFrom, "MMM d, yyyy") : "Pick date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar mode="single" selected={validFrom} onSelect={setValidFrom} />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label>Valid Till</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !validTill && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {validTill ? format(validTill, "MMM d, yyyy") : "Pick date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={validTill}
                            onSelect={setValidTill}
                            disabled={(date) => validFrom && date < validFrom}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={creating} data-testid="submit-offer">
                    {creating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create Announcement"
                    )}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Header Card */}
        <Card className="card-shadow bg-gradient-to-r from-accent/10 to-accent/5 border-accent/20">
          <CardContent className="py-6">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-accent/20">
                <Megaphone className="w-8 h-8 text-accent" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Offers & Announcements</h2>
                <p className="text-muted-foreground">Stay updated with the latest news and offers</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Offers List */}
        {offers.length === 0 ? (
          <Card className="card-shadow">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Bell className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No announcements yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Check back later for updates
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {offers.map((offer, index) => (
              <Card
                key={offer.id}
                className="card-shadow hover:card-shadow-hover transition-shadow animate-fade-in border-l-4 border-l-accent"
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`offer-card-${index}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2">
                        <Bell className="w-5 h-5 text-accent" />
                        <h3 className="font-bold text-lg">{offer.title}</h3>
                      </div>
                      <p className="text-muted-foreground">{offer.description}</p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground pt-2">
                        <span className="px-2 py-1 bg-secondary rounded">
                          From: {offer.valid_from}
                        </span>
                        <span className="px-2 py-1 bg-secondary rounded">
                          Till: {offer.valid_till}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Posted by {offer.created_by_name}
                      </p>
                    </div>
                    {isManager && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteOffer(offer.id)}
                        className="text-destructive hover:text-destructive"
                        data-testid={`delete-offer-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default OffersPage;
