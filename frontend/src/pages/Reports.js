import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Calendar } from "../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, Download, FileText, CalendarIcon, Loader2, AlertCircle } from "lucide-react";
import { cn } from "../lib/utils";

const Reports = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState("surveys");
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Orgalive Health - Reports";
  }, []);

  const handleExport = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `${API_URL}/reports/export?report_type=${reportType}`;
      if (startDate) url += `&start_date=${format(startDate, "yyyy-MM-dd")}`;
      if (endDate) url += `&end_date=${format(endDate, "yyyy-MM-dd")}`;

      const response = await axios.get(url, { headers: getAuthHeader(), responseType: "blob" });
      
      // Check if response is empty or error
      if (response.data.size === 0) {
        toast.info("No data found for selected criteria");
        return;
      }
      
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
      console.error("Export error:", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        setError("You don't have permission to download reports");
        toast.error("Authentication required");
      } else {
        setError("Failed to download report. Please try again.");
        toast.error("Export failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Reports">
      <div className="max-w-2xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => navigate(-1)} data-testid="reports-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>

        <Card className="card-shadow animate-fade-in">
          <CardHeader>
            <div className="flex items-center gap-3"><div className="p-3 rounded-xl bg-primary/10"><FileText className="w-6 h-6 text-primary" /></div><div><CardTitle className="text-xl">Export Reports</CardTitle><CardDescription>Download data in CSV format</CardDescription></div></div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}><SelectTrigger className="h-12" data-testid="report-type-select"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="surveys">Health Surveys</SelectItem><SelectItem value="bookings">Bookings</SelectItem><SelectItem value="points">Points Summary</SelectItem></SelectContent></Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date (Optional)</Label>
                <Popover><PopoverTrigger asChild><Button variant="outline" className={cn("w-full h-12 justify-start text-left font-normal", !startDate && "text-muted-foreground")} data-testid="start-date-trigger"><CalendarIcon className="mr-2 h-4 w-4" />{startDate ? format(startDate, "MMM d, yyyy") : "Pick date"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={startDate} onSelect={setStartDate} /></PopoverContent></Popover>
              </div>
              <div className="space-y-2">
                <Label>End Date (Optional)</Label>
                <Popover><PopoverTrigger asChild><Button variant="outline" className={cn("w-full h-12 justify-start text-left font-normal", !endDate && "text-muted-foreground")} data-testid="end-date-trigger"><CalendarIcon className="mr-2 h-4 w-4" />{endDate ? format(endDate, "MMM d, yyyy") : "Pick date"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={endDate} onSelect={setEndDate} disabled={(d) => startDate && d < startDate} /></PopoverContent></Popover>
              </div>
            </div>

            {(startDate || endDate) && <Button variant="ghost" size="sm" onClick={() => { setStartDate(null); setEndDate(null); }} className="text-muted-foreground">Clear dates</Button>}

            {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2 text-destructive">
                <AlertCircle className="w-5 h-5" />
                <span>{error}</span>
              </div>
            )}

            <Button size="lg" className="w-full h-12 rounded-full font-semibold" onClick={handleExport} disabled={loading} data-testid="export-btn">{loading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Generating...</> : <><Download className="w-5 h-5 mr-2" />Download CSV</>}</Button>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="card-shadow animate-fade-in stagger-1"><CardContent className="p-4"><div className="flex items-start gap-3"><div className="p-2 rounded-lg bg-emerald-100"><FileText className="w-4 h-4 text-emerald-600" /></div><div><h4 className="font-medium">Health Surveys Report</h4><p className="text-sm text-muted-foreground mt-1">Includes patient info, camp details, health indicators, follow-up status</p></div></div></CardContent></Card>
          <Card className="card-shadow animate-fade-in stagger-2"><CardContent className="p-4"><div className="flex items-start gap-3"><div className="p-2 rounded-lg bg-blue-100"><FileText className="w-4 h-4 text-blue-600" /></div><div><h4 className="font-medium">Bookings Report</h4><p className="text-sm text-muted-foreground mt-1">Includes customer details, products, points, status</p></div></div></CardContent></Card>
          <Card className="card-shadow animate-fade-in stagger-3"><CardContent className="p-4"><div className="flex items-start gap-3"><div className="p-2 rounded-lg bg-purple-100"><FileText className="w-4 h-4 text-purple-600" /></div><div><h4 className="font-medium">Points Summary Report</h4><p className="text-sm text-muted-foreground mt-1">User-wise point breakdown by activity type</p></div></div></CardContent></Card>
        </div>
      </div>
    </Layout>
  );
};

export default Reports;
