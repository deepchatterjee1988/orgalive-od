import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from "sonner";
import { Loader2, ClipboardList, ArrowLeft, User, Phone, Calendar, MapPin, Heart, Activity, Scale, Ruler, FileText, CalendarCheck, Tag } from "lucide-react";

const SurveyForm = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    // Original patient details
    patient_name: "",
    phone: "",
    age: "",
    camp_date: new Date().toISOString().split("T")[0],
    camp_area: "",
    // Vitals
    blood_pressure: "",
    heart_rate: "",
    weight: "",
    height: "",
    // Notes and follow-up
    notes: "",
    follow_up_required: false,
    follow_up_date: "",
    // NEW: Patient Purpose Details
    purpose: "none",
    purpose_name: "",
    purpose_amount: "",
    purpose_point: "",
  });

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    if (!formData.patient_name || !formData.phone || !formData.age || !formData.camp_date || !formData.camp_area) {
      toast.error("Please fill all required fields");
      return;
    }

    if (formData.follow_up_required && !formData.follow_up_date) {
      toast.error("Please select a follow-up date");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        // Original fields
        patient_name: formData.patient_name,
        phone: formData.phone,
        age: parseInt(formData.age),
        camp_date: formData.camp_date,
        camp_area: formData.camp_area,
        blood_pressure: formData.blood_pressure || null,
        heart_rate: formData.heart_rate ? parseInt(formData.heart_rate) : null,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        height: formData.height ? parseFloat(formData.height) : null,
        notes: formData.notes || null,
        follow_up_required: formData.follow_up_required,
        follow_up_date: formData.follow_up_required ? formData.follow_up_date : null,
        // NEW: Patient Purpose Details (data capture only)
        purpose: formData.purpose,
        purpose_name: formData.purpose_name || null,
        purpose_amount: formData.purpose_amount ? parseFloat(formData.purpose_amount) : null,
        purpose_point: formData.purpose_point ? parseFloat(formData.purpose_point) : null,
      };

      await axios.post(`${API_URL}/surveys`, payload, { headers: getAuthHeader() });
      toast.success("Survey submitted successfully!");
      navigate(-1);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to submit survey");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="New Survey">
      <div className="max-w-2xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4" data-testid="back-btn">
          <ArrowLeft className="w-4 h-4 mr-2" />Back
        </Button>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Patient Details Section */}
          <Card className="card-shadow animate-fade-in">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-primary/10">
                  <ClipboardList className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-xl">Patient Details</CardTitle>
                  <CardDescription>Basic information about the patient</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="patient_name" className="flex items-center gap-2"><User className="w-4 h-4" />Patient Name *</Label>
                  <Input id="patient_name" value={formData.patient_name} onChange={(e) => handleChange("patient_name", e.target.value)} placeholder="Enter patient name" className="h-12" data-testid="patient-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-2"><Phone className="w-4 h-4" />Phone Number *</Label>
                  <Input id="phone" value={formData.phone} onChange={(e) => handleChange("phone", e.target.value)} placeholder="Enter phone number" className="h-12" data-testid="patient-phone" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="age">Age *</Label>
                  <Input id="age" type="number" min="1" max="120" value={formData.age} onChange={(e) => handleChange("age", e.target.value)} placeholder="Age" className="h-12" data-testid="patient-age" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="camp_date" className="flex items-center gap-2"><Calendar className="w-4 h-4" />Camp Date *</Label>
                  <Input id="camp_date" type="date" value={formData.camp_date} onChange={(e) => handleChange("camp_date", e.target.value)} className="h-12" data-testid="camp-date" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="camp_area" className="flex items-center gap-2"><MapPin className="w-4 h-4" />Camp Area *</Label>
                  <Input id="camp_area" value={formData.camp_area} onChange={(e) => handleChange("camp_area", e.target.value)} placeholder="Area/Location" className="h-12" data-testid="camp-area" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Vitals Section */}
          <Card className="card-shadow animate-fade-in stagger-1">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-accent/10">
                  <Heart className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <CardTitle className="text-lg">Vitals (Optional)</CardTitle>
                  <CardDescription>Record patient's vital signs</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="blood_pressure" className="flex items-center gap-2"><Activity className="w-4 h-4" />BP</Label>
                  <Input id="blood_pressure" value={formData.blood_pressure} onChange={(e) => handleChange("blood_pressure", e.target.value)} placeholder="120/80" className="h-12" data-testid="bp" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="heart_rate" className="flex items-center gap-2"><Heart className="w-4 h-4" />Heart Rate</Label>
                  <Input id="heart_rate" type="number" value={formData.heart_rate} onChange={(e) => handleChange("heart_rate", e.target.value)} placeholder="BPM" className="h-12" data-testid="heart-rate" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="weight" className="flex items-center gap-2"><Scale className="w-4 h-4" />Weight</Label>
                  <Input id="weight" type="number" step="0.1" value={formData.weight} onChange={(e) => handleChange("weight", e.target.value)} placeholder="kg" className="h-12" data-testid="weight" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="height" className="flex items-center gap-2"><Ruler className="w-4 h-4" />Height</Label>
                  <Input id="height" type="number" step="0.1" value={formData.height} onChange={(e) => handleChange("height", e.target.value)} placeholder="cm" className="h-12" data-testid="height" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notes & Follow-up Section */}
          <Card className="card-shadow animate-fade-in stagger-2">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-emerald-100">
                  <FileText className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <CardTitle className="text-lg">Notes & Follow-up</CardTitle>
                  <CardDescription>Additional observations and scheduling</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" value={formData.notes} onChange={(e) => handleChange("notes", e.target.value)} placeholder="Enter any observations or notes..." rows={3} data-testid="notes" />
              </div>
              <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                <div className="flex items-center gap-3">
                  <CalendarCheck className="w-5 h-5 text-primary" />
                  <div>
                    <p className="font-medium">Follow-up Required</p>
                    <p className="text-sm text-muted-foreground">Schedule a follow-up visit</p>
                  </div>
                </div>
                <Switch checked={formData.follow_up_required} onCheckedChange={(checked) => handleChange("follow_up_required", checked)} data-testid="follow-up-switch" />
              </div>
              {formData.follow_up_required && (
                <div className="space-y-2 animate-fade-in">
                  <Label htmlFor="follow_up_date">Follow-up Date *</Label>
                  <Input id="follow_up_date" type="date" value={formData.follow_up_date} onChange={(e) => handleChange("follow_up_date", e.target.value)} min={new Date().toISOString().split("T")[0]} className="h-12" data-testid="follow-up-date" />
                </div>
              )}
            </CardContent>
          </Card>

          {/* NEW: Patient Purpose Details Section */}
          <Card className="card-shadow animate-fade-in stagger-3 border-2 border-dashed border-amber-200">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-amber-100">
                  <Tag className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-lg">Patient Purpose Details</CardTitle>
                  <CardDescription>Additional purpose information (data capture only)</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Purpose</Label>
                <Select value={formData.purpose} onValueChange={(value) => handleChange("purpose", value)}>
                  <SelectTrigger className="h-12" data-testid="purpose-select">
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="test">Test</SelectItem>
                    <SelectItem value="product">Product</SelectItem>
                    <SelectItem value="course">Course</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="purpose_name">Name (Optional)</Label>
                  <Input id="purpose_name" value={formData.purpose_name} onChange={(e) => handleChange("purpose_name", e.target.value)} placeholder="Enter name" className="h-12" data-testid="purpose-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="purpose_amount">Amount (Optional)</Label>
                  <Input id="purpose_amount" type="number" step="0.01" value={formData.purpose_amount} onChange={(e) => handleChange("purpose_amount", e.target.value)} placeholder="0.00" className="h-12" data-testid="purpose-amount" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="purpose_point">Point (Optional)</Label>
                  <Input id="purpose_point" type="number" step="0.01" value={formData.purpose_point} onChange={(e) => handleChange("purpose_point", e.target.value)} placeholder="0.00" className="h-12" data-testid="purpose-point" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg">
                ℹ️ These fields are for data capture only. Points entered here are NOT calculated or aggregated.
              </p>
            </CardContent>
          </Card>

          {/* Submit Button */}
          <Button type="submit" size="lg" className="w-full h-14 rounded-full font-semibold text-lg" disabled={loading} data-testid="survey-submit">
            {loading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Submitting...</> : "Submit Survey"}
          </Button>
        </form>
      </div>
    </Layout>
  );
};

export default SurveyForm;
