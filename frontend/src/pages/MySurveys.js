import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowLeft, ClipboardList, User, Phone, Calendar } from "lucide-react";

const MySurveys = () => {
  const { getAuthHeader, API_URL } = useAuth();
  const navigate = useNavigate();
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSurveys();
  }, []);

  const fetchSurveys = async () => {
    try {
      const response = await axios.get(`${API_URL}/surveys`, {
        headers: getAuthHeader(),
      });
      setSurveys(response.data);
    } catch (error) {
      console.error("Error fetching surveys:", error);
      toast.error("Failed to load surveys");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout title="My Surveys">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="My Surveys">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            data-testid="surveys-back-btn"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button onClick={() => navigate("/hso/survey")} data-testid="new-survey-btn">
            <ClipboardList className="w-4 h-4 mr-2" />
            New Survey
          </Button>
        </div>

        {surveys.length === 0 ? (
          <Card className="card-shadow">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <ClipboardList className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No surveys yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Start by creating your first health survey
              </p>
              <Button className="mt-6" onClick={() => navigate("/hso/survey")}>
                Create Survey
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {surveys.map((survey, index) => (
              <Card
                key={survey.id}
                className="card-shadow hover:card-shadow-hover transition-shadow animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`survey-card-${index}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary" />
                        <span className="font-semibold">{survey.name}</span>
                        <span className="text-sm text-muted-foreground">
                          ({survey.age} years)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Phone className="w-4 h-4" />
                        <span>{survey.phone}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {survey.blood_pressure && (
                          <span className="px-2 py-1 bg-secondary rounded-md text-xs">
                            BP: {survey.blood_pressure}
                          </span>
                        )}
                        {survey.heart_rate && (
                          <span className="px-2 py-1 bg-secondary rounded-md text-xs">
                            HR: {survey.heart_rate} bpm
                          </span>
                        )}
                        {survey.weight && (
                          <span className="px-2 py-1 bg-secondary rounded-md text-xs">
                            {survey.weight} kg
                          </span>
                        )}
                        {survey.height && (
                          <span className="px-2 py-1 bg-secondary rounded-md text-xs">
                            {survey.height} cm
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(survey.created_at), "MMM d, yyyy")}
                      </div>
                      <div className="text-xs mt-1">
                        {format(new Date(survey.created_at), "h:mm a")}
                      </div>
                    </div>
                  </div>
                  {survey.notes && (
                    <div className="mt-3 pt-3 border-t">
                      <p className="text-sm text-muted-foreground">{survey.notes}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default MySurveys;
