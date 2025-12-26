import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Package, Plus, Pencil, Trash2, Loader2, Search, IndianRupee } from "lucide-react";

const ProductMaster = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({ name: "", price: "", point_value: "", category: "blood_test", is_active: true });

  useEffect(() => {
    document.title = "Orgalive Health - Product Master";
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/products`, { headers: getAuthHeader() });
      setProducts(response.data);
    } catch (error) {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price || !formData.point_value) {
      toast.error("Please fill all required fields");
      return;
    }
    setCreating(true);
    try {
      const payload = { ...formData, price: parseFloat(formData.price), point_value: parseInt(formData.point_value) };
      if (editingProduct) {
        await axios.put(`${API_URL}/admin/products/${editingProduct.id}`, payload, { headers: getAuthHeader() });
        toast.success("Product updated successfully!");
      } else {
        await axios.post(`${API_URL}/admin/products`, payload, { headers: getAuthHeader() });
        toast.success("Product created successfully!");
      }
      setShowDialog(false);
      resetForm();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save product");
    } finally {
      setCreating(false);
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({ name: product.name, price: product.price.toString(), point_value: product.point_value.toString(), category: product.category, is_active: product.is_active });
    setShowDialog(true);
  };

  const handleDeactivate = async (productId) => {
    try {
      await axios.delete(`${API_URL}/admin/products/${productId}`, { headers: getAuthHeader() });
      toast.success("Product deactivated!");
      fetchProducts();
    } catch (error) {
      toast.error("Failed to deactivate product");
    }
  };

  const resetForm = () => {
    setFormData({ name: "", price: "", point_value: "", category: "blood_test", is_active: true });
    setEditingProduct(null);
  };

  const filteredProducts = products.filter((p) => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const categoryLabels = { blood_test: "Blood Test", health_checkup: "Health Checkup", screening: "Screening", vaccination: "Vaccination", consultation: "Consultation" };
  const categoryColors = { blood_test: "bg-red-100 text-red-800", health_checkup: "bg-blue-100 text-blue-800", screening: "bg-green-100 text-green-800", vaccination: "bg-purple-100 text-purple-800", consultation: "bg-amber-100 text-amber-800" };

  if (loading) {
    return <Layout title="Product Master"><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></Layout>;
  }

  return (
    <Layout title="Product Master">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="products-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
          <Dialog open={showDialog} onOpenChange={(open) => { setShowDialog(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild><Button data-testid="add-product-btn"><Plus className="w-4 h-4 mr-2" />Add Product</Button></DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>{editingProduct ? "Edit Product" : "Add New Product"}</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2"><Label>Product Name *</Label><Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Enter product name" data-testid="product-name" /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Price (₹) *</Label><Input type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} placeholder="0.00" data-testid="product-price" /></div>
                  <div className="space-y-2"><Label>Point Value *</Label><Input type="number" value={formData.point_value} onChange={(e) => setFormData({ ...formData, point_value: e.target.value })} placeholder="0" data-testid="product-points" /></div>
                </div>
                <div className="space-y-2"><Label>Category *</Label><Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}><SelectTrigger data-testid="product-category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="blood_test">Blood Test</SelectItem><SelectItem value="health_checkup">Health Checkup</SelectItem><SelectItem value="screening">Screening</SelectItem><SelectItem value="vaccination">Vaccination</SelectItem><SelectItem value="consultation">Consultation</SelectItem></SelectContent></Select></div>
                <Button type="submit" className="w-full" disabled={creating} data-testid="submit-product">{creating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : editingProduct ? "Update Product" : "Add Product"}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="card-shadow bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="py-6">
            <div className="flex items-center gap-4"><div className="p-4 rounded-2xl bg-primary/20"><Package className="w-8 h-8 text-primary" /></div><div><h2 className="text-xl font-bold">Product / Service Master</h2><p className="text-muted-foreground">Manage products, pricing, and point values</p></div></div>
          </CardContent>
        </Card>

        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search products..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" data-testid="search-products" /></div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="products-table">
            <thead><tr className="border-b bg-muted/50"><th className="text-left py-3 px-4 font-medium">Product Name</th><th className="text-center py-3 px-4 font-medium">Category</th><th className="text-center py-3 px-4 font-medium">Price (₹)</th><th className="text-center py-3 px-4 font-medium">Points</th><th className="text-center py-3 px-4 font-medium">Status</th><th className="text-right py-3 px-4 font-medium">Actions</th></tr></thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="py-3 px-4 font-medium">{product.name}</td>
                  <td className="text-center py-3 px-4"><Badge className={categoryColors[product.category]}>{categoryLabels[product.category]}</Badge></td>
                  <td className="text-center py-3 px-4"><span className="flex items-center justify-center gap-1"><IndianRupee className="w-3 h-3" />{product.price}</span></td>
                  <td className="text-center py-3 px-4"><span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-semibold">{product.point_value}</span></td>
                  <td className="text-center py-3 px-4"><Badge className={product.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-800"}>{product.is_active ? "Active" : "Inactive"}</Badge></td>
                  <td className="text-right py-3 px-4">
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(product)} data-testid={`edit-${product.id}`}><Pencil className="w-4 h-4" /></Button>
                    {product.is_active && <Button variant="ghost" size="sm" onClick={() => handleDeactivate(product.id)} className="text-destructive" data-testid={`deactivate-${product.id}`}><Trash2 className="w-4 h-4" /></Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredProducts.length === 0 && <div className="text-center py-8 text-muted-foreground">No products found</div>}
        </div>

        <p className="text-sm text-muted-foreground text-center">Note: Product prices are visible only to Super Admin and Manager. Editing price/points will not affect past bookings.</p>
      </div>
    </Layout>
  );
};

export default ProductMaster;
