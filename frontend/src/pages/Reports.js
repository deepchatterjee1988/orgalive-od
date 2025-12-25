import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Calendar } from "../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Download, FileText, CalendarIcon, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

const Reports = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState("surveys");
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const handleExport = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/reports/export?report_type=${reportType}`;
      if (startDate) {
        url += `&start_date=${format(startDate, "yyyy-MM-dd")}`;
      }
      if (endDate) {
        url += `&end_date=${format(endDate, "yyyy-MM-dd")}`;
      }

      const response = await axios.get(url, {
        headers: getAuthHeader(),
        responseType: "blob",
      });

      // Create download link
      const blob = new Blob([response.data], { type: "text/csv" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${reportType}_report_${format(new Date(), "yyyy-MM-dd")}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      toast.success("Report downloaded successfully!");
    } catch (error) {
      console.error("Error exporting report:", error);
      toast.error("Failed to export report");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Reports">
      <div className="max-w-2xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => navigate(-1)} data-testid="reports-back-btn">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <Card className="card-shadow animate-fade-in">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <FileText className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">Export Reports</CardTitle>
                <CardDescription>Download data in CSV format</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Report Type */}
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger className="h-12" data-testid="report-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="surveys">Health Surveys</SelectItem>
                  <SelectItem value="bookings">Bookings</SelectItem>
                  <SelectItem value="points">Points Summary</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date (Optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full h-12 justify-start text-left font-normal",
                        !startDate && "text-muted-foreground"
                      )}
                      data-testid="start-date-trigger"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, "MMM d, yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={startDate} onSelect={setStartDate} />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>End Date (Optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full h-12 justify-start text-left font-normal",
                        !endDate && "text-muted-foreground"
                      )}
                      data-testid="end-date-trigger"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {endDate ? format(endDate, "MMM d, yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      disabled={(date) => startDate && date < startDate}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Clear Dates */}
            {(startDate || endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStartDate(null);
                  setEndDate(null);
                }}
                className="text-muted-foreground"
              >
                Clear dates
              </Button>
            )}

            {/* Export Button */}
            <Button
              size="lg"
              className="w-full h-12 rounded-full font-semibold"
              onClick={handleExport}
              disabled={loading}
              data-testid="export-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Download className="w-5 h-5 mr-2" />
                  Download CSV
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Report Descriptions */}
        <div className="grid gap-4">
          <Card className="card-shadow animate-fade-in stagger-1">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-emerald-100">
                  <FileText className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <h4 className="font-medium">Health Surveys Report</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Includes patient name, phone, age, blood pressure, heart rate, weight, height,
                    and survey date.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-shadow animate-fade-in stagger-2">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-blue-100">
                  <FileText className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-medium">Bookings Report</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Includes booking type, customer details, booking date, status, and created by
                    information.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-shadow animate-fade-in stagger-3">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-purple-100">
                  <FileText className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <h4 className="font-medium">Points Summary Report</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Includes user-wise point breakdown by activity type with dates.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Reports;
