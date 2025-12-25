import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  ArrowLeft,
  Calendar,
  User,
  Phone,
  MoreVertical,
  CheckCircle,
  FileCheck,
  Stethoscope,
  Droplet,
} from "lucide-react";

const statusConfig = {
  booked: {
    label: "Booked",
    color: "bg-amber-100 text-amber-800",
    icon: Calendar,
  },
  sample_collected: {
    label: "Sample Collected",
    color: "bg-blue-100 text-blue-800",
    icon: CheckCircle,
  },
  report_ready: {
    label: "Report Ready",
    color: "bg-emerald-100 text-emerald-800",
    icon: FileCheck,
  },
};

const typeConfig = {
  blood_test: {
    label: "Blood Test",
    icon: Droplet,
  },
  health_checkup: {
    label: "Health Checkup",
    icon: Stethoscope,
  },
};

const MyBookings = () => {
  const { getAuthHeader, API_URL, user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const response = await axios.get(`${API_URL}/bookings`, {
        headers: getAuthHeader(),
      });
      setBookings(response.data);
    } catch (error) {
      console.error("Error fetching bookings:", error);
      toast.error("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (bookingId, newStatus) => {
    try {
      await axios.patch(
        `${API_URL}/bookings/${bookingId}`,
        { status: newStatus },
        { headers: getAuthHeader() }
      );
      toast.success("Status updated successfully");
      fetchBookings();
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update status");
    }
  };

  if (loading) {
    return (
      <Layout title="My Bookings">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="My Bookings">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            data-testid="bookings-back-btn"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button onClick={() => navigate("/hso/booking")} data-testid="new-booking-btn">
            <Calendar className="w-4 h-4 mr-2" />
            New Booking
          </Button>
        </div>

        {bookings.length === 0 ? (
          <Card className="card-shadow">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Calendar className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No bookings yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Start by creating your first booking
              </p>
              <Button className="mt-6" onClick={() => navigate("/hso/booking")}>
                Create Booking
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {bookings.map((booking, index) => {
              const StatusIcon = statusConfig[booking.status]?.icon;
              const TypeIcon = typeConfig[booking.booking_type]?.icon;

              return (
                <Card
                  key={booking.id}
                  className="card-shadow hover:card-shadow-hover transition-shadow animate-fade-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                  data-testid={`booking-card-${index}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          {TypeIcon && <TypeIcon className="w-4 h-4 text-accent" />}
                          <span className="font-medium text-sm text-accent">
                            {typeConfig[booking.booking_type]?.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-primary" />
                          <span className="font-semibold">{booking.customer_name}</span>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="w-4 h-4" />
                          <span>{booking.phone}</span>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          <span>
                            Scheduled: {format(new Date(booking.booking_date), "MMM d, yyyy")}
                          </span>
                        </div>

                        <Badge className={`${statusConfig[booking.status]?.color} gap-1`}>
                          {StatusIcon && <StatusIcon className="w-3 h-3" />}
                          {statusConfig[booking.status]?.label}
                        </Badge>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              data-testid={`booking-menu-${index}`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {booking.status === "booked" && (
                              <DropdownMenuItem
                                onClick={() => updateStatus(booking.id, "sample_collected")}
                                data-testid={`update-sample-${index}`}
                              >
                                <CheckCircle className="w-4 h-4 mr-2" />
                                Mark Sample Collected
                              </DropdownMenuItem>
                            )}
                            {booking.status === "sample_collected" && (
                              <DropdownMenuItem
                                onClick={() => updateStatus(booking.id, "report_ready")}
                                data-testid={`update-report-${index}`}
                              >
                                <FileCheck className="w-4 h-4 mr-2" />
                                Mark Report Ready
                              </DropdownMenuItem>
                            )}
                            {booking.status === "report_ready" && (
                              <DropdownMenuItem disabled>
                                <FileCheck className="w-4 h-4 mr-2" />
                                Completed
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <div className="text-right text-xs text-muted-foreground">
                          Created
                          <br />
                          {format(new Date(booking.created_at), "MMM d")}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default MyBookings;
