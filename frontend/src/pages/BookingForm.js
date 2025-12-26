import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Calendar } from "../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { Checkbox } from "../components/ui/checkbox";
import { toast } from "sonner";
import { format } from "date-fns";
import { Loader2, Calendar as CalendarIcon, ArrowLeft, User, Phone, Stethoscope, Package } from "lucide-react";
import { cn } from "../lib/utils";

const BookingForm = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [date, setDate] = useState(null);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [formData, setFormData] = useState({ customer_name: "", phone: "" });

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API_URL}/products`, { headers: getAuthHeader() });
      setProducts(response.data);
    } catch (error) {
      toast.error("Failed to load products");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const toggleProduct = (productId) => {
    setSelectedProducts((prev) => prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]);
  };

  const getTotalPoints = () => products.filter((p) => selectedProducts.includes(p.id)).reduce((sum, p) => sum + p.point_value, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customer_name || !formData.phone || !date || selectedProducts.length === 0) {
      toast.error("Please fill all required fields and select at least one product");
      return;
    }
    setLoading(true);
    try {
      const payload = { ...formData, booking_date: format(date, "yyyy-MM-dd"), product_ids: selectedProducts };
      await axios.post(`${API_URL}/bookings`, payload, { headers: getAuthHeader() });
      toast.success("Booking created successfully!");
      navigate(-1);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to create booking");
    } finally {
      setLoading(false);
    }
  };

  const categoryLabels = { blood_test: "Blood Test", health_checkup: "Health Checkup", screening: "Screening", vaccination: "Vaccination", consultation: "Consultation" };
  const groupedProducts = products.reduce((acc, p) => { acc[p.category] = [...(acc[p.category] || []), p]; return acc; }, {});

  return (
    <Layout title="New Booking">
      <div className="max-w-2xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4" data-testid="booking-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>

        <Card className="card-shadow animate-fade-in">
          <CardHeader>
            <div className="flex items-center gap-3"><div className="p-3 rounded-xl bg-accent/10"><Stethoscope className="w-6 h-6 text-accent" /></div><div><CardTitle className="text-xl">Create Booking</CardTitle><CardDescription>Schedule tests and health checkups</CardDescription></div></div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Customer Details */}
              <div className="space-y-4">
                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Customer Details</h3>
                <div className="space-y-2"><Label htmlFor="customer_name">Customer Name *</Label><div className="relative"><User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input id="customer_name" name="customer_name" value={formData.customer_name} onChange={handleChange} placeholder="Enter customer's full name" className="pl-10 h-12" data-testid="booking-name" /></div></div>
                <div className="space-y-2"><Label htmlFor="phone">Phone Number *</Label><div className="relative"><Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input id="phone" name="phone" value={formData.phone} onChange={handleChange} placeholder="10-digit number" className="pl-10 h-12" data-testid="booking-phone" /></div></div>
              </div>

              {/* Booking Date */}
              <div className="space-y-2">
                <Label>Booking Date *</Label>
                <Popover><PopoverTrigger asChild><Button variant="outline" className={cn("w-full h-12 justify-start text-left font-normal", !date && "text-muted-foreground")} data-testid="booking-date-trigger"><CalendarIcon className="mr-2 h-4 w-4" />{date ? format(date, "PPP") : "Pick a date"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={date} onSelect={setDate} disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))} /></PopoverContent></Popover>
              </div>

              {/* Products Selection */}
              <div className="space-y-4">
                <div className="flex items-center justify-between"><h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Select Products / Services *</h3><span className="text-sm font-medium text-primary">Total Points: {getTotalPoints()}</span></div>
                {Object.entries(groupedProducts).map(([category, prods]) => (
                  <div key={category} className="space-y-2">
                    <h4 className="text-sm font-medium flex items-center gap-2"><Package className="w-4 h-4" />{categoryLabels[category] || category}</h4>
                    <div className="grid gap-2">
                      {prods.map((product) => (
                        <div key={product.id} className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${selectedProducts.includes(product.id) ? "bg-primary/5 border-primary" : "bg-secondary/30 border-transparent hover:bg-secondary/50"}`} onClick={() => toggleProduct(product.id)} data-testid={`product-${product.id}`}>
                          <div className="flex items-center gap-3"><Checkbox checked={selectedProducts.includes(product.id)} /><span className="font-medium">{product.name}</span></div>
                          <span className="text-sm font-semibold text-primary">{product.point_value} pts</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <Button type="submit" size="lg" className="w-full h-12 rounded-full font-semibold" disabled={loading} data-testid="booking-submit">{loading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Creating...</> : "Create Booking"}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default BookingForm;
