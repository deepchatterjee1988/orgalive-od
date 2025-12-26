import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from "sonner";
import { Loader2, ClipboardList, ArrowLeft } from "lucide-react";

const SurveyForm = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ purpose: "", name: "", amount: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.purpose) {
      toast.error("Please select a purpose");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        purpose: formData.purpose,
        name: formData.name || null,
        amount: formData.amount ? parseFloat(formData.amount) : null,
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
      <div className="max-w-lg mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4" data-testid="back-btn">
          <ArrowLeft className="w-4 h-4 mr-2" />Back
        </Button>

        <Card className="card-shadow animate-fade-in">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <ClipboardList className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">Survey Form</CardTitle>
                <CardDescription>Record survey information</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label>Purpose *</Label>
                <Select value={formData.purpose} onValueChange={(value) => setFormData({ ...formData, purpose: value })}>
                  <SelectTrigger data-testid="survey-purpose">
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

              <div className="space-y-2">
                <Label htmlFor="name">Name (Optional)</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter name"
                  className="h-12"
                  data-testid="survey-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (Optional)</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="Enter amount"
                  className="h-12"
                  data-testid="survey-amount"
                />
              </div>

              <Button type="submit" size="lg" className="w-full h-12 rounded-full font-semibold" disabled={loading} data-testid="survey-submit">
                {loading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Submitting...</> : "Submit Survey"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default SurveyForm;
